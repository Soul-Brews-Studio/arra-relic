import { afterEach, expect, test } from 'bun:test';
import { rig, type Rig } from '../_ctx.ts';
import { syncSessionsRoute } from '../../index.ts';

let r: Rig;
afterEach(() => r.stop());

test('a body that is not a plain JSON object (array, class instance, scalar) is a 400', async () => {
  r = rig();
  class Looks { apply = true; }
  for (const body of [[], [{ apply: true }], new Looks(), new Date(), 'apply', 7]) {
    expect(await syncSessionsRoute(r.ctx(body))).toMatchObject({ ok: false, status: 400 });
  }
  expect(r.relic.log).toEqual([]);
});
