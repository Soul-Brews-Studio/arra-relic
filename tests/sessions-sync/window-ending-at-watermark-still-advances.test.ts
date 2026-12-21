import { afterEach, expect, test } from 'bun:test';
import { rig, type Rig } from '../_ctx.ts';
import { syncSessionsRoute } from '../../index.ts';
import { session } from '../_fixtures.ts';

let r: Rig;
afterEach(() => r.stop());

test('a narrowed window that ends exactly at the watermark still reads forward: newer sessions are written', async () => {
  r = rig();
  r.host.markAdopted();
  r.relic.sessions = Array.from({ length: 50 }, (_, i) => session(i + 1)); // hourly: about 48 in the overlap
  await syncSessionsRoute(r.ctx({ apply: true, limit: 200 }));
  const wm = Date.parse(r.host.settings.get('watermark:relic') as string);
  // 500 newer sessions inside the next 48 h: [wm-48h, wm+48h] is over a page, the forward read covers them
  r.relic.sessions.push(...Array.from({ length: 500 }, (_, i) => session(6000 + i, { startedAt: new Date(wm + (i + 1) * 300_000).toISOString(), endedAt: new Date(wm + (i + 1) * 300_000 + 60_000).toISOString() })));
  const out = await syncSessionsRoute(r.ctx({ apply: true, limit: 200, until: new Date(wm + 48 * 3600_000).toISOString() })) as unknown as { lookbackSkipped?: boolean };
  expect(out.lookbackSkipped).toBeUndefined(); // the 48 h overlap holds about 48: read whole
  expect(r.host.traces.some((t) => t.sessionId.startsWith('sess-6'))).toBe(true);
});
