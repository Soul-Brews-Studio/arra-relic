import type { HostTracePut, HostTraceRow } from './sdk.d.ts';
import { PluginError, conflict } from './errors.ts';
import { pool } from './pool.ts';
import { oneLine, redact } from './redact.ts';
import type { RelicSession, SessionDetail, SessionWindow } from './relic5.ts';
import { SESSION_ID_RE, editedFiles, eligible, sessionToPut, sortAscending, sortTime } from './sessions-map.ts';
import type { Run } from './state.ts';

const BATCH = 25;
const MAX_FAILS = 3;
/** relic5 filters last_ts >= since: a hub that gets a machine's push late would otherwise be skipped for good. Puts are idempotent. */
export const LOOKBACK_MS = 48 * 3600_000;
type Outcome = 'created' | 'updated' | 'unchanged' | 'refused' | 'invalid' | 'transient' | 'stuck';
const FINAL = new Set<Outcome>(['created', 'updated', 'unchanged', 'refused', 'invalid', 'stuck']);
type FoundFiles = NonNullable<HostTracePut['foundFiles']>;

/** relic5 -> traces. A dry run reads and counts; an apply writes `host.traces.put` batches, oldest first. */
export async function syncSessions(run: Run) {
  const { cfg, st, relic, clock, signal, input, host } = run;
  const dryRun = !input.apply;
  const adopt = st.adopt();
  if (!dryRun && !adopt.done) throw conflict('adopt is not done: run adopt (apply) until remaining is 0');

  const stored = st.watermark();
  const storedMs = stored ? Date.parse(stored) : NaN;
  const overrideAhead = input.since !== undefined && Number.isFinite(storedMs) && input.since > storedMs;
  const { sessions, window, lookbackSkipped } = await readRange(relic, input.since, input.until, storedMs);

  const refusedIds = new Set(adopt.refused.map((r) => r.sessionId));
  const suspicious = new Set(adopt.suspiciousMissing);
  const stuckIds = new Set(st.stuck());
  let skippedAdoptRefused = 0, skippedSuspicious = 0;
  const candidates: RelicSession[] = [];
  const outcome = new Map<string, Outcome>();
  for (const s of sessions.filter((x) => eligible(x, cfg))) {
    if (refusedIds.has(s.uuid)) skippedAdoptRefused++;
    else if (suspicious.has(s.uuid) && !adopt.missingAccepted) skippedSuspicious++;
    else if (stuckIds.has(s.uuid)) continue;
    else if (!SESSION_ID_RE.test(s.uuid)) outcome.set(s.uuid, 'invalid'); // never writable: must not take a limit slot on every call
    else candidates.push(s);
  }
  const pending = Number.isFinite(storedMs) ? await withoutSettled(run, candidates, storedMs) : candidates;
  const skippedSettled = candidates.length - pending.length;
  const ordered = sortAscending(pending);
  const take = ordered.slice(0, Math.min(input.limit ?? cfg.syncLimit, 200));
  const undated = take.filter((s) => !Number.isFinite(sortTime(s))).length;

  // read: session detail, plus the recap's edited files
  const read = await pool(take, 6, async (s) => {
    const detail = await relic.session(s.uuid);
    const files = cfg.keepFoundFiles ? editedFiles(await relic.recap(s.uuid), cfg).files : null;
    return { detail, files };
  }, { signal, startDeadline: clock.canStart });
  const loaded = new Map(read.done.map((d) => [d.item.uuid, d.value]));
  const relicFailed: string[] = [];
  const fails = st.fails();
  const stuck = new Set(stuckIds);
  for (const f of read.failed) {
    const id = f.item.uuid;
    if (dryRun) { relicFailed.push(id); continue; }
    fails[id] = (fails[id] ?? 0) + 1;
    if (fails[id] >= MAX_FAILS) { stuck.add(id); delete fails[id]; outcome.set(id, 'stuck'); } else { relicFailed.push(id); outcome.set(id, 'transient'); }
  }
  if (!dryRun) { for (const id of loaded.keys()) delete fails[id]; st.setFails(fails); st.setStuck([...stuck]); }

  const puts: Array<{ s: RelicSession; put: HostTracePut }> = [];
  for (const s of take) {
    const got = loaded.get(s.uuid);
    if (!got) continue;
    puts.push({ s, put: sessionToPut(s, got.detail as SessionDetail, got.files as FoundFiles | null, cfg) });
  }

  let advanced = stored;
  const advance = (complete = false) => {
    if (dryRun || overrideAhead) return;
    let cand = NaN;
    for (const s of take) {
      const o = outcome.get(s.uuid);
      if (!o || !FINAL.has(o)) break;
      const t = sortTime(s);
      if (Number.isFinite(t)) cand = t;
    }
    if (window.until) cand = complete ? Math.min(Date.parse(window.until), Date.now()) : Math.min(cand, Date.parse(window.until));
    if (Number.isFinite(cand) && (advanced === null || cand > Date.parse(advanced))) {
      advanced = new Date(cand).toISOString();
      st.setWatermark(advanced);
    }
  };

  let stoppedEarly = read.stoppedAt !== null;
  if (dryRun) await predict(run, puts, outcome);
  else {
    for (let i = 0; i < puts.length; i += BATCH) {
      if (signal.aborted || !clock.canStart()) { stoppedEarly = true; break; }
      const batch = puts.slice(i, i + BATCH);
      for (const [id, o] of await writeBatch(run, batch)) outcome.set(id, o);
      advance();
    }
    // every candidate of a bounded window is settled: the whole window is behind us, even the part with no sessions
    advance(!stoppedEarly && relicFailed.length === 0 && take.length === ordered.length && take.every((x) => FINAL.has(outcome.get(x.uuid) as Outcome)));
  }

  const count = (o: Outcome) => [...outcome.values()].filter((v) => v === o).length;
  const created = count('created'), updated = count('updated'), unchanged = count('unchanged'), refused = count('refused'), invalid = count('invalid');
  if (!dryRun) st.setLastSync({ at: new Date().toISOString(), created, updated, unchanged, refused, invalid });
  const finals = take.filter((s) => FINAL.has(outcome.get(s.uuid) as Outcome)).length;
  return {
    ok: true as const, dryRun, found: sessions.length, considered: take.length, created, updated, unchanged, refused, invalid,
    skippedAdoptRefused, skippedSuspicious, skippedSettled, relicFailed, stuck: [...stuck], undated,
    remaining: ordered.length - finals, watermark: dryRun ? stored : advanced, window,
    ...(stoppedEarly ? { stoppedEarly: true } : {}),
    ...(lookbackSkipped ? { lookbackSkipped: true } : {}),
    ...(dryRun && input.sample ? { sample: puts.slice(0, 5).map((p) => oneLine(redact(p.put.query), 120)) } : {}),
  };
}

