import { afterEach, expect, test } from 'bun:test';
import { rig, type Rig } from '../_ctx.ts';
import { syncSessionsRoute } from '../../index.ts';
import { session } from '../_fixtures.ts';

let r: Rig;
afterEach(() => r.stop());

test('200 sessions a day with a watermark 3 days old: repeated calls reach the newest session (no stall 48 h behind)', async () => {
  r = rig();
  r.host.markAdopted();
  const now = Date.now();
  const every = 86_400_000 / 200;
  const at = (t: number, i: number) => session(i, { startedAt: new Date(t - 60_000).toISOString(), endedAt: new Date(t).toISOString() });
  // 10 days of history, synced up to 3 days ago
  const all = Array.from({ length: 2000 }, (_, i) => at(now - 10 * 86_400_000 + (i + 1) * every, i + 1)).filter((s) => Date.parse(s.endedAt!) < now - 60_000);
  r.relic.sessions = all.filter((s) => Date.parse(s.endedAt!) <= now - 3 * 86_400_000);
  for (let i = 0; i < 20; i++) await syncSessionsRoute(r.ctx({ apply: true, limit: 200 }));
  r.relic.sessions = all;
  const newest = all[all.length - 1].uuid;
  for (let i = 0; i < 30 && !r.host.traces.some((t) => t.sessionId === newest); i++) await syncSessionsRoute(r.ctx({ apply: true, limit: 200 }));
  expect(r.host.traces.map((t) => t.sessionId)).toContain(newest);
  expect(r.host.traces.length).toBe(all.length);
});
