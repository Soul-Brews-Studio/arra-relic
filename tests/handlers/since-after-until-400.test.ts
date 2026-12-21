import { afterEach, expect, test } from 'bun:test';
import { rig, type Rig } from '../_ctx.ts';
import { syncSessionsRoute } from '../../index.ts';

let r: Rig;
afterEach(() => r.stop());

test('since after until is a 400 and nothing is read', async () => {
  r = rig();
  expect(await syncSessionsRoute(r.ctx({ since: '2026-06-05', until: '2026-06-01' }))).toMatchObject({ ok: false, status: 400 });
  expect(r.relic.log).toEqual([]);
  expect(await syncSessionsRoute(r.ctx({ since: '2026-06-01', until: '2026-06-05' }))).toMatchObject({ ok: true });
});
