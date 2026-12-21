import { afterEach, expect, test } from 'bun:test';
import { rig, type Rig } from '../_ctx.ts';
import { adoptRoute } from '../../index.ts';
import { session } from '../_fixtures.ts';

let r: Rig;
afterEach(() => r.stop());

test('20 % of a batch expected in default but missing stops the run', async () => {
  r = rig({ config: { adoptBefore: '2026-06-10T00:00:00Z' } });
  r.relic.sessions = Array.from({ length: 10 }, (_, i) => session(i + 1));
  for (let i = 3; i <= 10; i++) r.host.legacy(`sess-${String(i).padStart(4, '0')}`);
  expect(await adoptRoute(r.ctx({ apply: true }))).toMatchObject({ ok: false, status: 409 });
});
