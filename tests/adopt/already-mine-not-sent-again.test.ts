import { afterEach, expect, test } from 'bun:test';
import { rig, type Rig } from '../_ctx.ts';
import { adoptRoute } from '../../index.ts';
import { session } from '../_fixtures.ts';

let r: Rig;
afterEach(() => r.stop());

test('a session that is already ours is counted and neither read from the hub nor sent to adopt', async () => {
  r = rig({ config: { adoptBefore: '2026-06-10T00:00:00Z' } });
  r.relic.sessions = [session(1), session(2)];
  r.host.legacy('sess-0002');
  r.host.traces.push({ sessionId: 'sess-0001', query: 'mine', project: null, createdBy: 'plugin:relic', tenant: 'relic', queryType: 'session', updatedAt: 1, createdAt: 1, fileCount: 0, agentCount: 1, durationMs: null });
  expect(await adoptRoute(r.ctx({ apply: true }))).toMatchObject({ ok: true, alreadyMine: 1, moved: 1, already: 0 });
  expect(r.host.adoptCalls.flatMap((c) => c.ids)).toEqual(['sess-0002']);
  expect(r.relic.log.some((l) => l.includes('sess-0001') && l.startsWith('/api/session?'))).toBe(false);
});
