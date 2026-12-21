/** Dense fixtures for the lookback tests: sessions 5 minutes apart, so 48 h holds 576 of them (over relic5's 500 page). */
import { BASE, session } from '../_fixtures.ts';

export const dense = (i: number) => session(i, { startedAt: new Date(BASE + i * 300_000).toISOString(), endedAt: new Date(BASE + i * 300_000 + 60_000).toISOString() });
/** a session nobody synced yet, ending `hoursBefore` hours before the epoch-ms `wm` */
export const lateAt = (id: number, wm: number, hoursBefore: number) =>
  session(id, { startedAt: new Date(wm - hoursBefore * 3600_000 - 60_000).toISOString(), endedAt: new Date(wm - hoursBefore * 3600_000).toISOString() });
