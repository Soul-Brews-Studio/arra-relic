import { CANARY, type FxNote, type FxSession } from './_fixtures.ts';

export interface FakeRelic5 {
  url: string;
  sessions: FxSession[];
  titles: Record<string, string | null>;
  recaps: Record<string, Record<string, number>>;
  notes: FxNote[];
  shows: Record<string, { path: string; text: string }>;
  /** every request as `path?query`; the empty log proves nothing was called */
  log: string[];
  mode: 'ok' | 'redirect' | 'oversize' | 'html' | 'error-json';
  failSession: Set<string>;
  /** relic5 resolves /api/session?id= by prefix: id -> the uuid it answers with */
  resolveTo: Record<string, string>;
  /** called for every request, before it is answered */
  onRequest?: (path: string) => void;
  stop(): void;
}

const json = (body: unknown) => new Response(JSON.stringify(body), { headers: { 'content-type': 'application/json' } });

/** A relic5 hub on a loopback port. Rows carry canaries in every field the plugin must not read; the sessions list honours since/until/home like relic5. */
export function startRelic5(): FakeRelic5 {
  const me: FakeRelic5 = {
    url: '', sessions: [], titles: {}, recaps: {}, notes: [], shows: {}, log: [], mode: 'ok', failSession: new Set(), resolveTo: {}, stop: () => server.stop(true),
  };
  const server = Bun.serve({
    port: 0, hostname: '127.0.0.1',
    fetch(req) {
      const u = new URL(req.url);
      me.log.push(`${u.pathname}${u.search}`);
      me.onRequest?.(u.pathname);
      if (me.mode === 'redirect' && u.pathname !== '/api/status') return new Response(null, { status: 302, headers: { location: '/api/status' } });
      if (me.mode === 'oversize') return new Response(`{"total":0,"sessions":[],"pad":"${'a'.repeat(33 * 1024 * 1024)}"}`, { headers: { 'content-type': 'application/json' } });
      if (me.mode === 'error-json') return new Response('{"total":0,"sessions":[]}', { status: 500, headers: { 'content-type': 'application/json' } });
      if (me.mode === 'html') return new Response('{"total":0,"sessions":[]}', { headers: { 'content-type': 'text/plain' } });
      const q = (k: string) => u.searchParams.get(k);
      switch (u.pathname) {
        case '/api/status': return json({ you: 'x', watermarks: { index: { at: new Date().toISOString(), rows: 1 } } });
        case '/api/sessions': {
          const since = q('since') ? Date.parse(q('since')!) : -Infinity;
          const until = q('until') ? Date.parse(q('until')!) : Infinity;
          const rows = me.sessions.filter((s) => {
            const first = Date.parse(s.startedAt ?? ''), last = Date.parse(s.endedAt ?? s.startedAt ?? '');
            return (!Number.isFinite(last) || last >= since) && (!Number.isFinite(first) || first <= until);
          }).sort((a, b) => Date.parse(b.endedAt ?? '') - Date.parse(a.endedAt ?? ''));
          const limit = Number(q('limit') ?? 100);
          return json({
            total: rows.length, sessions: rows.slice(0, limit).map((s) => ({
              ...s, name: CANARY.name, home: CANARY.home, tenant: CANARY.machine, link: CANARY.link, children: 0, months: ['2026-06'],
            })),
          });
        }
        case '/api/session': {
          const id = q('id')!;
          if (me.failSession.has(id)) return new Response('boom', { status: 500 });
          const s = me.sessions.find((x) => x.uuid === id);
          return json({
            uuid: me.resolveTo[id] ?? id, repo: s?.repo ?? null, title: me.titles[id] ?? null, name: CANARY.name, display_title: CANARY.displayTitle, reading: CANARY.reading,
            resume: CANARY.resume, cwd: `/Users/${CANARY.home}/x`, branch: CANARY.machine, subagents: [{ tier: 'sub' }, { tier: 'sub' }],
          });
        }
        case '/api/recap': {
          const id = q('id')!;
          if (me.failSession.has(id)) return new Response('boom', { status: 500 });
          return json({ uuid: id, asked: [{ ts: 'x', text: CANARY.asked }], tools: {}, files_edited: me.recaps[id] ?? {}, reading: CANARY.reading, display_title: CANARY.displayTitle });
        }
        case '/api/memory': return json({ notes: me.notes.map((n) => ({ ...n, link: CANARY.link, machines: [CANARY.machine], home: CANARY.home })), types: {}, projects: {} });
        case '/api/show': {
          const sh = me.shows[q('id')!];
          if (!sh) return new Response('no', { status: 404 });
          return json({ link: CANARY.link, target: { path: sh.path, text: sh.text, machines: [CANARY.machine], home: CANARY.home }, parts: [], notes: [] });
        }
        default: return new Response('no', { status: 404 });
      }
    },
  });
  me.url = `http://127.0.0.1:${server.port}`;
  return me;
}
