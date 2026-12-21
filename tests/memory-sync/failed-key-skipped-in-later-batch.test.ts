import { afterEach, expect, test } from 'bun:test';
import { rig, type Rig } from '../_ctx.ts';
import { syncMemoryRoute } from '../../index.ts';
import { note } from '../_fixtures.ts';

let r: Rig;
afterEach(() => r.stop());

test('a key whose first version failed is not tried again by its next version in a later batch', async () => {
  r = rig();
  // one note file (key a) with two versions 26 notes apart, so they land in different batches of 25
  const notes = [1, ...Array.from({ length: 24 }, (_, i) => i + 2), 26, 27].map((i) => note(i));
  r.relic.notes = notes;
  for (const n of notes) r.relic.shows[n.uid] = { path: n.uid === 'note-0001' || n.uid === 'note-0026' ? '/m/a.md' : `/m/${n.uid}.md`, text: `body ${n.uid}` };
  r.host.failDocPut = 2; // the first batch, then the first version's own retry
  const out = (await syncMemoryRoute(r.ctx({ apply: true }))) as unknown as { created: number; errors: string[] };
  expect(out.created).toBe(25);
  expect(out.errors).toHaveLength(1);
  expect(r.host.putDocCalls).toHaveLength(27); // batch 1, 25 retries, batch 2 without the failed key
});
