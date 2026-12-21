import { afterEach, expect, test } from 'bun:test';
import { rig, type Rig } from '../_ctx.ts';
import { syncSessionsRoute } from '../../index.ts';
import { BASE, session } from '../_fixtures.ts';

let r: Rig;
afterEach(() => r.stop());

test('a session another owner holds is refused, counted, and the watermark moves past it', async () => {
  r = rig();
  r.host.markAdopted();
  r.relic.sessions = [session(1), session(2), session(3)];
  r.host.traces.push({ sessionId: 'sess-0002', query: 'theirs', project: null, createdBy: 'person', tenant: 'relic', queryType: 'session', updatedAt: 1, createdAt: 1, fileCount: 0, agentCount: 1, durationMs: null });
  const out = await syncSessionsRoute(r.ctx({ apply: true }));
  expect(out).toMatchObject({ ok: true, created: 2, refused: 1, remaining: 0 });
  expect(r.host.settings.get('watermark:relic')).toBe(session(3).endedAt!);
});
