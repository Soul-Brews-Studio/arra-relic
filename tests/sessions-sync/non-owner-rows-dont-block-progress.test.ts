import { afterEach, expect, test } from 'bun:test';
import { rig, type Rig } from '../_ctx.ts';
import { syncSessionsRoute } from '../../index.ts';
import { session } from '../_fixtures.ts';

let r: Rig;
afterEach(() => r.stop());

test('rows already in the space under another owner (a put would refuse them) do not hold limit slots', async () => {
  r = rig();
  r.host.markAdopted();
  r.relic.sessions = Array.from({ length: 9 }, (_, i) => session(i + 1));
  for (let i = 1; i <= 6; i++) {
    r.host.traces.push({ sessionId: `sess-000${i}`, query: 'theirs', project: null, createdBy: 'someone-else', tenant: 'relic', queryType: 'session', updatedAt: 1, createdAt: 1, fileCount: 0, agentCount: 1, durationMs: null });
  }
  r.host.settings.set('watermark:relic', session(6).endedAt!);
  let last: Record<string, unknown> = {};
  for (let call = 0; call < 4 && last.remaining !== 0; call++) last = (await syncSessionsRoute(r.ctx({ apply: true, limit: 2 }))) as Record<string, unknown>;
  expect(last.remaining).toBe(0);
  expect(r.host.traces.filter((t) => t.createdBy === 'plugin:relic').map((t) => t.sessionId).sort()).toEqual(['sess-0007', 'sess-0008', 'sess-0009']);
});
