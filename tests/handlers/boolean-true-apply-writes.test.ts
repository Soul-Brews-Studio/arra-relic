import { afterEach, expect, test } from 'bun:test';
import { rig, type Rig } from '../_ctx.ts';
import { syncSessionsRoute } from '../../index.ts';
import { session } from '../_fixtures.ts';

let r: Rig;
afterEach(() => r.stop());

test('only the boolean true writes', async () => {
  r = rig();
  r.host.markAdopted();
  r.relic.sessions = [session(1)];
  expect(await syncSessionsRoute(r.ctx({ apply: true }))).toMatchObject({ ok: true, dryRun: false, created: 1 });
});
