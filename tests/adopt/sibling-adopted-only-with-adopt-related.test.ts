import { afterEach, expect, test } from 'bun:test';
import { rig, type Rig } from '../_ctx.ts';
import { adoptRoute } from '../../index.ts';
import { OUR_REPO, session } from '../_fixtures.ts';

const CUT = '2026-06-10T00:00:00Z';
let r: Rig;
afterEach(() => r.stop());

function seed(): void {
  r.relic.sessions = [session(1), session(2, { repo: `${OUR_REPO}-oracle` })];
  r.host.legacy('sess-0001');
  r.host.legacy('sess-0002');
}

test('adoptRelated off: only our repo is a candidate; the sibling trace stays put', async () => {
  r = rig({ config: { adoptBefore: CUT } });
  seed();
  expect(await adoptRoute(r.ctx({ apply: true }))).toMatchObject({ ok: true, candidates: 1, moved: 1 });
});

test('adoptRelated on: the sibling repo legacy trace moves out of default too', async () => {
  r = rig({ config: { adoptBefore: CUT, adoptRelated: true } });
  seed();
  expect(await adoptRoute(r.ctx({ apply: true }))).toMatchObject({ ok: true, candidates: 2, moved: 2, done: true });
});

test('adoptRelated on: an explicit sibling id is accepted; off, it is refused as not ours', async () => {
  r = rig({ config: { adoptBefore: CUT } });
  seed();
  const off = await adoptRoute(r.ctx({ apply: true, sessionIds: ['sess-0002'] })) as unknown as { refused: Array<{ reason: string }> };
  expect(off.refused.map((x) => x.reason)).toContain('not-ours');
  r.stop();
  r = rig({ config: { adoptBefore: CUT, adoptRelated: true } });
  seed();
  expect(await adoptRoute(r.ctx({ apply: true, sessionIds: ['sess-0002'] }))).toMatchObject({ ok: true, moved: 1 });
});
