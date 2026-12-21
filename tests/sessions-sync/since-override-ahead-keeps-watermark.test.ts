import { afterEach, expect, test } from 'bun:test';
import { rig, type Rig } from '../_ctx.ts';
import { syncSessionsRoute } from '../../index.ts';
import { BASE, session } from '../_fixtures.ts';

let r: Rig;
afterEach(() => r.stop());

test('a since ahead of the watermark is a one-off look: the watermark stays', async () => {
  r = rig();
  r.host.markAdopted();
  const mark = session(2).endedAt!;
  r.host.settings.set('watermark:relic', mark);
  r.relic.sessions = [session(1), session(2), session(5), session(6)];
  const out = await syncSessionsRoute(r.ctx({ apply: true, since: session(5).startedAt }));
  expect(out).toMatchObject({ ok: true, created: 2 });
  expect(r.host.settings.get('watermark:relic')).toBe(mark);
});

test('without that override the same run moves it to the newest session', async () => {
  r = rig();
  r.host.markAdopted();
  r.host.settings.set('watermark:relic', session(2).endedAt!);
  r.relic.sessions = [session(1), session(2), session(5), session(6)];
  await syncSessionsRoute(r.ctx({ apply: true }));
  expect(r.host.settings.get('watermark:relic')).toBe(session(6).endedAt!);
});
