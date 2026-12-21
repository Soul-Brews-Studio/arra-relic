import { afterEach, expect, test } from 'bun:test';
import { rig, type Rig } from '../_ctx.ts';
import { adoptRoute } from '../../index.ts';
import { session } from '../_fixtures.ts';

let r: Rig;
afterEach(() => r.stop());

test('exactly 10 % of a batch expected in default but missing does not stop the run', async () => {
  r = rig({ config: { adoptBefore: '2026-06-10T00:00:00Z' } });
  r.relic.sessions = Array.from({ length: 10 }, (_, i) => session(i + 1));
  for (let i = 2; i <= 10; i++) r.host.legacy(`sess-${String(i).padStart(4, '0')}`);
  expect(await adoptRoute(r.ctx({ apply: true }))).toMatchObject({ ok: true, moved: 9, suspiciousMissing: ['sess-0001'], done: true });
});
