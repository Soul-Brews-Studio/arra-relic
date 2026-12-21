import { afterEach, expect, test } from 'bun:test';
import { rig, type Rig } from '../_ctx.ts';
import { syncSessionsRoute } from '../../index.ts';
import { session } from '../_fixtures.ts';

let r: Rig;
afterEach(() => r.stop());

test('relic5 failing during the lookback read fails the call (only a 409 is turned into lookbackSkipped)', async () => {
  r = rig();
  r.host.markAdopted();
  r.relic.sessions = Array.from({ length: 5 }, (_, i) => session(i + 1));
  await syncSessionsRoute(r.ctx({ apply: true }));
  const wm = r.host.settings.get('watermark:relic');
  let n = 0; // only the lookback read (the first) fails; a forward read after it would succeed
  r.relic.onRequest = (path) => { if (path === '/api/sessions') r.relic.mode = ++n === 1 ? 'error-json' : 'ok'; };
  const out = await syncSessionsRoute(r.ctx({ apply: true })).catch((e: Error) => ({ ok: false, error: e.message }));
  expect(out).toMatchObject({ ok: false });
  expect(r.host.settings.get('watermark:relic')).toBe(wm);
});
