import { afterEach, expect, test } from 'bun:test';
import { rig, type Rig } from '../_ctx.ts';
import { syncSessionsRoute } from '../../index.ts';
import { BASE, session } from '../_fixtures.ts';

let r: Rig;
afterEach(() => r.stop());

test('a 48 h lookback holding more than 500 sessions is skipped out loud (lookbackSkipped), never silently cut', async () => {
  r = rig();
  r.host.markAdopted();
  const mk = (i: number) => session(i, { startedAt: new Date(BASE + i * 300_000).toISOString(), endedAt: new Date(BASE + i * 300_000 + 60_000).toISOString() });
  r.relic.sessions = Array.from({ length: 600 }, (_, i) => mk(i + 1));
  for (let i = 0; i < 4; i++) await syncSessionsRoute(r.ctx({ apply: true, limit: 200 }));
  r.relic.sessions.push(mk(601));
  const out = await syncSessionsRoute(r.ctx({ apply: true, limit: 200 }));
  expect(out).toMatchObject({ ok: true, lookbackSkipped: true, remaining: 0 });
  expect(r.host.traces).toHaveLength(601);
});
