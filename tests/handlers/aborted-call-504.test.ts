import { afterEach, expect, test } from 'bun:test';
import { rig, type Rig } from '../_ctx.ts';
import { adoptRoute } from '../../index.ts';
import { session } from '../_fixtures.ts';

let r: Rig;
afterEach(() => r.stop());

test('a throw after the call was aborted is a 504, even when the message is a known host refusal', async () => {
  r = rig({ config: { adoptBefore: '2026-06-10T00:00:00Z' } });
  r.relic.sessions = [session(1)];
  const ac = new AbortController();
  (r.host.tracesApi as { adopt: unknown }).adopt = async () => { ac.abort(); throw new Error('host.traces.adopt moves sessions only into a space with its own token (relic)'); };
  expect(await adoptRoute(r.ctx({ apply: true }, { signal: ac.signal }))).toEqual({ ok: false, status: 504, error: '504: the call was aborted' });
});
