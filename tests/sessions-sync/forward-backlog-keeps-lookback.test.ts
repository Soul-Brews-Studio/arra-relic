import { afterEach, expect, test } from 'bun:test';
import { rig, type Rig } from '../_ctx.ts';
import { syncSessionsRoute } from '../../index.ts';
import { session } from '../_fixtures.ts';
import { lateAt } from './_dense.ts';

let r: Rig;
afterEach(() => r.stop());

test('a backlog after the watermark narrows the read but the whole overlap is read: the late session is written, no skip', async () => {
  r = rig();
  r.host.markAdopted();
  r.relic.sessions = Array.from({ length: 50 }, (_, i) => session(i + 1)); // hourly: the 48 h overlap holds about 48
  await syncSessionsRoute(r.ctx({ apply: true, limit: 200 }));
  const wm = Date.parse(r.host.settings.get('watermark:relic') as string);
  const backlog = Array.from({ length: 600 }, (_, i) => session(5000 + i, { startedAt: new Date(wm + (i + 1) * 300_000).toISOString(), endedAt: new Date(wm + (i + 1) * 300_000 + 60_000).toISOString() }));
  r.relic.sessions.push(...backlog, lateAt(9002, wm, 24));
  const out = await syncSessionsRoute(r.ctx({ apply: true, limit: 200 })) as unknown as { lookbackSkipped?: boolean };
  expect(out.lookbackSkipped).toBeUndefined();
  expect(r.host.traces.map((t) => t.sessionId)).toContain('sess-9002');
});
