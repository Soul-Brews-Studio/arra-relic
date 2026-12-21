import type { HostTracePut } from './sdk.d.ts';
import type { Settings } from './config.ts';
import { oneLine, redact, redactPath } from './redact.ts';
import { parseTs, type RelicSession, type SessionDetail } from './relic5.ts';

export const SESSION_ID_RE = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;
const TITLE_MAX = 500;
const FILES_MAX = 500;
type FoundFile = NonNullable<HostTracePut['foundFiles']>[number];

const escape = (t: string) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

type RepoMatch = (s: { repo: string | null }, cfg: Pick<Settings, 'repoKey'>) => boolean;

/**
 * Our repo only, matched exactly: its checkout, and its worktrees and agent checkouts (relic5 keys ending
 * `<repoKey>`, `<repoKey>-wt-…`, `<repoKey>-agents-…`, `<repoKey>--claude-worktrees-…`). A sibling repo whose name
 * starts with ours (`<repoKey>-oracle`, `<repoKey>-haos`, and their agents) is not ours.
 */
export const isOurs: RepoMatch = (s, cfg) =>
  new RegExp(`(?:^|-)${escape(cfg.repoKey)}(?:-(?:wt|agents|-claude-worktrees)-.+)?$`).test((s.repo ?? '').toLowerCase());

/** Ours or a sibling repo that shares our name (the older tool's rule). Only adopt uses it, and only with adoptRelated. */
export const isRelated: RepoMatch = (s, cfg) => (s.repo ?? '').toLowerCase().includes(cfg.repoKey);

/** Claude main sessions that have events and a start, of our repo (or of `match`). Codex and subagent rows are out. */
export const eligible = (s: RelicSession, cfg: Pick<Settings, 'repoKey'>, match: RepoMatch = isOurs): boolean =>
  match(s, cfg) && s.source === 'claude' && s.tier === 'main' && s.events > 0 && s.startedAt != null;

/** Any machine's checkout -> one name (`src/a.ts`); a sibling repo keeps its name; outside a checkout -> null. */
export function repoRelative(path: string, cfg: Pick<Settings, 'repoKey' | 'repoMark'>): string | null {
  const owner = cfg.repoKey.endsWith(`-${cfg.repoMark}`) ? cfg.repoKey.slice(0, -cfg.repoMark.length - 1) : cfg.repoKey;
  const re = new RegExp(`/github\\.com/${escape(owner)}/(${escape(cfg.repoMark)}[\\w.-]*)/(?:(?:agents|wt|\\.claude/worktrees)/[^/]+/)?(.+)$`, 'i');
  const m = path.match(re);
  if (!m) return null;
  return m[1].toLowerCase() === cfg.repoMark ? m[2] : `${m[1].toLowerCase()}/${m[2]}`;
}

/** Edited files, repo-relative; one session's rows under two roots count once (the larger count wins). */
export function editedFiles(filesEdited: Record<string, number>, cfg: Pick<Settings, 'repoKey' | 'repoMark'>): { files: FoundFile[]; outside: number } {
  const best = new Map<string, number>();
  let outside = 0;
  for (const [path, edits] of Object.entries(filesEdited)) {
    const rel = repoRelative(path, cfg);
    if (!rel) { outside++; continue; }
    best.set(rel, Math.max(best.get(rel) ?? 0, edits));
  }
  const files = [...best.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, FILES_MAX)
    .map(([path, edits]): FoundFile => ({ path: redactPath(path), type: 'other', matchReason: `edited ${edits}x in session` }));
  return { files, outside };
}

/** The ordering time: end, else start. NaN = undated. */
export const sortTime = (s: Pick<RelicSession, 'startedAt' | 'endedAt'>): number => {
  const end = parseTs(s.endedAt);
  return Number.isFinite(end) ? end : parseTs(s.startedAt);
};

/** Oldest first by end (else start), then uuid. Undated sessions go last, by uuid. */
export function sortAscending<T extends RelicSession>(list: T[]): T[] {
  const key = (s: T) => { const t = sortTime(s); return Number.isFinite(t) ? t : Infinity; };
  return [...list].sort((a, b) => key(a) - key(b) || a.uuid.localeCompare(b.uuid));
}

function placeholder(s: Pick<RelicSession, 'uuid' | 'startedAt' | 'endedAt'>, cfg: Pick<Settings, 'titleFallback'>): string {
  const t = parseTs(s.startedAt ?? s.endedAt);
  const date = Number.isFinite(t) ? new Date(t + 7 * 3600_000).toISOString().slice(0, 10) : 'undated';
  const filled = cfg.titleFallback.replaceAll('{id8}', s.uuid.slice(0, 8)).replaceAll('{date}', date);
  return oneLine(redact(filled), TITLE_MAX) || `session ${s.uuid.slice(0, 8)}`;
}

/**
 * The trace query. relic5 `title` is the newest Claude custom-title. `name` and `display_title` are never read: the
 * latter falls back to the session's first prompt. Empty after redaction -> the placeholder.
 */
export function titleOf(detail: Pick<SessionDetail, 'title'>, s: Pick<RelicSession, 'uuid' | 'startedAt' | 'endedAt'>, cfg: Pick<Settings, 'titleFallback'>): string {
  return (detail.title ? oneLine(redact(detail.title), TITLE_MAX) : '') || placeholder(s, cfg);
}

/** Only the keys `host.traces.put` takes; `createdAt` only when the start parsed. */
export function sessionToPut(s: RelicSession, detail: SessionDetail, files: FoundFile[] | null, cfg: Settings): HostTracePut {
  const start = parseTs(s.startedAt);
  const end = parseTs(s.endedAt);
  const put: HostTracePut = {
    sessionId: s.uuid, query: titleOf(detail, s, cfg), project: cfg.traceProject, scope: 'project',
    durationMs: Number.isFinite(start) && Number.isFinite(end) && end >= start ? end - start : null,
    agentCount: cfg.countSubagents ? Math.min(10000, detail.subagents + 1) : 1,
  };
  if (Number.isFinite(start) && start > 0) put.createdAt = start;
  if (files) put.foundFiles = files;
  return put;
}
