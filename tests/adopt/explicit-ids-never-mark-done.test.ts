import { afterEach, expect, test } from 'bun:test';
import { rig, type Rig } from '../_ctx.ts';
import { adoptRoute, status, syncSessionsRoute } from '../../index.ts';
import { session } from '../_fixtures.ts';

let r: Rig;
afterEach(() => r.stop());

test('an adopt of explicit ids never marks adopt done, so sync stays locked and legacy rows are not stranded', async () => {
  r = rig({ config: { adoptBefore: '2026-06-10T00:00:00Z' } });
  r.relic.sessions = [session(1), session(2), session(3)];
  for (const id of ['sess-0001', 'sess-0002', 'sess-0003']) r.host.legacy(id);
  const one = await adoptRoute(r.ctx({ apply: true, sessionIds: ['sess-0001'] }));
  expect(one).toMatchObject({ ok: true, moved: 1, done: false });
  expect(await status(r.ctx())).toMatchObject({ adopt: { done: false } });
  expect(await syncSessionsRoute(r.ctx({ apply: true }))).toMatchObject({ ok: false, status: 409 });
  expect(r.host.traces.filter((t) => t.tenant === 'default')).toHaveLength(2);
  expect(await adoptRoute(r.ctx({ apply: true }))).toMatchObject({ ok: true, moved: 2, alreadyMine: 1, done: true });
});
