import { afterEach, expect, test } from 'bun:test';
import { rig, type Rig } from '../_ctx.ts';
import { adoptRoute } from '../../index.ts';
import { session } from '../_fixtures.ts';

let r: Rig;
afterEach(() => r.stop());

test("core's 'taken in <space>' becomes a fixed word in the result and in the stored state", async () => {
  r = rig({ config: { adoptBefore: '2026-06-10T00:00:00Z' } });
  r.relic.sessions = [session(1)];
  (r.host.tracesApi as { adopt: unknown }).adopt = async () => ({ moved: {}, already: [], missing: [], refused: [{ sessionId: 'sess-0001', reason: 'taken in relic' }] });
  const out = await adoptRoute(r.ctx({ apply: true }));
  expect(out).toMatchObject({ ok: true, refused: [{ sessionId: 'sess-0001', reason: 'taken' }] });
  expect(JSON.stringify(out)).not.toContain('relic');
  expect(JSON.stringify(r.host.settings.get('adopt:relic'))).not.toContain('relic');
});
