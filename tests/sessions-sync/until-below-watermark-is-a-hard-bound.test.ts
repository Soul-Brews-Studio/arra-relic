import { afterEach, expect, test } from 'bun:test';
import { rig, type Rig } from '../_ctx.ts';
import { syncSessionsRoute } from '../../index.ts';
import { session } from '../_fixtures.ts';
import { lateAt } from './_dense.ts';

let r: Rig;
afterEach(() => r.stop());

test('an until below the watermark bounds the lookback too: a late session after it is left for a later call', async () => {
  r = rig();
  r.host.markAdopted();
  r.relic.sessions = Array.from({ length: 10 }, (_, i) => session(i + 1));
  await syncSessionsRoute(r.ctx({ apply: true }));
  const wm = Date.parse(r.host.settings.get('watermark:relic') as string);
  r.relic.sessions.push(lateAt(9005, wm, 1));
  const until = new Date(wm - 2 * 3600_000).toISOString();
  const out = await syncSessionsRoute(r.ctx({ apply: true, until })) as unknown as { window: { until: string } };
  expect(out.window.until).toBe(until);
  expect(r.host.traces.map((t) => t.sessionId)).not.toContain('sess-9005');
  await syncSessionsRoute(r.ctx({ apply: true }));
  expect(r.host.traces.map((t) => t.sessionId)).toContain('sess-9005');
});
