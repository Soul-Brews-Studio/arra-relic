import { afterEach, expect, test } from 'bun:test';
import { rig, type Rig } from '../_ctx.ts';
import { syncSessionsRoute } from '../../index.ts';
import { dense, lateAt } from './_dense.ts';

let r: Rig;
afterEach(() => r.stop());

test('an until at the watermark with an over-full lookback reports lookbackSkipped and keeps the narrowed window', async () => {
  r = rig();
  r.host.markAdopted();
  r.relic.sessions = Array.from({ length: 600 }, (_, i) => dense(i + 1));
  for (let i = 0; i < 4; i++) await syncSessionsRoute(r.ctx({ apply: true, limit: 200 }));
  const wmIso = r.host.settings.get('watermark:relic') as string;
  const wm = Date.parse(wmIso);
  r.relic.sessions.push(lateAt(9001, wm, 2));
  const out = await syncSessionsRoute(r.ctx({ apply: true, limit: 200, until: wmIso })) as unknown as { lookbackSkipped?: boolean; window: { since: string; until: string } };
  expect(out.lookbackSkipped).toBe(true);
  expect(out.window.since).toBe(new Date(wm - 48 * 3600_000).toISOString());
  expect(Date.parse(out.window.until)).toBeLessThan(wm); // the window really read, so a caller stepping by it misses nothing
});
