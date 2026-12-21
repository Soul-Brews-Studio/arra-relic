import { afterEach, expect, test } from 'bun:test';
import { rig, type Rig } from '../_ctx.ts';
import { adoptRoute, syncSessionsRoute } from '../../index.ts';

let r: Rig;
afterEach(() => r.stop());

test('limit, since and sessionIds are checked strictly', async () => {
  r = rig();
  for (const body of [{ limit: 0 }, { limit: 501 }, { limit: 1.5 }, { limit: '5' }, { since: 'yesterday' }, { since: '2026-02-30x' }, { sample: 'yes' }]) {
    expect(await syncSessionsRoute(r.ctx(body))).toMatchObject({ ok: false, status: 400 });
  }
  for (const body of [{ sessionIds: 'a' }, { sessionIds: ['a', 'a'] }, { sessionIds: ['bad id'] }, { sessionIds: new Array(501).fill('x').map((_, i) => `s${i}`) }, { acceptMissing: 'y' }]) {
    expect(await adoptRoute(r.ctx(body))).toMatchObject({ ok: false, status: 400 });
  }
  expect(r.relic.log).toEqual([]);
});
