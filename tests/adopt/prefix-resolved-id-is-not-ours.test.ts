import { afterEach, expect, test } from 'bun:test';
import { rig, type Rig } from '../_ctx.ts';
import { adoptRoute } from '../../index.ts';
import { session } from '../_fixtures.ts';

let r: Rig;
afterEach(() => r.stop());

test('relic5 resolves ids by prefix: an explicit id that answers with another uuid is refused, not adopted under the typed id', async () => {
  r = rig({ config: { adoptBefore: '2026-06-10T00:00:00Z' } });
  r.relic.sessions = [session(1)];
  r.relic.resolveTo['sess-0001'] = 'sess-0001-longer';
  r.host.legacy('sess-0001');
  const out = await adoptRoute(r.ctx({ apply: true, sessionIds: ['sess-0001'] }));
  expect(out).toMatchObject({ ok: true, moved: 0, refused: [{ sessionId: 'sess-0001', reason: 'not-ours' }] });
  expect(r.host.traces[0].tenant).toBe('default');
});
