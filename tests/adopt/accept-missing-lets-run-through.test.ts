import { afterEach, expect, test } from 'bun:test';
import { rig, type Rig } from '../_ctx.ts';
import { adoptRoute } from '../../index.ts';
import { session } from '../_fixtures.ts';

const CUT = '2026-06-10T00:00:00Z';
let r: Rig;
afterEach(() => r.stop());

function seed(many: number): void {
  r.relic.sessions = Array.from({ length: many }, (_, i) => session(i + 1));
  r.host.legacy('sess-0001');
  r.host.settings.set('adopt:relic', { moved: 5, already: 0, missing: [], refused: [], suspiciousMissing: [], leftInDefault: [], missingAccepted: false, done: false, at: null });
}

test('acceptMissing lets the run through and is remembered for sync', async () => {
  r = rig({ config: { adoptBefore: CUT } });
  seed(5);
  const out = await adoptRoute(r.ctx({ apply: true, acceptMissing: true }));
  expect(out).toMatchObject({ ok: true, moved: 1, done: true });
  expect((out as unknown as { suspiciousMissing: string[] }).suspiciousMissing).toHaveLength(4);
  expect(r.host.settings.get('adopt:relic')).toMatchObject({ missingAccepted: true, done: true });
});
