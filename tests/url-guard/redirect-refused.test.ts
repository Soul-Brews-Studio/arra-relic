import { afterEach, expect, test } from 'bun:test';
import { rig, type Rig } from '../_ctx.ts';
import { syncSessionsRoute } from '../../index.ts';

let r: Rig;
afterEach(() => r.stop());

test('a redirect from the hub is an error, never followed, and the error names only the path', async () => {
  r = rig();
  r.relic.mode = 'redirect';
  const out = await syncSessionsRoute(r.ctx({}));
  expect(out).toMatchObject({ ok: false, status: 502 });
  const text = JSON.stringify(out);
  expect(text).toContain('/api/sessions');
  expect(text).not.toContain('127.0.0.1');
  expect(r.relic.log).toHaveLength(1);
});
