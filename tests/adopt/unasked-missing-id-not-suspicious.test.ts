import { afterEach, expect, test } from 'bun:test';
import { rig, type Rig } from '../_ctx.ts';
import { adoptRoute } from '../../index.ts';
import { session } from '../_fixtures.ts';

let r: Rig;
afterEach(() => r.stop());

test('a missing id the plugin never asked about has no start time and is not suspicious', async () => {
  r = rig({ config: { adoptBefore: '2026-06-10T00:00:00Z' } });
  r.relic.sessions = [session(1)];
  r.host.settings.set('adopt:relic', { moved: 5, already: 0, missing: [], refused: [], suspiciousMissing: [], leftInDefault: [], missingAccepted: false, done: false, at: null });
  (r.host.tracesApi as { adopt: unknown }).adopt = async () => ({ moved: { 'sess-0001': 't' }, already: [], missing: ['stranger-1', 'stranger-2'], refused: [] });
  expect(await adoptRoute(r.ctx({ apply: true }))).toMatchObject({ ok: true, moved: 1, suspiciousMissing: [] });
});
