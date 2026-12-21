import { afterEach, expect, test } from 'bun:test';
import { rig, type Rig } from '../_ctx.ts';
import { syncSessionsRoute } from '../../index.ts';
import { session } from '../_fixtures.ts';

let r: Rig;
afterEach(() => r.stop());

test('a session adopt refused stays out of the sync and is counted', async () => {
  r = rig();
  r.host.markAdopted({ refused: [{ sessionId: 'sess-0001', reason: 'linked' }] });
  r.relic.sessions = [session(1), session(2)];
  const out = await syncSessionsRoute(r.ctx({ apply: true }));
  expect(out).toMatchObject({ ok: true, created: 1, skippedAdoptRefused: 1 });
  expect(r.host.traces.map((t) => t.sessionId)).toEqual(['sess-0002']);
});
