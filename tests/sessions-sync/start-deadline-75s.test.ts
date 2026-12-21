import { afterEach, expect, setSystemTime, test } from 'bun:test';
import { clock } from '../../deadline.ts';
import { pool } from '../../pool.ts';
import { rig, type Rig } from '../_ctx.ts';
import { syncSessionsRoute } from '../../index.ts';
import { session } from '../_fixtures.ts';

let r: Rig | undefined;
afterEach(() => { setSystemTime(); r?.stop(); });

test('the clock: no new request after 75 s, and a request never runs past 95 s', () => {
  let now = 0;
  const c = clock(0, () => now);
  expect(c.canStart()).toBe(true);
  now = 74_999; expect(c.canStart()).toBe(true);
  now = 75_000; expect(c.canStart()).toBe(false);
  now = 80_000; expect(c.timeoutFor(20_000)).toBe(15_000);
  now = 94_500; expect(c.timeoutFor(20_000)).toBe(500);
  now = 95_000; expect(c.timeoutFor(20_000)).toBeLessThanOrEqual(0);
  now = 0; expect(c.timeoutFor(20_000)).toBe(20_000);
});

test('the pool starts nothing once the deadline passes', async () => {
  let started = 0;
  const out = await pool([1, 2, 3, 4, 5, 6, 7, 8], 2, async (n) => { started++; return n; }, { startDeadline: () => started < 3 });
  expect(started).toBe(3);
  expect(out.stoppedAt).toBe(3);
});

test('a sync whose listing ate the 75 s starts no session read and says so', async () => {
  r = rig();
  r.host.markAdopted();
  r.relic.sessions = [session(1), session(2)];
  r.relic.onRequest = (path) => { if (path === '/api/sessions') setSystemTime(new Date(Date.now() + 80_000)); };
  const out = await syncSessionsRoute(r.ctx({ apply: true }));
  expect(out).toMatchObject({ ok: true, stoppedEarly: true, created: 0, remaining: 2 });
  expect(r.relic.log.filter((l) => l.startsWith('/api/session?'))).toEqual([]);
  expect(r.host.traces).toHaveLength(0);
});
