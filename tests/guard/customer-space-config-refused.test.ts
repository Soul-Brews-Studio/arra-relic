import { afterEach, expect, test } from 'bun:test';
import { rig, type Rig } from '../_ctx.ts';
import { session } from '../_fixtures.ts';
 import { syncSessionsRoute } from '../../index.ts';

let r: Rig;
afterEach(() => r.stop());

test('space set to a customer (non-private) space: 409 and relic5 is never called', async () => {
  r = rig({ space: 'cust-a', config: { space: 'cust-a' }, env: { ORACLE_PRIVATE_SPACES: 'relic', ARRA_RELIC_SPACE: 'cust-a' } });
  r.relic.sessions = [session(1)];
  const out = await syncSessionsRoute(r.ctx({}));
  expect(out).toMatchObject({ ok: false, status: 409 });
  expect(r.relic.log).toEqual([]);
});

test('space default is a config error', async () => {
  r = rig({ config: { space: 'default' } });
  expect(await syncSessionsRoute(r.ctx({}))).toMatchObject({ ok: false, status: 400 });
});
