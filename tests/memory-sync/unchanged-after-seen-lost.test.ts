import { afterEach, expect, test } from 'bun:test';
import { rig, type Rig } from '../_ctx.ts';
import { syncMemoryRoute } from '../../index.ts';
import { note } from '../_fixtures.ts';

let r: Rig;
afterEach(() => r.stop());

test('a note whose key already heads at its uid is unchanged and written once only, even if the seen list was lost', async () => {
  r = rig();
  r.relic.notes = [note(1)];
  r.relic.shows['note-0001'] = { path: '/m/a.md', text: 'body' };
  expect(await syncMemoryRoute(r.ctx({ apply: true }))).toMatchObject({ ok: true, created: 1 });
  r.host.settings.delete('memorySeen:relic');
  const calls = r.host.putDocCalls.length;
  expect(await syncMemoryRoute(r.ctx({ apply: true }))).toMatchObject({ ok: true, created: 0, unchanged: 1, stale: 0, remaining: 0 });
  expect(r.host.putDocCalls).toHaveLength(calls);
});