/**
 * The read starts LOOKBACK_MS before the watermark so a late-indexed session is seen. A row at or before the watermark
 * that is already in the space (ours, or someone else's: a put would be refused) is settled and must not use a limit slot,
 * else the same oldest rows fill every call and the watermark never moves. Rows after the watermark always stay.
 */
async function withoutSettled(run: Run, rows: RelicSession[], watermark: number): Promise<RelicSession[]> {
  const old = rows.filter((s) => !(sortTime(s) > watermark));
  if (old.length === 0) return rows;
  const present = new Set<string>();
  for (let i = 0; i < old.length; i += 500) {
    const ids = old.slice(i, i + 500).map((s) => s.uuid);
    for (const r of (await run.host.traces!.list!({ sessionIds: ids, mine: false, limit: 500 })).traces) if (r.sessionId) present.add(r.sessionId);
  }
  const oldIds = new Set(old.map((s) => s.uuid));
  return rows.filter((s) => !(oldIds.has(s.uuid) && present.has(s.uuid)));
}

/**
 * Two reads, never mixed. FORWARD [watermark, until] alone decides how far the watermark may move, so the sync always
 * makes progress. LOOKBACK [watermark - 48 h, watermark] only adds sessions the hub indexed late; when relic5 cannot fit
 * it in a page it is cut (or refused), and the call says so with lookbackSkipped. An explicit since is one plain read.
 */
