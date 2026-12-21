import { afterEach, expect, test } from 'bun:test';
import { rig, type Rig } from '../_ctx.ts';
import { syncSessionsRoute } from '../../index.ts';
import { session } from '../_fixtures.ts';

let r: Rig;
afterEach(() => r.stop());

test('more synced sessions than limit inside the lookback do not stop newer ones from being reached', async () => {
  r = rig();
  r.host.markAdopted();
  r.relic.sessions = Array.from({ length: 12 }, (_, i) => session(i + 1));
  expect(await syncSessionsRoute(r.ctx({ apply: true, limit: 200 }))).toMatchObject({ ok: true, created: 12, remaining: 0 });
  r.relic.sessions.push(...Array.from({ length: 8 }, (_, i) => session(i + 13)));
  let last: Record<string, unknown> = {};
  for (let call = 0; call < 6 && last.remaining !== 0; call++) {
    last = (await syncSessionsRoute(r.ctx({ apply: true, limit: 3 }))) as Record<string, unknown>;
    expect(last.ok).toBe(true);
    expect(last.created).toBeGreaterThan(0);
  }
  expect(last.remaining).toBe(0);
  expect(r.host.traces).toHaveLength(20);
});
