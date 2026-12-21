import { afterEach, expect, test } from 'bun:test';
import { rig, type Rig } from '../_ctx.ts';
import { syncSessionsRoute } from '../../index.ts';
import { session } from '../_fixtures.ts';

let r: Rig;
afterEach(() => r.stop());

test('apply writes one trace per eligible session, oldest first, and moves the watermark', async () => {
  r = rig();
  r.host.markAdopted();
  r.relic.sessions = [session(3), session(1), session(2)];
  r.relic.titles['sess-0002'] = 'A custom title';
  const out = await syncSessionsRoute(r.ctx({ apply: true }));
  expect(out).toMatchObject({ ok: true, dryRun: false, created: 3, remaining: 0 });
  expect(r.host.traces.map((t) => t.sessionId)).toEqual(['sess-0001', 'sess-0002', 'sess-0003']);
  expect(r.host.traces.find((t) => t.sessionId === 'sess-0002')!.query).toBe('A custom title');
  expect(r.host.settings.get('watermark:relic')).toBe(session(3).endedAt!);
  expect(r.host.settings.get('boundSpace')).toBe('relic');
});
