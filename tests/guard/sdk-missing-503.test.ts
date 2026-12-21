import { afterEach, expect, test } from 'bun:test';
import { rig, type Rig } from '../_ctx.ts';
import { adoptRoute, status, syncMemoryRoute, syncSessionsRoute } from '../../index.ts';

let r: Rig;
afterEach(() => r.stop());

test('a server whose SDK lacks a feature the plugin needs is a 503, never a fallback', async () => {
  r = rig({ missing: ['putSupersedes'] });
  for (const route of [adoptRoute, syncSessionsRoute, syncMemoryRoute]) expect(await route(r.ctx({ apply: true }))).toMatchObject({ ok: false, status: 503 });
  expect(r.relic.log).toEqual([]);
  expect(await status(r.ctx())).toMatchObject({ ok: true, spaceOk: false, reason: 'sdk' });
});
