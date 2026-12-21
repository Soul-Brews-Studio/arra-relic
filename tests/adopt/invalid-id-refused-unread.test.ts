import { afterEach, expect, test } from 'bun:test';
import { rig, type Rig } from '../_ctx.ts';
import { adoptRoute } from '../../index.ts';
import { session } from '../_fixtures.ts';

let r: Rig;
afterEach(() => r.stop());

test('a hub row whose id is not a safe session id is refused as invalid-id and never read or sent', async () => {
  r = rig({ config: { adoptBefore: '2026-06-10T00:00:00Z' } });
  r.relic.sessions = [session(1), session(2, { uuid: 'bad id/../x' })];
  r.host.legacy('sess-0001');
  const out = await adoptRoute(r.ctx({ apply: true }));
  expect(out).toMatchObject({ ok: true, moved: 1, refused: [{ sessionId: 'bad id/../x', reason: 'invalid-id' }] });
  expect(r.relic.log.some((l) => l.includes('bad'))).toBe(false);
  expect(r.host.adoptCalls.flatMap((c) => c.ids)).toEqual(['sess-0001']);
});
