import { afterEach, expect, test } from 'bun:test';
import { rig, type Rig } from '../_ctx.ts';
import { syncSessionsRoute } from '../../index.ts';
import { OUR_REPO, session } from '../_fixtures.ts';

let r: Rig;
afterEach(() => r.stop());

test('a sibling repo whose name starts with ours is never synced, even with adoptRelated on', async () => {
  r = rig({ config: { adoptRelated: true } });
  r.host.markAdopted();
  r.relic.sessions = [session(1), session(2, { repo: `${OUR_REPO}-oracle` }), session(3, { repo: `${OUR_REPO}-wt-feature` })];
  await syncSessionsRoute(r.ctx({ apply: true }));
  expect(r.host.traces.map((t) => t.sessionId).sort()).toEqual(['sess-0001', 'sess-0003']);
});
