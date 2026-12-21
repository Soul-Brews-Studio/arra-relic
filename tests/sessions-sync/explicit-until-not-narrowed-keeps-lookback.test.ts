import { afterEach, expect, test } from 'bun:test';
import { rig, type Rig } from '../_ctx.ts';
import { syncSessionsRoute } from '../../index.ts';
import { session } from '../_fixtures.ts';
import { lateAt } from './_dense.ts';

let r: Rig;
afterEach(() => r.stop());

test('an until that relic5 did not have to narrow keeps the lookback: no skip, the late session is written', async () => {
  r = rig();
  r.host.markAdopted();
  r.relic.sessions = Array.from({ length: 10 }, (_, i) => session(i + 1));
  await syncSessionsRoute(r.ctx({ apply: true }));
  const wmIso = r.host.settings.get('watermark:relic') as string;
  r.relic.sessions.push(lateAt(9004, Date.parse(wmIso), 3));
  const out = await syncSessionsRoute(r.ctx({ apply: true, until: wmIso })) as unknown as { lookbackSkipped?: boolean };
  expect(out.lookbackSkipped).toBeUndefined();
  expect(r.host.traces.map((t) => t.sessionId)).toContain('sess-9004');
});
