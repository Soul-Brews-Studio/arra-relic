import { afterEach, expect, test } from 'bun:test';
import { rig, type Rig } from '../_ctx.ts';
import { adoptRoute, status } from '../../index.ts';
import { OTHER_REPO, session } from '../_fixtures.ts';

const CUT = '2026-06-10T00:00:00Z';
let r: Rig;
afterEach(() => r.stop());

test('an explicit id is re-checked through relic5 and a repo that is not ours is refused, not adopted', async () => {
  r = rig({ config: { adoptBefore: CUT } });
  r.relic.sessions = [session(1), session(2, { repo: OTHER_REPO })];
  r.host.legacy('sess-0001');
  r.host.legacy('sess-0002');
  const out = await adoptRoute(r.ctx({ apply: true, sessionIds: ['sess-0001', 'sess-0002'] }));
  expect(out).toMatchObject({ ok: true, moved: 1, refused: [{ sessionId: 'sess-0002', reason: 'not-ours' }] });
  expect(r.host.traces.find((t) => t.sessionId === 'sess-0002')!.tenant).toBe('default');
  expect(r.relic.log.filter((l) => l.startsWith('/api/session?id=sess-0002'))).toHaveLength(1);
});
