import { afterEach, expect, test } from 'bun:test';
import { rig, type Rig } from '../_ctx.ts';
import { session } from '../_fixtures.ts';
 import { adoptRoute, syncMemoryRoute, syncSessionsRoute } from '../../index.ts';

let r: Rig;
afterEach(() => r.stop());

test('a space not in ORACLE_PRIVATE_SPACES is refused before any relic5 or traces call', async () => {
  r = rig({ env: { ORACLE_PRIVATE_SPACES: undefined } });
  r.relic.sessions = [session(1)];
  for (const route of [adoptRoute, syncSessionsRoute, syncMemoryRoute]) {
    const out = await route(r.ctx({ apply: true }));
    expect(out).toMatchObject({ ok: false, status: 409 });
  }
  expect(r.relic.log).toEqual([]);
  expect(r.host.calls.filter((c) => c.startsWith('traces.') || c.startsWith('documents.'))).toEqual([]);
});
