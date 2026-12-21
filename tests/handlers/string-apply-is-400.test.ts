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
