import { afterEach, expect, test } from 'bun:test';
import { rig, type Rig } from '../_ctx.ts';
import { syncSessionsRoute } from '../../index.ts';

let r: Rig;
afterEach(() => r.stop());

test('a 400 that quotes caller input never carries a secret shape', async () => {
  r = rig();
  const key = `ghp_${'a1B2'.repeat(8)}`;
  const out = await syncSessionsRoute(r.ctx({ [key]: 1 }));
  expect(out).toMatchObject({ ok: false, status: 400 });
  expect((out as { error: string }).error).not.toContain(key);
  expect((out as { error: string }).error).toContain('[token]');
});
