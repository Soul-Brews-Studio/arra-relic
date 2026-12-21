import { afterEach, expect, test } from 'bun:test';
import { rig, type Rig } from '../_ctx.ts';
import { syncSessionsRoute } from '../../index.ts';
import { BASE, session } from '../_fixtures.ts';

let r: Rig;
afterEach(() => r.stop());

test('sessions adopt expected in default but did not find are left alone, unless the operator accepted that', async () => {
  r = rig();
  r.host.markAdopted({ suspiciousMissing: ['sess-0002'] });
  r.relic.sessions = [session(1), session(2), session(3)];
  const out = await syncSessionsRoute(r.ctx({ apply: true }));
  expect(out).toMatchObject({ ok: true, created: 2, skippedSuspicious: 1 });
  expect(r.host.traces.map((t) => t.sessionId)).toEqual(['sess-0001', 'sess-0003']);

  r.host.markAdopted({ suspiciousMissing: ['sess-0002'], missingAccepted: true });
  const again = await syncSessionsRoute(r.ctx({ apply: true, since: session(1).startedAt }));
  expect(again).toMatchObject({ ok: true, created: 1, skippedSuspicious: 0 });
});

test('apply needs adopt done; a dry run does not', async () => {
  r = rig();
  r.relic.sessions = [session(1)];
  expect(await syncSessionsRoute(r.ctx({ apply: true }))).toMatchObject({ ok: false, status: 409 });
  expect(await syncSessionsRoute(r.ctx({}))).toMatchObject({ ok: true, dryRun: true, considered: 1, created: 1 });
  expect(r.host.traces).toHaveLength(0);
});
