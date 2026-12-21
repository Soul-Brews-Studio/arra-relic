import { afterEach, expect, test } from 'bun:test';
import { rig, type Rig } from '../_ctx.ts';
import { session } from '../_fixtures.ts';
 import { syncMemoryRoute } from '../../index.ts';

let r: Rig;
afterEach(() => r.stop());

test('two calls in the same tick: one runs, the other gets 409 busy', async () => {
  r = rig();
  const [a, b] = await Promise.all([syncMemoryRoute(r.ctx({})), syncMemoryRoute(r.ctx({}))]);
  const busy = [a, b].filter((x) => !x.ok);
  expect(busy).toHaveLength(1);
  expect(busy[0]).toMatchObject({ status: 409 });
  expect((busy[0] as { error: string }).error).toContain('another relic run');
  expect([a, b].filter((x) => x.ok)).toHaveLength(1);
  expect(r.host.settings.has('lock:relic')).toBe(false);
});
