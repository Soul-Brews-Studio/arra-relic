import { afterEach, expect, test } from 'bun:test';
import { rig, type Rig } from '../_ctx.ts';
import { syncSessionsRoute } from '../../index.ts';
import { BASE, session } from '../_fixtures.ts';

let r: Rig;
afterEach(() => r.stop());

test('a session that fails three runs in a row goes to stuck and stops holding the watermark', async () => {
  r = rig();
  r.host.markAdopted();
  r.relic.sessions = [session(1), session(2), session(3)];
  r.relic.failSession.add('sess-0002');
  for (let run = 1; run <= 2; run++) {
    const out = await syncSessionsRoute(r.ctx({ apply: true }));
    expect(out).toMatchObject({ ok: true, relicFailed: ['sess-0002'], stuck: [] });
    expect(r.host.settings.get('watermark:relic')).toBe(session(1).endedAt!);
  }
  const third = await syncSessionsRoute(r.ctx({ apply: true }));
  expect(third).toMatchObject({ ok: true, relicFailed: [], stuck: ['sess-0002'], remaining: 0 });
  expect(r.host.settings.get('watermark:relic')).toBe(session(3).endedAt!);
  expect(r.host.traces.map((t) => t.sessionId)).toEqual(['sess-0001', 'sess-0003']);
  const next = await syncSessionsRoute(r.ctx({ apply: false }));
  expect(next).toMatchObject({ considered: 0, skippedSettled: 2, stuck: ['sess-0002'] });
});
