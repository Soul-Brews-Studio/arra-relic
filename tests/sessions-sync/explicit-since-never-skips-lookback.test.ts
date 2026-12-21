import { afterEach, expect, test } from 'bun:test';
import { rig, type Rig } from '../_ctx.ts';
import { syncSessionsRoute } from '../../index.ts';
import { dense, lateAt } from './_dense.ts';

let r: Rig;
afterEach(() => r.stop());

test('an explicit since reads from there even when it is over-full: that is how a skipped late session is recovered', async () => {
  r = rig();
  r.host.markAdopted();
  r.relic.sessions = Array.from({ length: 600 }, (_, i) => dense(i + 1));
  for (let i = 0; i < 4; i++) await syncSessionsRoute(r.ctx({ apply: true, limit: 200 }));
  const wm = Date.parse(r.host.settings.get('watermark:relic') as string);
  r.relic.sessions.push(lateAt(9003, wm, 40));
  const out = await syncSessionsRoute(r.ctx({ apply: true, limit: 200, since: new Date(wm - 48 * 3600_000).toISOString() })) as unknown as { lookbackSkipped?: boolean };
  expect(out.lookbackSkipped).toBeUndefined();
  expect(r.host.traces.map((t) => t.sessionId)).toContain('sess-9003');
});
