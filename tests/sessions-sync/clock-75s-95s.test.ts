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
