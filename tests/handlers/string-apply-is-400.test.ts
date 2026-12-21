import { afterEach, expect, test } from 'bun:test';
import { rig, type Rig } from '../_ctx.ts';
import { adoptRoute, syncMemoryRoute, syncSessionsRoute } from '../../index.ts';
import { session } from '../_fixtures.ts';

let r: Rig;
afterEach(() => r.stop());

test("apply:'true' (a string) is a 400 and writes nothing; only the boolean true writes", async () => {
  r = rig();
  r.host.markAdopted();
  r.relic.sessions = [session(1)];
  for (const route of [adoptRoute, syncSessionsRoute, syncMemoryRoute]) {
    expect(await route(r.ctx({ apply: 'true' }))).toMatchObject({ ok: false, status: 400 });
    expect(await route(r.ctx({ apply: 1 }))).toMatchObject({ ok: false, status: 400 });
  }
  expect(r.host.traces).toHaveLength(0);
  expect(r.relic.log).toEqual([]);
  expect(await syncSessionsRoute(r.ctx({ apply: true }))).toMatchObject({ ok: true, dryRun: false, created: 1 });
});

test('limit, since and sessionIds are checked strictly', async () => {
  r = rig();
  for (const body of [{ limit: 0 }, { limit: 501 }, { limit: 1.5 }, { limit: '5' }, { since: 'yesterday' }, { since: '2026-02-30x' }, { sample: 'yes' }]) {
    expect(await syncSessionsRoute(r.ctx(body))).toMatchObject({ ok: false, status: 400 });
  }
  for (const body of [{ sessionIds: 'a' }, { sessionIds: ['a', 'a'] }, { sessionIds: ['bad id'] }, { sessionIds: new Array(501).fill('x').map((_, i) => `s${i}`) }, { acceptMissing: 'y' }]) {
    expect(await adoptRoute(r.ctx(body))).toMatchObject({ ok: false, status: 400 });
  }
  expect(r.relic.log).toEqual([]);
});
