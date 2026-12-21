import { afterEach, expect, test } from 'bun:test';
import { rig, type Rig } from '../_ctx.ts';
import { syncSessionsRoute } from '../../index.ts';
import { BASE, session } from '../_fixtures.ts';

let r: Rig;
afterEach(() => r.stop());

test('more than 500 sessions in a window: the window is halved until they fit', async () => {
  r = rig();
  r.host.markAdopted();
  r.relic.sessions = Array.from({ length: 700 }, (_, i) => session(i + 1));
  r.relic.sessions.forEach((s, i) => { s.startedAt = new Date(BASE + i * 6 * 3600_000).toISOString(); s.endedAt = new Date(BASE + i * 6 * 3600_000 + 1800_000).toISOString(); });
  const out = (await syncSessionsRoute(r.ctx({ since: '2026-05-01', apply: false }))) as unknown as { found: number; window: { since: string; until: string } };
  expect(out.found).toBeLessThanOrEqual(500);
  expect(out.found).toBeGreaterThan(0);
  expect(out.window.until).not.toBeNull();
  expect(r.relic.log.filter((l) => l.startsWith('/api/sessions')).length).toBeGreaterThan(1);
});

test('a window that cannot be narrowed under 500 is a 409', async () => {
  r = rig();
  r.relic.sessions = Array.from({ length: 600 }, (_, i) => session(i, { startedAt: new Date(BASE).toISOString(), endedAt: new Date(BASE + 1000).toISOString() }));
  const out = await syncSessionsRoute(r.ctx({ since: '2026-05-01' }));
  expect(out).toMatchObject({ ok: false, status: 409 });
  expect((out as { error: string }).error).toContain('narrowest window');
});
