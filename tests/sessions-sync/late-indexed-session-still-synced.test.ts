import { afterEach, expect, test } from 'bun:test';
import { rig, type Rig } from '../_ctx.ts';
import { syncSessionsRoute } from '../../index.ts';
import { BASE, session } from '../_fixtures.ts';

let r: Rig;
afterEach(() => r.stop());

test('a session the hub indexes after the watermark passed it is still picked up (the read overlaps the watermark)', async () => {
  r = rig();
  r.host.markAdopted();
  r.relic.sessions = [session(5)];
  expect(await syncSessionsRoute(r.ctx({ apply: true }))).toMatchObject({ ok: true, created: 1 });
  const late = session(9, { startedAt: new Date(BASE + 3 * 3600_000).toISOString(), endedAt: new Date(BASE + 4 * 3600_000).toISOString() });
  r.relic.sessions.push(late);
  const out = await syncSessionsRoute(r.ctx({ apply: true }));
  expect(out).toMatchObject({ ok: true, created: 1, skippedSettled: 1 });
  expect(r.host.traces.map((t) => t.sessionId).sort()).toEqual(['sess-0005', 'sess-0009']);
});
