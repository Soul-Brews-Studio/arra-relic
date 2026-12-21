import { afterEach, expect, test } from 'bun:test';
import { rig, type Rig } from '../_ctx.ts';
import { adoptRoute } from '../../index.ts';
import { session } from '../_fixtures.ts';

let r: Rig;
afterEach(() => r.stop());

test("core's 'own token' refusal becomes a fixed 409 reason, without echoing the message", async () => {
  r = rig({ config: { adoptBefore: '2026-06-10T00:00:00Z' } });
  r.relic.sessions = [session(1)];
  (r.host.tracesApi as { adopt: unknown }).adopt = async () => { throw new Error('host.traces.adopt moves sessions only into a space with its own token (relic)'); };
  const out = await adoptRoute(r.ctx({ apply: true }));
  expect(out).toEqual({ ok: false, status: 409, error: '409: the space has no own token entry' });
});
