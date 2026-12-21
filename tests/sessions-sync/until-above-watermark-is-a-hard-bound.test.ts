import { afterEach, expect, test } from 'bun:test';
import { rig, type Rig } from '../_ctx.ts';
import { syncSessionsRoute } from '../../index.ts';
import { session } from '../_fixtures.ts';

let r: Rig;
afterEach(() => r.stop());

test('an until above the watermark bounds the forward read: nothing after it is written, the watermark stays at or below it', async () => {
  r = rig();
  r.host.markAdopted();
  r.relic.sessions = Array.from({ length: 5 }, (_, i) => session(i + 1));
  await syncSessionsRoute(r.ctx({ apply: true }));
  const wm = Date.parse(r.host.settings.get('watermark:relic') as string);
  r.relic.sessions.push(...Array.from({ length: 40 }, (_, i) => session(8000 + i, { startedAt: new Date(wm + (i + 1) * 3600_000).toISOString(), endedAt: new Date(wm + (i + 1) * 3600_000 + 60_000).toISOString() })));
  const until = wm + 10.5 * 3600_000;
  await syncSessionsRoute(r.ctx({ apply: true, until: new Date(until).toISOString() }));
  const written = r.host.traces.filter((t) => t.sessionId.startsWith('sess-8'));
  expect(written.length).toBe(10);
  expect(Date.parse(r.host.settings.get('watermark:relic') as string)).toBeLessThanOrEqual(until);
});
