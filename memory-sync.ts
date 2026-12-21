import type { HostPutDoc } from './sdk.d.ts';
import { allowVectors } from './env.ts';
import { conflict } from './errors.ts';
import { bodyOf, docOf, noteKey, typeAllowed, versionId } from './memory-map.ts';
import { pool } from './pool.ts';
import { oneLine, redact } from './redact.ts';
import { parseTs } from './relic5.ts';
import type { MemoryKey, Run } from './state.ts';

const BATCH = 25;
/** core reports refused ids as `plugin_<name>_<id>` (per chunk); ours is the tail. */
export const wasRefused = (refused: string[], id: string, name: string) => {
  const full = `plugin_${name}_${id}`;
  return refused.some((r) => r === full || r.startsWith(`${full}__chunk_`));
};
type Planned = { key: string; id: string; uid: string; ts: string; n: number; doc: HostPutDoc; title: string };

/** relic5 memory notes -> documents of type `memory`. A rewritten note is a new version that supersedes the old one. */
export async function syncMemory(run: Run) {
  const { cfg, st, relic, clock, signal, input, host } = run;
  const dryRun = !input.apply;
  if (!cfg.memory) return { ok: true as const, dryRun, off: true as const };
  if (cfg.memoryVectors && !allowVectors()) throw conflict('memoryVectors needs ARRA_RELIC_VECTORS=1 on this machine');
  const vectors = cfg.memoryVectors && allowVectors();
  const empty = { ok: true as const, dryRun, notes: 0, byType: {} as Record<string, number>, excluded: 0, considered: 0, created: 0, superseded: 0,
    unchanged: 0, stale: 0, refused: 0, truncated: 0, keyFromTitle: 0, errors: [] as string[], remaining: 0, vectors };
  if (!clock.canStartMemory()) return { ...empty, stoppedEarly: true as const };

  const all = await relic.memory();
  const projects = new Set(cfg.memoryProjects);
  const ofProject = all.filter((n) => projects.has(n.project));
  const byType: Record<string, number> = {};
  for (const n of ofProject) byType[n.type] = (byType[n.type] ?? 0) + 1;
  const exclude = new Set(cfg.memoryExclude);
  const seen = new Set(st.seen());
  let excluded = 0;
  const open = ofProject.filter((n) => typeAllowed(n.type, cfg)).filter((n) => {
    if (exclude.has(n.uid)) { excluded++; return false; }
    return !seen.has(n.uid);
  }).sort((a, b) => parseTs(a.ts) - parseTs(b.ts) || a.uid.localeCompare(b.uid));
  const take = open.slice(0, Math.min(input.limit ?? cfg.memoryLimit, 200));

  const shown = await pool(take, 6, (n) => relic.show(n.uid), { signal, startDeadline: clock.canStart });
  const errors: string[] = shown.failed.map((f) => `show ${f.item.uid.slice(0, 8)}: relic5 failed`);
  const heads = new Map<string, MemoryKey | null>();
  const head = (key: string) => { if (!heads.has(key)) heads.set(key, st.memoryKey(key)); return heads.get(key) ?? null; };
  const plan: Planned[] = [];
  const done = new Set<string>(); // uids settled without a write (unchanged, stale)
  let unchanged = 0, stale = 0, truncated = 0, keyFromTitle = 0;
  for (const { item: note, value } of shown.done) {
    if (value.file && exclude.has(value.file)) { excluded++; done.add(note.uid); continue; }
    const { key, fromTitle } = noteKey(note.project, value.file, note.title);
    if (fromTitle) keyFromTitle++;
    const cur = head(key);
    if (cur && cur.uid === note.uid) { unchanged++; done.add(note.uid); continue; }
    if (cur && parseTs(note.ts) <= parseTs(cur.ts)) { stale++; done.add(note.uid); continue; }
    const n = (cur?.n ?? 0) + 1;
    const id = versionId(key, n);
    const built = docOf(note, bodyOf(note, value.body), id, cur?.head, cfg);
    if (built.truncated) truncated++;
    plan.push({ key, id, uid: note.uid, ts: note.ts, n, doc: built.doc, title: built.doc.title ?? '' });
    heads.set(key, { n, head: id, uid: note.uid, ts: note.ts });
  }
  const newKeys = new Set(plan.filter((p) => p.n === 1).map((p) => p.key));
  const stoppedEarly = shown.stoppedAt !== null;
  const unstarted = take.length - shown.done.length - shown.failed.length; // never started: still to do
  const base = {
    ok: true as const, dryRun, notes: ofProject.length, byType, excluded, considered: take.length, stale, unchanged, truncated, keyFromTitle, vectors,
  };
  if (dryRun) {
    return { ...base, created: newKeys.size, superseded: plan.length - newKeys.size, refused: 0, errors, remaining: open.length - take.length + shown.failed.length + unstarted,
      ...(stoppedEarly ? { stoppedEarly: true } : {}),
      ...(input.sample ? { sample: plan.slice(0, 5).map((p) => oneLine(redact(p.title), 120)) } : {}) };
  }

  // apply: versions of one key go in order; each batch's `supersedes` targets the head the previous batch stored
  const failedKeys = new Set<string>();
  let created = 0, superseded = 0, refusedN = 0, written = 0, stopped = stoppedEarly;
  const accept = (p: Planned) => {
    st.setMemoryKey(p.key, { n: p.n, head: p.id, uid: p.uid, ts: p.ts });
    seen.add(p.uid); done.add(p.uid); written++;
    if (p.n === 1) created++; else superseded++;
  };
  const fail = (p: Planned, why: string) => { failedKeys.add(p.key); errors.push(`${p.key}: ${oneLine(redact(why), 120)}`); };
  const opts = { vectors };
  for (let i = 0; i < plan.length; i += BATCH) {
    if (signal.aborted || !clock.canStart()) { stopped = true; break; }
    const batch = plan.slice(i, i + BATCH).filter((p) => !failedKeys.has(p.key));
    if (batch.length === 0) continue;
    try {
      const res = await host.documents!.put!(batch.map((p) => p.doc), opts);
      for (const p of batch) {
        if (wasRefused(res.refused, p.id, host.plugin.name)) { refusedN++; fail(p, 'refused: not this plugin\'s head or already superseded'); } else accept(p);
      }
      for (const _ of res.errors ?? []) errors.push('host reported an error');
      st.setSeen([...seen]);
    } catch {
      for (const p of batch) {
        if (failedKeys.has(p.key)) continue;
        try {
          const res = await host.documents!.put!([p.doc], opts);
          if (wasRefused(res.refused, p.id, host.plugin.name)) { refusedN++; fail(p, 'refused: not this plugin\'s head or already superseded'); } else accept(p);
          for (const _ of res.errors ?? []) errors.push('host reported an error');
        } catch { fail(p, 'put failed'); }
      }
    }
  }
  for (const uid of done) seen.add(uid);
  st.setSeen([...seen]);
  const prev = st.lastMemorySync();
  st.setLastMemorySync({ at: new Date().toISOString(), created, superseded, unchanged, keys: (prev?.keys ?? 0) + [...newKeys].filter((k) => !failedKeys.has(k)).length });
  return { ...base, created, superseded, refused: refusedN, errors, remaining: open.length - take.length + (plan.length - written) + shown.failed.length + unstarted,
    ...(stopped ? { stoppedEarly: true } : {}) };
}
