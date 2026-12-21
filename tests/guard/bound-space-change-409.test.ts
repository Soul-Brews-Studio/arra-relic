import { afterEach, expect, test } from 'bun:test';
import { rig, type Rig } from '../_ctx.ts';
import { session } from '../_fixtures.ts';
 import { status as statusRoute, syncSessionsRoute } from '../../index.ts';

let r: Rig;
afterEach(() => r.stop());

test('a plugin already bound to another space refuses, and status says why', async () => {
  r = rig();
  r.host.settings.set('boundSpace', 'elsewhere');
  expect(await syncSessionsRoute(r.ctx({}))).toMatchObject({ ok: false, status: 409 });
  expect(await statusRoute(r.ctx())).toMatchObject({ ok: true, spaceOk: false, reason: 'bound-elsewhere' });
  expect(r.relic.log).toEqual([]);
});
