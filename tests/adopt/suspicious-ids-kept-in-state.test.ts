import { afterEach, expect, test } from 'bun:test';
import { rig, type Rig } from '../_ctx.ts';
import { adoptRoute } from '../../index.ts';
import { session } from '../_fixtures.ts';

let r: Rig;
afterEach(() => r.stop());

test('suspicious missing ids are stored, and listed as left in default', async () => {
  r = rig({ config: { adoptBefore: '2026-06-10T00:00:00Z' } });
  r.relic.sessions = [session(1), session(2)];
  r.host.legacy('sess-0001');
  await adoptRoute(r.ctx({ apply: true, acceptMissing: true }));
  expect(r.host.settings.get('adopt:relic')).toMatchObject({ suspiciousMissing: ['sess-0002'], leftInDefault: ['sess-0002'], missing: ['sess-0002'] });
});
