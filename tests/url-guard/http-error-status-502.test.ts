import { afterEach, expect, test } from 'bun:test';
import { rig, type Rig } from '../_ctx.ts';
import { syncSessionsRoute } from '../../index.ts';

let r: Rig;
afterEach(() => r.stop());

test('a hub answering 500 with a JSON body is still a 502', async () => {
  r = rig();
  r.relic.mode = 'error-json';
  expect(await syncSessionsRoute(r.ctx({}))).toMatchObject({ ok: false, status: 502 });
});
