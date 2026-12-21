import { afterEach, expect, test } from 'bun:test';
import { rig, type Rig } from '../_ctx.ts';
import { syncSessionsRoute } from '../../index.ts';
import { session } from '../_fixtures.ts';

let r: Rig;
afterEach(() => r.stop());

test('a dry run sees rows owned by someone else and reports them as refused, like the apply', async () => {
  r = rig();
  r.host.markAdopted();
  r.relic.sessions = [session(1), session(2)];
  r.host.traces.push({ sessionId: 'sess-0001', query: 'by a person', project: null, createdBy: null, tenant: 'relic', queryType: 'session', updatedAt: 1, createdAt: 1, fileCount: 0, agentCount: 1, durationMs: null });
  const dry = await syncSessionsRoute(r.ctx({ apply: false }));
  expect(dry).toMatchObject({ ok: true, created: 1, refused: 1 });
  expect(await syncSessionsRoute(r.ctx({ apply: true }))).toMatchObject({ ok: true, created: 1, refused: 1 });
});