async function readRange(relic: Run['relic'], since: number | undefined, until: number | undefined, storedMs: number):
  Promise<{ sessions: RelicSession[]; window: SessionWindow; lookbackSkipped: boolean }> {
  if (since !== undefined || !Number.isFinite(storedMs)) return { ...(await relic.sessions(since ?? null, until ?? null)), lookbackSkipped: false };
  const end = until ?? Infinity;
  const backTo = Math.min(storedMs, end);
  let back: RelicSession[] = [], lookbackSkipped = false, backWindow: SessionWindow | null = null;
  try {
    const got = await relic.sessions(storedMs - LOOKBACK_MS, backTo);
    back = got.sessions;
    backWindow = got.window;
    lookbackSkipped = got.window.until !== null && Date.parse(got.window.until) < backTo;
  } catch (e) {
    if (!(e instanceof PluginError && e.status === 409)) throw e;
    lookbackSkipped = true;
  }
  if (!(end > storedMs)) return { sessions: back, window: backWindow ?? { since: new Date(storedMs - LOOKBACK_MS).toISOString(), until: new Date(backTo).toISOString() }, lookbackSkipped };
  const fwd = await relic.sessions(storedMs, until ?? null);
  const ids = new Set(fwd.sessions.map((s) => s.uuid));
  return { sessions: [...fwd.sessions, ...back.filter((s) => !ids.has(s.uuid))], window: fwd.window, lookbackSkipped };
}

/** Apply one batch; on a throw retry one by one. A validation throw is final (invalid), any other is transient. */
async function writeBatch(run: Run, batch: Array<{ s: RelicSession; put: HostTracePut }>): Promise<Array<[string, Outcome]>> {
  const traces = run.host.traces!;
  const out: Array<[string, Outcome]> = [];
  const classify = (res: Awaited<ReturnType<NonNullable<typeof traces.put>>>, id: string): Outcome =>
    res.refused.includes(id) ? 'refused' : res.created.includes(id) ? 'created' : res.updated.includes(id) ? 'updated' : 'unchanged';
  try {
    const res = await traces.put!(batch.map((b) => b.put));
    for (const b of batch) out.push([b.s.uuid, classify(res, b.s.uuid)]);
  } catch {
    for (const b of batch) {
      try { out.push([b.s.uuid, classify(await traces.put!([b.put]), b.s.uuid)]); }
      catch (e) { out.push([b.s.uuid, /^host\.traces\.put: trace \d+:/.test(e instanceof Error ? e.message : '') ? 'invalid' : 'transient']); }
    }
  }
  return out;
}

/** What an apply would do, from the traces already in the space. */
async function predict(run: Run, puts: Array<{ s: RelicSession; put: HostTracePut }>, outcome: Map<string, Outcome>): Promise<void> {
  const rows = new Map<string, HostTraceRow>();
  const me = `plugin:${run.host.plugin.name}`;
  for (let i = 0; i < puts.length; i += 500) {
    const chunk = puts.slice(i, i + 500).map((p) => p.put.sessionId);
    for (const r of (await run.host.traces!.list!({ sessionIds: chunk, mine: false, limit: 500 })).traces) if (r.sessionId) rows.set(r.sessionId, r);
  }
  for (const { put } of puts) {
    const r = rows.get(put.sessionId);
    if (!r) outcome.set(put.sessionId, 'created');
    else if (r.createdBy !== me) outcome.set(put.sessionId, 'refused');
    else {
      const same = r.query === put.query && r.fileCount === (put.foundFiles?.length ?? r.fileCount) && r.agentCount === put.agentCount
        && (r.durationMs ?? null) === (put.durationMs ?? null);
      outcome.set(put.sessionId, same ? 'unchanged' : 'updated');
    }
  }
}
