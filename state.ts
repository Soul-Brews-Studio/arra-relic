import type { HostJson, PluginHost } from './sdk.d.ts';

/** Every settings key this plugin writes, typed. `host.settings` already prefixes `plugin:relic:`. Ids and counts only. */
export interface LockState { action: string; at: number; runId: string }
export interface AdoptState {
  moved: number; already: number; missing: string[]; refused: Array<{ sessionId: string; reason: string }>;
  suspiciousMissing: string[]; leftInDefault: string[]; missingAccepted: boolean; done: boolean; at: string | null;
}
export interface LastSync { at: string; created: number; updated: number; unchanged: number; refused: number; invalid: number }
export interface MemoryKey { n: number; head: string; uid: string; ts: string }
export interface LastMemorySync { at: string; created: number; superseded: number; unchanged: number; keys: number }

export const emptyAdopt = (): AdoptState => ({ moved: 0, already: 0, missing: [], refused: [], suspiciousMissing: [], leftInDefault: [], missingAccepted: false, done: false, at: null });
export const SEEN_CAP = 20_000;

export function store(host: PluginHost, space: string) {
  const s = host.settings!;
  const get = <T>(key: string, fallback: T): T => (s.get(key) as T | null) ?? fallback;
  const set = (key: string, value: unknown) => s.set(key, value as HostJson | null);
  return {
    boundSpace: () => get<string | null>('boundSpace', null),
    setBound: () => set('boundSpace', space),
    lock: () => get<LockState | null>(`lock:${space}`, null),
    setLock: (v: LockState | null) => set(`lock:${space}`, v),
    watermark: () => get<string | null>(`watermark:${space}`, null),
    setWatermark: (iso: string) => set(`watermark:${space}`, iso),
    lastSync: () => get<LastSync | null>(`lastSync:${space}`, null),
    setLastSync: (v: LastSync) => set(`lastSync:${space}`, v),
    fails: () => get<Record<string, number>>(`fail:${space}`, {}),
    setFails: (v: Record<string, number>) => set(`fail:${space}`, v),
    stuck: () => get<string[]>(`stuck:${space}`, []),
    setStuck: (v: string[]) => set(`stuck:${space}`, v),
    adopt: () => ({ ...emptyAdopt(), ...get<Partial<AdoptState>>(`adopt:${space}`, {}) }) as AdoptState,
    setAdopt: (v: AdoptState) => set(`adopt:${space}`, v),
    memoryKey: (key: string) => get<MemoryKey | null>(`memory:${space}:${key}`, null),
    setMemoryKey: (key: string, v: MemoryKey) => set(`memory:${space}:${key}`, v),
    seen: () => get<string[]>(`memorySeen:${space}`, []),
    setSeen: (v: string[]) => set(`memorySeen:${space}`, v.length > SEEN_CAP ? v.slice(v.length - SEEN_CAP) : v),
    lastMemorySync: () => get<LastMemorySync | null>(`lastMemorySync:${space}`, null),
    setLastMemorySync: (v: LastMemorySync) => set(`lastMemorySync:${space}`, v),
  };
}
export type State = ReturnType<typeof store>;

/** What a caller may send, already checked (handlers.ts). `since`/`until` are ms. */
export interface Input {
  action?: string;
  apply: boolean;
  limit?: number;
  since?: number;
  until?: number;
  sessionIds?: string[];
  acceptMissing: boolean;
  sample: boolean;
}

/** Everything one action needs, built once per call after the guards pass. */
export interface Run {
  host: PluginHost;
  cfg: import('./config.ts').Settings;
  st: State;
  relic: import('./relic5.ts').Relic5;
  clock: import('./deadline.ts').Clock;
  signal: AbortSignal;
  input: Input;
}
