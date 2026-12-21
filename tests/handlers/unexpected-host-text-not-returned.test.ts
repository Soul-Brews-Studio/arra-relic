import { afterEach, expect, test } from 'bun:test';
import { rig, type Rig } from '../_ctx.ts';
import { adoptRoute } from '../../index.ts';
import { session } from '../_fixtures.ts';

let r: Rig;
afterEach(() => r.stop());

test('an unexpected throw from the host is a fixed 500 whose text never reaches the caller', async () => {
  r = rig({ config: { adoptBefore: '2026-06-10T00:00:00Z' } });
  r.relic.sessions = [session(1)];
  const secret = 'disk full at /var/lib/arra/private-space.sqlite';
  (r.host.tracesApi as { list: unknown }).list = async () => { throw new Error(secret); };
  const out = await adoptRoute(r.ctx({ apply: true }));
  expect(out).toEqual({ ok: false, status: 500, error: '500: unexpected error' });
  expect(JSON.stringify(out)).not.toContain('disk full');
});
