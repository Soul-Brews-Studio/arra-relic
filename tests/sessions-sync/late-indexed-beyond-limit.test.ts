import { afterEach, expect, test } from 'bun:test';
import { rig, type Rig } from '../_ctx.ts';
import { syncSessionsRoute } from '../../index.ts';
import { BASE, session } from '../_fixtures.ts';

let r: Rig;
afterEach(() => r.stop());

test('a late-indexed session is picked up even when more settled sessions than limit sit before it', async () => {
  r = rig();
  r.host.markAdopted();
  r.relic.sessions = Array.from({ length: 10 }, (_, i) => session(i + 1));
  await syncSessionsRoute(r.ctx({ apply: true, limit: 200 }));
  r.relic.sessions.push(session(99, { startedAt: new Date(BASE + 3 * 3600_000 + 60_000).toISOString(), endedAt: new Date(BASE + 3 * 3600_000 + 120_000).toISOString() }));
  expect(await syncSessionsRoute(r.ctx({ apply: true, limit: 2 }))).toMatchObject({ ok: true, created: 1, remaining: 0, skippedSettled: 10 });
  expect(r.host.traces.map((t) => t.sessionId)).toContain('sess-0099');
});
