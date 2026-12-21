import { afterEach, expect, test } from 'bun:test';
import { rig, type Rig } from '../_ctx.ts';
import { adoptRoute, status } from '../../index.ts';
import { OTHER_REPO, session } from '../_fixtures.ts';

const CUT = '2026-06-10T00:00:00Z';
let r: Rig;
afterEach(() => r.stop());

test('a default-space session trace written after the cutoff is not the legacy tool\'s: it stays', async () => {
  r = rig({ config: { adoptBefore: CUT } });
  r.relic.sessions = [session(1), session(2)];
  r.host.legacy('sess-0001');
  r.host.legacy('sess-0002', { updatedAt: Date.parse('2026-07-01T00:00:00Z') });
  const out = await adoptRoute(r.ctx({ apply: true, acceptMissing: true }));
  expect(out).toMatchObject({ ok: true, moved: 1 });
  const left = r.host.traces.find((t) => t.sessionId === 'sess-0002')!;
  expect(left).toMatchObject({ tenant: 'default', createdBy: null, query: 'legacy first-turn text' });
});
