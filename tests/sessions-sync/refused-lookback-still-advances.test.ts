import { afterEach, expect, test } from 'bun:test';
import { rig, type Rig } from '../_ctx.ts';
import { syncSessionsRoute } from '../../index.ts';
import { session } from '../_fixtures.ts';
import { lateAt } from './_dense.ts';

let r: Rig;
afterEach(() => r.stop());

test('a lookback relic5 cannot split (over 500 across its start) is reported, and the forward read still writes new sessions', async () => {
  r = rig();
  r.host.markAdopted();
  r.relic.sessions = Array.from({ length: 5 }, (_, i) => session(i + 1));
  await syncSessionsRoute(r.ctx({ apply: true }));
  const wm = Date.parse(r.host.settings.get('watermark:relic') as string);
  // 501 late-indexed sessions that straddle the start of the lookback: every narrowed window still holds them all
  const pile = lateAt(0, wm, 47);
  r.relic.sessions.push(...Array.from({ length: 501 }, (_, i) => ({ ...pile, uuid: `pile-${i}`, startedAt: new Date(wm - 50 * 3600_000).toISOString() })));
  r.relic.sessions.push(session(7000, { startedAt: new Date(wm + 600_000).toISOString(), endedAt: new Date(wm + 660_000).toISOString() }));
  const out = await syncSessionsRoute(r.ctx({ apply: true })) as unknown as { ok: boolean; lookbackSkipped?: boolean };
  expect(out).toMatchObject({ ok: true, lookbackSkipped: true });
  expect(r.host.traces.map((t) => t.sessionId)).toContain('sess-7000');
});
