import { afterEach, expect, test } from 'bun:test';
import { rig, type Rig } from '../_ctx.ts';
import { syncSessionsRoute } from '../../index.ts';
import { BASE, session } from '../_fixtures.ts';

let r: Rig;
afterEach(() => r.stop());

test('more than 500 settled sessions in the lookback do not stall the sync: new sessions are still written', async () => {
  r = rig();
  r.host.markAdopted();
  // 600 sessions 5 minutes apart: all inside the 48 h lookback of the watermark they leave behind
  const mk = (i: number) => session(i, { startedAt: new Date(BASE + i * 300_000).toISOString(), endedAt: new Date(BASE + i * 300_000 + 60_000).toISOString() });
  r.relic.sessions = Array.from({ length: 600 }, (_, i) => mk(i + 1));
  for (let i = 0; i < 4; i++) await syncSessionsRoute(r.ctx({ apply: true, limit: 200 }));
  expect(r.host.traces).toHaveLength(600);
  r.relic.sessions.push(...[601, 602, 603, 604, 605].map(mk));
  let last: unknown;
  for (let i = 0; i < 3; i++) last = await syncSessionsRoute(r.ctx({ apply: true, limit: 200 }));
  expect(last).toMatchObject({ ok: true, remaining: 0 });
  expect(r.host.traces).toHaveLength(605);
});
