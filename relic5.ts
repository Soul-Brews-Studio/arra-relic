import type { Settings } from './config.ts';
import type { Clock } from './deadline.ts';
import { conflict, upstream } from './errors.ts';

/** What this plugin keeps of a relic5 reply: narrow types, unknown fields dropped, missing ones null. */
export interface RelicSession { uuid: string; repo: string | null; source: string; tier: string; startedAt: string | null; endedAt: string | null; events: number }
export interface SessionDetail { uuid: string | null; title: string | null; repo: string | null; subagents: number }
export interface MemoryNote { uid: string; ts: string; type: string; project: string; title: string; description: string }
export interface ShownNote { file: string | null; body: string }
export interface SessionWindow { since: string | null; until: string | null }

const MAX_BODY = 32 * 1024 * 1024;
const PAGE = 500;
const MAX_NARROW = 8;
const MAX_CALLS = 40;
/** Where a first run with no watermark starts looking: before relic5 held anything. */
export const ARCHIVE_FLOOR = Date.parse('2025-01-01T00:00:00Z');

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const text = (v: unknown): string | null => (typeof v === 'string' ? v : null);
const num = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
const iso = (ms: number) => new Date(ms).toISOString();

/** Date.parse that also reads relic5's `+0700` offsets. NaN when unreadable. */
export function parseTs(v: string | null | undefined): number {
  if (!v) return NaN;
  return Date.parse(v.replace(/([+-]\d{2})(\d{2})$/, '$1:$2'));
}

export function relic5(cfg: Settings, clock: Clock, signal: AbortSignal) {
  async function get(path: string, params: Record<string, string | number | undefined> = {}): Promise<unknown> {
    const q = Object.entries(params).filter(([, v]) => v !== undefined && v !== '')
      .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`).join('&');
    const fail = () => upstream(`relic5 ${path} failed`);
    const budget = clock.timeoutFor(cfg.requestTimeoutMs);
    if (budget <= 0) throw fail();
    let res: Response;
    try {
      res = await fetch(`${cfg.relicUrl}${path}${q ? `?${q}` : ''}`, {
        signal: AbortSignal.any([signal, AbortSignal.timeout(budget)]),
        redirect: 'error',
      });
    } catch { throw fail(); }
    if (!res.ok || !(res.headers.get('content-type') ?? '').toLowerCase().includes('application/json') || !res.body) {
      await res.body?.cancel().catch(() => undefined);
      throw fail();
    }
    try {
      const reader = res.body.getReader();
      const chunks: Uint8Array[] = [];
      let size = 0;
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        size += value.byteLength;
        if (size > MAX_BODY) { await reader.cancel(); throw fail(); }
        chunks.push(value);
      }
      return JSON.parse(new TextDecoder().decode(Buffer.concat(chunks)));
    } catch { throw fail(); }
  }

  const session = (s: unknown): RelicSession | null => {
    if (!isObj(s) || typeof s.uuid !== 'string' || !s.uuid) return null;
    return { uuid: s.uuid, repo: text(s.repo), source: text(s.source) ?? '', tier: text(s.tier) ?? '', startedAt: text(s.startedAt), endedAt: text(s.endedAt), events: num(s.events) };
  };

  return {
    /** the watermark of relic5's own index, or null */
    async status(): Promise<{ indexAt: string | null }> {
      const d = await get('/api/status');
      const index = isObj(d) && isObj(d.watermarks) && isObj(d.watermarks.index) ? d.watermarks.index : {};
      return { indexAt: text(index.at) };
    },

    /** Sessions touching [since, until], at most 500; the window is halved until they fit. */
    async sessions(since?: number | null, until?: number | null): Promise<{ sessions: RelicSession[]; window: SessionWindow }> {
      let lo = since ?? null;
      let hi = until ?? null;
      let narrowed = 0;
      for (let calls = 1; ; calls++) {
        if (calls > 1 && !clock.canStart()) throw upstream('relic5 /api/sessions failed');
        const d = await get('/api/sessions', {
          repo: cfg.repoMark, limit: PAGE, since: lo === null ? undefined : iso(lo), until: hi === null ? undefined : iso(hi),
          home: cfg.sessionHome || undefined,
        });
        const rows = isObj(d) && Array.isArray(d.sessions) ? d.sessions.map(session).filter((s): s is RelicSession => s !== null) : [];
        const total = isObj(d) ? num(d.total) : rows.length;
        if (total <= rows.length) {
          // an empty narrowed window holds nothing: step past it instead of crawling one window per call
          if (total === 0 && hi !== null && hi !== (until ?? null) && calls < MAX_CALLS) { lo = hi; hi = until ?? null; narrowed = 0; continue; }
          return { sessions: rows, window: { since: lo === null ? null : iso(lo), until: hi === null ? null : iso(hi) } };
        }
        lo ??= ARCHIVE_FLOOR;
        const top = hi ?? Date.now();
        if (narrowed >= MAX_NARROW || top - lo < 1000) throw conflict(`more than ${PAGE} sessions in the narrowest window from ${iso(lo)}: pass an until to sync it one window at a time`);
        narrowed++;
        hi = lo + Math.floor((top - lo) / 2);
      }
    },

    async session(id: string): Promise<SessionDetail> {
      const d = await get('/api/session', { id });
      if (!isObj(d)) return { uuid: null, title: null, repo: null, subagents: 0 };
      return { uuid: text(d.uuid), title: text(d.title), repo: text(d.repo), subagents: Array.isArray(d.subagents) ? d.subagents.length : 0 };
    },

    /** files_edited only: path -> edit count. Everything else the recap holds is dropped here. */
    async recap(id: string): Promise<Record<string, number>> {
      const d = await get('/api/recap', { id, limit: 1 });
      const out: Record<string, number> = {};
      if (isObj(d) && isObj(d.files_edited)) for (const [p, n] of Object.entries(d.files_edited)) if (typeof n === 'number') out[p] = n;
      return out;
    },

    async memory(): Promise<MemoryNote[]> {
      const d = await get('/api/memory');
      const notes = isObj(d) && Array.isArray(d.notes) ? d.notes : [];
      const out: MemoryNote[] = [];
      for (const n of notes) {
        if (!isObj(n) || typeof n.uid !== 'string' || typeof n.ts !== 'string') continue;
        out.push({ uid: n.uid, ts: n.ts, type: text(n.type) ?? '', project: text(n.project) ?? '', title: text(n.title) ?? '', description: text(n.description) ?? '' });
      }
      return out;
    },

    /** One note: the file's basename (never the path) and its text, parts in chunk order else the target's text. */
    async show(uid: string): Promise<ShownNote> {
      const d = await get('/api/show', { id: uid });
      const target = isObj(d) && isObj(d.target) ? d.target : {};
      const parts = isObj(d) && Array.isArray(d.parts) ? d.parts.filter(isObj).sort((a, b) => num(a.chunk) - num(b.chunk)) : [];
      const joined = parts.map((p) => text(p.text) ?? '').join('');
      const path = text(target.path);
      return { file: path ? (path.split(/[\\/]/).pop() ?? null) || null : null, body: joined || text(target.text) || '' };
    },
  };
}
export type Relic5 = ReturnType<typeof relic5>;
