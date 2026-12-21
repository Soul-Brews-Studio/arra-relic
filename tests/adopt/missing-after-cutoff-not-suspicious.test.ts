import { afterEach, expect, test } from 'bun:test';
import { rig, type Rig } from '../_ctx.ts';
import { adoptRoute } from '../../index.ts';
import { session } from '../_fixtures.ts';

let r: Rig;
afterEach(() => r.stop());

test('sessions that started after adoptBefore are missing but never suspicious, so they do not trip the 10 % stop', async () => {
  r = rig({ config: { adoptBefore: '2026-06-01T02:30:00Z' } });
  r.relic.sessions = [1, 3, 4, 5, 6].map((i) => session(i));
  r.host.legacy('sess-0001', { updatedAt: Date.parse('2026-06-01T02:00:00Z') });
  const out = await adoptRoute(r.ctx({ apply: true }));
  expect(out).toMatchObject({ ok: true, moved: 1, suspiciousMissing: [], done: true });
  expect((out as unknown as { missing: string[] }).missing).toHaveLength(4);
  expect(r.host.settings.get('adopt:relic')).toMatchObject({ suspiciousMissing: [], leftInDefault: [] });
});
