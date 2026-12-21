import { afterEach, expect, test } from 'bun:test';
import { rig, type Rig } from '../_ctx.ts';
import { session } from '../_fixtures.ts';
 import { syncSessionsRoute } from '../../index.ts';

let r: Rig;
afterEach(() => r.stop());

test('without ARRA_RELIC_SPACE equal to the space the machine has not opted in', async () => {
  r = rig({ env: { ARRA_RELIC_SPACE: undefined } });
  const out = await syncSessionsRoute(r.ctx({}));
  expect(out).toMatchObject({ ok: false, status: 409 });
  expect(r.relic.log).toEqual([]);
});

test('an opt-in naming another space is the same refusal', async () => {
  r = rig({ env: { ARRA_RELIC_SPACE: 'another' } });
  expect(await syncSessionsRoute(r.ctx({}))).toMatchObject({ ok: false, status: 409 });
});
