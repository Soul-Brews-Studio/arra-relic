import { afterEach, expect, test } from 'bun:test';
import { rig, type Rig } from '../_ctx.ts';
import { adoptRoute, status } from '../../index.ts';
import { OTHER_REPO, session } from '../_fixtures.ts';

const CUT = '2026-06-10T00:00:00Z';
let r: Rig;
afterEach(() => r.stop());

test('an apply without adoptBefore is a 400; a dry run proceeds with now - 60 s', async () => {
  r = rig();
  r.relic.sessions = [session(1)];
  r.host.legacy('sess-0001');
  expect(await adoptRoute(r.ctx({ apply: true }))).toEqual({ ok: false, status: 400, error: "400: set adoptBefore to the legacy tool's last run before adopt apply" });
  const dry = await adoptRoute(r.ctx({}));
  expect(dry).toMatchObject({ ok: true, dryRun: true, cutoff: { source: 'dry-run-now' }, candidates: 1, considered: 1, moved: 0 });
  expect(r.host.traces[0].tenant).toBe('default');
});

test('with the setting an apply moves the legacy trace, keeps nothing of its text, and marks done', async () => {
  r = rig({ config: { adoptBefore: CUT } });
  r.relic.sessions = [session(1)];
  r.relic.titles['sess-0001'] = 'Real title';
  r.host.legacy('sess-0001');
  const out = await adoptRoute(r.ctx({ apply: true }));
  expect(out).toMatchObject({ ok: true, cutoff: { source: 'setting', at: '2026-06-10T00:00:00.000Z' }, moved: 1, remaining: 0, done: true });
  expect(r.host.traces[0]).toMatchObject({ tenant: 'relic', createdBy: 'plugin:relic', query: 'Real title' });
  expect(r.host.settings.get('boundSpace')).toBe('relic');
});
