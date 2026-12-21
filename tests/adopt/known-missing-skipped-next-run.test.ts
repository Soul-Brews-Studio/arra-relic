import { afterEach, expect, test } from 'bun:test';
import { rig, type Rig } from '../_ctx.ts';
import { adoptRoute } from '../../index.ts';
import { session } from '../_fixtures.ts';

let r: Rig;
afterEach(() => r.stop());

test('an id adopt already found missing is skipped next run, so a limit-1 walk reaches the next id and finishes', async () => {
  r = rig({ config: { adoptBefore: '2026-06-01T00:30:00Z' } });
  r.relic.sessions = [session(1), session(2)];
  r.host.settings.set('adopt:relic', { moved: 5, already: 0, missing: [], refused: [], suspiciousMissing: [], leftInDefault: [], missingAccepted: false, done: false, at: null });
  const first = await adoptRoute(r.ctx({ apply: true, limit: 1 }));
  expect(first).toMatchObject({ ok: true, missing: ['sess-0001'], remaining: 1, done: false });
  const second = await adoptRoute(r.ctx({ apply: true, limit: 1 }));
  expect(second).toMatchObject({ ok: true, missing: ['sess-0002'], remaining: 0, done: true });
});
