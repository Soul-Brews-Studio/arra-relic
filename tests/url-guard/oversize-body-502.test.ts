import { afterEach, expect, test } from 'bun:test';
import { rig, type Rig } from '../_ctx.ts';
import { syncSessionsRoute } from '../../index.ts';

let r: Rig;
afterEach(() => r.stop());

test('a body over 32 MB is a 502', async () => {
  r = rig();
  r.relic.mode = 'oversize';
  expect(await syncSessionsRoute(r.ctx({}))).toMatchObject({ ok: false, status: 502 });
});

test('a reply that is not declared as JSON is a 502', async () => {
  r = rig();
  r.relic.mode = 'html';
  expect(await syncSessionsRoute(r.ctx({}))).toMatchObject({ ok: false, status: 502 });
});
