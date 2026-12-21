import { afterEach, expect, setSystemTime, test } from 'bun:test';
import { rig, type Rig } from '../_ctx.ts';
import { adoptRoute } from '../../index.ts';

let r: Rig;
afterEach(() => { setSystemTime(); r.stop(); });

test('with no adoptBefore a dry run uses one minute ago as the cutoff and says where it came from', async () => {
  r = rig();
  const now = new Date('2026-09-01T12:00:00Z');
  setSystemTime(now);
  expect(await adoptRoute(r.ctx({}))).toMatchObject({ ok: true, dryRun: true, cutoff: { at: '2026-09-01T11:59:00.000Z', source: 'dry-run-now' } });
});
