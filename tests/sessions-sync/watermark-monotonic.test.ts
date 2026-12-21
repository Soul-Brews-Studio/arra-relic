import { afterEach, expect, test } from 'bun:test';
import { rig, type Rig } from '../_ctx.ts';
import { syncSessionsRoute } from '../../index.ts';
import { BASE, session } from '../_fixtures.ts';

let r: Rig;
afterEach(() => r.stop());

test('a run over older sessions never moves the watermark back', async () => {
  r = rig();
  r.host.markAdopted();
  const later = session(9).endedAt!;
  r.host.settings.set('watermark:relic', later);
  r.relic.sessions = [session(1), session(2), session(3)];
  const out = await syncSessionsRoute(r.ctx({ apply: true, since: session(1).startedAt }));
  expect(out).toMatchObject({ ok: true, created: 3 });
  expect(r.host.settings.get('watermark:relic')).toBe(later);
});
