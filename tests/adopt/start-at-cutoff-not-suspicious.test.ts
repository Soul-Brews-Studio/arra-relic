import { afterEach, expect, test } from 'bun:test';
import { rig, type Rig } from '../_ctx.ts';
import { adoptRoute } from '../../index.ts';
import { session } from '../_fixtures.ts';

let r: Rig;
afterEach(() => r.stop());

test('a missing session that started exactly at adoptBefore is not suspicious (the test is strictly before)', async () => {
  r = rig({ config: { adoptBefore: session(1).startedAt! } });
  r.relic.sessions = [session(1)];
  r.host.settings.set('adopt:relic', { moved: 5, already: 0, missing: [], refused: [], suspiciousMissing: [], leftInDefault: [], missingAccepted: false, done: false, at: null });
  expect(await adoptRoute(r.ctx({ apply: true }))).toMatchObject({ ok: true, missing: ['sess-0001'], suspiciousMissing: [] });
});
