import { afterEach, expect, setSystemTime, test } from 'bun:test';
import { rig, type Rig } from '../_ctx.ts';
import { syncMemoryRoute } from '../../index.ts';
import { note } from '../_fixtures.ts';

let r: Rig;
afterEach(() => { setSystemTime(); r.stop(); });

test('when the 75 s run out after the reads, nothing is written and the notes stay remaining', async () => {
  r = rig();
  r.relic.notes = [note(1), note(2), note(3)];
  for (const n of r.relic.notes) r.relic.shows[n.uid] = { path: `/m/${n.uid}.md`, text: 'body' };
  r.relic.onRequest = (path) => { if (path === '/api/show') setSystemTime(new Date(Date.now() + 80_000)); };
  expect(await syncMemoryRoute(r.ctx({ apply: true }))).toMatchObject({ ok: true, stoppedEarly: true, created: 0, remaining: 3 });
  expect(r.host.putDocCalls).toHaveLength(0);
});
