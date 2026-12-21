import { afterEach, expect, setSystemTime, test } from 'bun:test';
import { rig, type Rig } from '../_ctx.ts';
import { syncMemoryRoute } from '../../index.ts';
import { note } from '../_fixtures.ts';

let r: Rig;
afterEach(() => { setSystemTime(); r.stop(); });

test('notes the show pool never started (the 75 s ran out) are still remaining', async () => {
  r = rig();
  const notes = [1, 2, 3, 4, 5, 6, 7, 8].map((i) => note(i));
  r.relic.notes = notes;
  for (const n of notes) r.relic.shows[n.uid] = { path: `/m/${n.uid}.md`, text: `Body of ${n.uid}` };
  r.relic.onRequest = (path) => { if (path === '/api/memory') setSystemTime(new Date(Date.now() + 80_000)); };
  const out = await syncMemoryRoute(r.ctx({ apply: true }));
  expect(out).toMatchObject({ ok: true, stoppedEarly: true, created: 0, remaining: 8 });
  expect(r.relic.log.filter((l) => l.startsWith('/api/show'))).toEqual([]);
});
