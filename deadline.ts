/** One call must fit the route's 120 s: start nothing new after 75 s, and no request runs past 95 s. */
export const START_LIMIT_MS = 75_000;
export const REQUEST_LIMIT_MS = 95_000;
const HANDLER_MS = 120_000;
const MEMORY_NEEDS_MS = 35_000;

export interface Clock {
  elapsed(): number;
  canStart(): boolean;
  canStartMemory(): boolean;
  timeoutFor(cfgMs: number): number;
}

export function clock(start: number = Date.now(), now: () => number = Date.now): Clock {
  const elapsed = () => now() - start;
  return {
    elapsed,
    canStart: () => elapsed() < START_LIMIT_MS,
    canStartMemory: () => HANDLER_MS - elapsed() >= MEMORY_NEEDS_MS,
    timeoutFor: (cfgMs) => Math.max(1000, Math.min(cfgMs, REQUEST_LIMIT_MS - elapsed())),
  };
}
