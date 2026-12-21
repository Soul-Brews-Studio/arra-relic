import { allowVectors } from './env.ts';
import { spaceProblem, type SpaceReason } from './guard.ts';
import { parseTs } from './relic5.ts';
import type { Run } from './state.ts';

const STALE_MS = 24 * 3600_000;
const FEATURES = ['tracesPut', 'tracesAdopt', 'putSupersedes', 'putNoVectors', 'putRefusesAllSpaces'];

/** Read-only. Counts and words only: no space name, no address, no titles. Takes no lock. */
export async function status(run: Run) {
  const { host, cfg, st, relic } = run;
  const reason: SpaceReason | null = spaceProblem(host, cfg);
  if (reason) return { ok: true as const, spaceOk: false as const, reason };

  let reachable = false, indexAt: string | null = null;
  try { indexAt = (await relic.status()).indexAt; reachable = true; } catch { /* reported as reachable:false */ }
  const at = parseTs(indexAt);
  const adopt = st.adopt();
  const last = st.lastMemorySync();
  return {
    ok: true as const, spaceOk: true as const,
    sdk: { version: host.sdk.version, features: Object.fromEntries(FEATURES.map((f) => [f, host.sdk.has(f)])) },
    relic: { reachable, indexAt, stale: !reachable || !Number.isFinite(at) || Date.now() - at > STALE_MS },
    traces: { mine: (await host.traces!.list!({ mine: true, limit: 1 })).total },
    sessions: { watermark: st.watermark(), lastSync: st.lastSync(), stuck: st.stuck().length },
    adopt: {
      done: adopt.done, moved: adopt.moved, already: adopt.already, missing: adopt.missing.length, refused: adopt.refused.length,
      leftInDefault: adopt.leftInDefault.length, suspiciousMissing: adopt.suspiciousMissing.length,
    },
    memory: {
      on: cfg.memory, projects: cfg.memoryProjects, types: cfg.memoryTypes, vectors: cfg.memoryVectors, vectorsAllowed: allowVectors(),
      keys: last?.keys ?? 0, seen: st.seen().length, lastSync: last,
    },
  };
}
