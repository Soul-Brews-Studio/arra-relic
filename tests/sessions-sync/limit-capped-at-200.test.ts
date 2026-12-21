import { afterEach, expect, test } from 'bun:test';
import { rig, type Rig } from '../_ctx.ts';
import { syncSessionsRoute } from '../../index.ts';
import { session } from '../_fixtures.ts';

let r: Rig;
afterEach(() => r.stop());

test('a limit of 500 still reads at most 200 sessions in one call', async () => {
  r = rig();
  r.host.markAdopted();
  r.relic.sessions = Array.from({ length: 210 }, (_, i) => session(i + 1));
  expect(await syncSessionsRoute(r.ctx({ apply: true, limit: 500 }))).toMatchObject({ ok: true, considered: 200, created: 200, remaining: 10 });
});
