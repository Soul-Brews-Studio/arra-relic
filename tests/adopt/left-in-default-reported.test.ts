import { afterEach, expect, test } from 'bun:test';
import { rig, type Rig } from '../_ctx.ts';
import { adoptRoute, status } from '../../index.ts';
import { OTHER_REPO, session } from '../_fixtures.ts';

const CUT = '2026-06-10T00:00:00Z';
let r: Rig;
afterEach(() => r.stop());

test('a linked legacy trace is refused, stays in default, and is counted in leftInDefault', async () => {
  r = rig({ config: { adoptBefore: CUT } });
  r.relic.sessions = [session(1), session(2)];
  r.host.legacy('sess-0001');
  r.host.legacy('sess-0002', { linked: true });
  const out = await adoptRoute(r.ctx({ apply: true }));
  expect(out).toMatchObject({ ok: true, moved: 1, refused: [{ sessionId: 'sess-0002', reason: 'linked' }], done: true });
  expect(r.host.traces.find((t) => t.sessionId === 'sess-0002')!.tenant).toBe('default');
  expect(await status(r.ctx())).toMatchObject({ adopt: { leftInDefault: 1, refused: 1, moved: 1, done: true } });
});
