import { bad, conflict } from './errors.ts';
import { pool } from './pool.ts';
import { oneLine, redact } from './redact.ts';
import { parseTs, type RelicSession } from './relic5.ts';
import { SESSION_ID_RE, eligible, isOurs, isRelated, sortAscending, titleOf } from './sessions-map.ts';
import type { Run } from './state.ts';

const BATCH = 200;
const MAX_WINDOWS = 40;

/** Every eligible session, oldest window first. Windows are halved by relic5.ts when a page overflows. */
async function walk(run: Run): Promise<RelicSession[]> {
  const seen = new Map<string, RelicSession>();
  let since: number | null = null;
  for (let i = 0; i < MAX_WINDOWS; i++) {
    if (i > 0 && !run.clock.canStart()) break;
    const { sessions, window } = await run.relic.sessions(since, null);
    for (const s of sessions) seen.set(s.uuid, s);
    if (!window.until) break;
    since = Date.parse(window.until);
    if (!run.clock.canStart() || run.signal.aborted) break;
  }
  return [...seen.values()];
}

/** Move the legacy tool's unowned default-space session traces into this space (never deletes, never rewrites text). */
export async function adopt(run: Run) {
  const { cfg, st, relic, clock, signal, input, host } = run;
  const dryRun = !input.apply;
  if (!dryRun && cfg.adoptBefore === null) throw bad("set adoptBefore to the legacy tool's last run before adopt apply");
  const writtenBefore = cfg.adoptBefore ?? Date.now() - 60_000;
  const cutoff = { at: new Date(writtenBefore).toISOString(), source: cfg.adoptBefore === null ? 'dry-run-now' as const : 'setting' as const };
  const state = st.adopt();
  const explicit = input.sessionIds ? new Set(input.sessionIds) : null;

  // candidates: our repo, or with adoptRelated also a sibling repo's legacy traces (they leave default too)
  const match = cfg.adoptRelated ? isRelated : isOurs;
  const refused: Array<{ sessionId: string; reason: string }> = [];
  let list: RelicSession[];
  if (explicit) {
    list = [...explicit].map((uuid) => ({ uuid, repo: null, source: 'claude', tier: 'main', startedAt: null, endedAt: null, events: 1 }));
  } else {
    list = sortAscending((await walk(run)).filter((s) => eligible(s, cfg, match)));
  }
  const candidates = list.length;
  for (const s of [...list]) {
    if (!SESSION_ID_RE.test(s.uuid)) { refused.push({ sessionId: s.uuid, reason: 'invalid-id' }); list = list.filter((x) => x !== s); }
  }

  // already mine, then known refused/missing (unless asked for by id)
  const mine = new Set<string>();
  for (let i = 0; i < list.length; i += 500) {
    const ids = list.slice(i, i + 500).map((s) => s.uuid);
    for (const r of (await host.traces!.list!({ sessionIds: ids, mine: true, limit: 500 })).traces) if (r.sessionId) mine.add(r.sessionId);
  }
  const known = new Set([...state.missing, ...state.refused.map((r) => r.sessionId)]);
  const open = list.filter((s) => !mine.has(s.uuid) && (explicit?.has(s.uuid) || !known.has(s.uuid)));
  const take = open.slice(0, Math.min(input.limit ?? cfg.adoptLimit, 500));

  // titles (and, for explicit ids, the ours check)
  const read = await pool(take, 6, (s) => relic.session(s.uuid), { signal, startDeadline: clock.canStart });
  const items: Array<{ sessionId: string; query: string }> = [];
  const startedAt = new Map<string, number>();
  for (const d of read.done) {
    if (explicit && (!match(d.value, cfg) || (d.value.uuid !== null && d.value.uuid !== d.item.uuid))) { refused.push({ sessionId: d.item.uuid, reason: 'not-ours' }); continue; }
    items.push({ sessionId: d.item.uuid, query: titleOf(d.value, d.item, cfg) });
    startedAt.set(d.item.uuid, parseTs(d.item.startedAt));
  }
  const stoppedEarly = read.stoppedAt !== null;
  const notOurs = refused.filter((r) => r.reason === 'not-ours').length;
  const base = { ok: true as const, dryRun, cutoff, candidates, alreadyMine: mine.size, considered: items.length };
  const sample = dryRun && input.sample ? { sample: items.slice(0, 5).map((i) => oneLine(redact(i.query), 120)) } : {};
  if (dryRun) {
    return { ...base, moved: 0, already: 0, missing: [] as string[], refused, suspiciousMissing: [] as string[],
      remaining: open.length - items.length - notOurs, done: state.done, ...(stoppedEarly ? { stoppedEarly: true } : {}), ...sample };
  }

  // apply
  const firstEver = state.moved + state.already === 0 && state.at === null;
  if (input.acceptMissing && !state.missingAccepted) state.missingAccepted = true;
  let moved = 0, already = 0, handled = 0;
  const missing: string[] = [];
  const suspicious: string[] = [];
  let stopWith: string | null = null;
  for (let i = 0; i < items.length && !stopWith; i += BATCH) {
    if (signal.aborted || !clock.canStart()) break;
    const batch = items.slice(i, i + BATCH);
    const res = await host.traces!.adopt!(batch, { writtenBefore, project: cfg.traceProject });
    const batchMoved = Object.keys(res.moved).length;
    const sus = res.missing.filter((id) => (startedAt.get(id) ?? Infinity) < writtenBefore);
    moved += batchMoved; already += res.already.length; handled += batch.length;
    state.moved += batchMoved; state.already += res.already.length;
    const safe = res.refused.map((r) => ({ sessionId: r.sessionId, reason: reasonWord(r.reason) }));
    refused.push(...safe);
    state.refused.push(...safe.filter((r) => !state.refused.some((x) => x.sessionId === r.sessionId)));
    state.leftInDefault = uniq([...state.leftInDefault, ...safe.map((r) => r.sessionId)]);
    if (!input.acceptMissing && firstEver && moved + already === 0 && res.missing.length > 0) stopWith = 'nothing matched on the first adopt: check traceProject and adoptBefore';
    else if (!input.acceptMissing && sus.length > batch.length / 10) stopWith = `${sus.length} sessions expected in default were not found: check traceProject and adoptBefore`;
    if (stopWith) break;
    missing.push(...res.missing); suspicious.push(...sus);
    state.missing = uniq([...state.missing, ...res.missing]);
    state.suspiciousMissing = uniq([...state.suspiciousMissing, ...sus]);
    state.leftInDefault = uniq([...state.leftInDefault, ...sus]);
    st.setAdopt(state);
  }
  st.setAdopt(state);
  if (stopWith) throw conflict(stopWith);
  const remaining = open.length - handled - notOurs;
  // an explicit-id run is a spot fix: only a full walk may declare adopt finished
  const done = !explicit && remaining <= 0 && !stoppedEarly && handled === items.length;
  if (done) { state.done = true; state.at = new Date().toISOString(); st.setAdopt(state); }
  return { ...base, moved, already, missing, refused, suspiciousMissing: suspicious, remaining: Math.max(0, remaining), done: state.done,
    ...(stoppedEarly || (!done && handled < items.length) ? { stoppedEarly: true } : {}) };
}

/** Core's refused reasons can name the space (`taken in <space>`): keep only a fixed word. */
const reasonWord = (r: string): string => (/^(ambiguous|linked|invalid-id|not-ours)$/.test(r) ? r : /^taken\b/.test(r) ? 'taken' : 'refused');
const uniq = <T>(xs: T[]): T[] => [...new Set(xs)];
