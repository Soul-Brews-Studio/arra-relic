import { afterEach, expect, setSystemTime, test } from 'bun:test';
import { clock } from '../../deadline.ts';
import { pool } from '../../pool.ts';
import { rig, type Rig } from '../_ctx.ts';
import { syncSessionsRoute } from '../../index.ts';
import { session } from '../_fixtures.ts';

let r: Rig | undefined;
afterEach(() => { setSystemTime(); r?.stop(); });

test('the pool starts nothing once the deadline passes', async () => {
  let started = 0;
  const out = await pool([1, 2, 3, 4, 5, 6, 7, 8], 2, async (n) => { started++; return n; }, { startDeadline: () => started < 3 });
  expect(started).toBe(3);
  expect(out.stoppedAt).toBe(3);
});
