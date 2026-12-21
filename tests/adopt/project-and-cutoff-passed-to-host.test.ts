import { afterEach, expect, test } from 'bun:test';
import { rig, type Rig } from '../_ctx.ts';
import { adoptRoute } from '../../index.ts';
import { session } from '../_fixtures.ts';

let r: Rig;
afterEach(() => r.stop());

test('adopt passes the configured project and the cutoff, so a trace of another project is not moved', async () => {
  r = rig({ config: { adoptBefore: '2026-06-10T00:00:00Z' } });
  r.relic.sessions = [session(1), session(2)];
  r.host.legacy('sess-0001');
  r.host.legacy('sess-0002', { project: 'github.com/example/other' });
  r.host.settings.set('adopt:relic', { moved: 5, already: 0, missing: [], refused: [], suspiciousMissing: [], leftInDefault: [], missingAccepted: false, done: false, at: null });
  const out = await adoptRoute(r.ctx({ apply: true, acceptMissing: true }));
  expect(out).toMatchObject({ ok: true, moved: 1, missing: ['sess-0002'] });
  expect(r.host.adoptCalls[0].opts).toEqual({ writtenBefore: Date.parse('2026-06-10T00:00:00Z'), project: 'github.com/soul-brews-studio/arra-oracle-v3' });
});
