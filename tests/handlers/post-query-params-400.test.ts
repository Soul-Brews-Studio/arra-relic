import { afterEach, expect, test } from 'bun:test';
import { rig, type Rig } from '../_ctx.ts';
import { adoptRoute, status, syncSessionsRoute } from '../../index.ts';

let r: Rig;
afterEach(() => r.stop());

test('input in the query string of a POST route is a 400, wherever the body is', async () => {
  r = rig();
  for (const route of [adoptRoute, syncSessionsRoute]) {
    const out = await route(r.ctx({}, { query: { apply: 'true' } }));
    expect(out).toEqual({ ok: false, status: 400, error: '400: send input as a JSON body' });
  }
  expect(r.relic.log).toEqual([]);
});

test('status ignores its query', async () => {
  r = rig();
  expect(await status(r.ctx(undefined, { query: { x: '1' } }))).toMatchObject({ ok: true, spaceOk: true });
});
