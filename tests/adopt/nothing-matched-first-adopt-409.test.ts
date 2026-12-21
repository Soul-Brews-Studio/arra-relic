import { afterEach, expect, test } from 'bun:test';
import { rig, type Rig } from '../_ctx.ts';
import { adoptRoute } from '../../index.ts';
import { session } from '../_fixtures.ts';

let r: Rig;
afterEach(() => r.stop());

test('the first apply that finds none of the rows it expected stops, even when none looks "expected" by date', async () => {
  // adoptBefore is earlier than every session, so nothing counts as suspicious: only the first-apply rule can stop this
  r = rig({ config: { adoptBefore: '2026-05-01T00:00:00Z' } });
  r.relic.sessions = [session(1), session(2), session(3)];
  const out = await adoptRoute(r.ctx({ apply: true }));
  expect(out).toMatchObject({ ok: false, status: 409 });
  expect((out as { error: string }).error).toContain('nothing matched on the first adopt');
  expect((r.host.settings.get('adopt:relic') as { done?: boolean } | undefined)?.done ?? false).toBe(false);
});

test('acceptMissing lets it finish', async () => {
  r = rig({ config: { adoptBefore: '2026-05-01T00:00:00Z' } });
  r.relic.sessions = [session(1)];
  expect(await adoptRoute(r.ctx({ apply: true, acceptMissing: true }))).toMatchObject({ ok: true, moved: 0, missing: ['sess-0001'], done: true });
});
