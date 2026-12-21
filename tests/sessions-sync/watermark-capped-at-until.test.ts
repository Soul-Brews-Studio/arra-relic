import { afterEach, expect, test } from 'bun:test';
import { rig, type Rig } from '../_ctx.ts';
import { syncSessionsRoute } from '../../index.ts';
import { BASE, session } from '../_fixtures.ts';

let r: Rig;
afterEach(() => r.stop());

test('the watermark never passes the window it looked at', async () => {
  r = rig();
  r.host.markAdopted();
  r.relic.sessions = Array.from({ length: 10 }, (_, i) => session(i + 1));
  const until = session(5).startedAt!;
  await syncSessionsRoute(r.ctx({ apply: true, until }));
  expect(r.host.traces.length).toBeGreaterThan(0);
  expect(r.host.settings.get('watermark:relic')).toBe(until);
});
