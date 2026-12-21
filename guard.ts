import type { PluginHost } from './sdk.d.ts';
import type { Settings } from './config.ts';
import { conflict, refused } from './errors.ts';
import { envOptIn, privateSpaceIds } from './env.ts';
import { store, type LockState } from './state.ts';

export type SpaceReason = 'not-private' | 'no-opt-in' | 'wrong-space' | 'bound-elsewhere' | 'sdk';
export const LOCK_TTL_MS = 150_000;
const FEATURES = ['tracesPut', 'tracesAdopt', 'putSupersedes', 'putNoVectors', 'putRefusesAllSpaces'];

/** The SDK features this plugin needs, or the word that names the first missing one. null = all there. */
export function sdkProblem(host: PluginHost): string | null {
  if (!host.sdk || typeof host.sdk.has !== 'function') return 'sdk';
  const missing = FEATURES.find((f) => !host.sdk.has(f));
  if (missing) return missing;
  if (!host.traces?.put || !host.traces.list || !host.traces.adopt || !host.documents?.put) return 'host.traces/documents';
  if (!host.tenant || !host.settings || !host.log) return 'host.tenant/settings';
  return null;
}

/** 503 when this server's SDK lacks a feature. There is never a REST fallback. */
export function sdkGuard(host: PluginHost): void {
  const missing = sdkProblem(host);
  if (missing) throw refused(`this server's plugin SDK lacks ${missing}; update the server`);
}

/** The reason this call may not run, or null. Order: private, opt-in, active space, bound space. */
export function spaceProblem(host: PluginHost, cfg: Settings): SpaceReason | null {
  if (sdkProblem(host)) return 'sdk';
  if (!privateSpaceIds().has(cfg.space)) return 'not-private';
  if (envOptIn() !== cfg.space) return 'no-opt-in';
  if (host.tenant!.current() !== cfg.space || host.tenant!.id() !== cfg.space) return 'wrong-space';
  const bound = store(host, cfg.space).boundSpace();
  if (bound && bound !== cfg.space) return 'bound-elsewhere';
  return null;
}

const WORDS: Record<SpaceReason, string> = {
  'not-private': 'this plugin runs only in a private space; the configured space is not one on this server',
  'no-opt-in': 'this machine has not opted in to the plugin (ARRA_RELIC_SPACE)',
  'wrong-space': '',
  'bound-elsewhere': 'this plugin is already bound to a different space',
  sdk: 'this server lacks a plugin SDK feature the plugin needs',
};

export function spaceGuard(host: PluginHost, cfg: Settings): void {
  const reason = spaceProblem(host, cfg);
  if (!reason) return;
  if (reason === 'wrong-space') {
    const active = host.tenant!.current() ?? 'default';
    const shown = active === cfg.space ? 'another space' : active;
    throw conflict(`relic runs only in its own private space; this call is in '${shown}'`, reason);
  }
  throw conflict(WORDS[reason], reason);
}

/**
 * One run at a time per space. Read and claim happen in ONE synchronous block (no await between), so two calls in the
 * same tick cannot both pass. Only the run that set the lock clears it (runId).
 */
export async function withLock<T extends object>(host: PluginHost, space: string, action: string, fn: (tookStale: boolean) => Promise<T>): Promise<T & { tookStaleLock?: true }> {
  const st = store(host, space);
  const now = Date.now();
  const cur = st.lock();
  if (cur && now - cur.at < LOCK_TTL_MS) throw conflict(`another relic run (${cur.action}) started ${Math.floor((now - cur.at) / 1000)}s ago`);
  const mine: LockState = { action, at: now, runId: crypto.randomUUID() };
  st.setLock(mine);
  try {
    const out = await fn(Boolean(cur));
    return cur ? { ...out, tookStaleLock: true } : out;
  } finally {
    if (st.lock()?.runId === mine.runId) st.setLock(null);
  }
}
