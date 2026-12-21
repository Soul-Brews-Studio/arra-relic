import { afterEach, expect, test } from 'bun:test';
import { rig, type Rig } from '../_ctx.ts';
import { syncMemoryRoute } from '../../index.ts';
import { note } from '../_fixtures.ts';

let r: Rig;
afterEach(() => r.stop());

function seed(notes: ReturnType<typeof note>[], file = (n: ReturnType<typeof note>) => `/m/${n.uid}.md`): void {
  r.relic.notes = notes;
  for (const n of notes) r.relic.shows[n.uid] = { path: file(n), text: `Body of ${n.uid}` };
}

test('30 rewrites of one note: batches of 25 chain through supersedes, and the key ends at v30', async () => {
  r = rig();
  seed(Array.from({ length: 30 }, (_, i) => note(i + 1)), () => '/m/same-file.md');
  const out = await syncMemoryRoute(r.ctx({ apply: true }));
  expect(out).toMatchObject({ ok: true, created: 1, superseded: 29, refused: 0, errors: [], remaining: 0 });
  expect(r.host.putDocCalls.map((c) => c.docs.length)).toEqual([25, 5]);
  const key = r.host.putDocCalls[0].docs[0].id.split('-')[1];
  expect(r.host.putDocCalls[0].docs[0].supersedes).toBeUndefined();
  expect(r.host.putDocCalls[1].docs[0].supersedes).toBe(`memory-${key}-v25`);
  expect(r.host.settings.get(`memory:relic:${key}`)).toMatchObject({ n: 30, head: `memory-${key}-v30`, uid: 'note-0030' });
  expect([...r.host.docs.values()].filter((d) => !d.superseded)).toHaveLength(1);
  const again = await syncMemoryRoute(r.ctx({ apply: true }));
  expect(again).toMatchObject({ ok: true, created: 0, superseded: 0, considered: 0 });
});

test('a note older than the head of its key is stale, not a new version', async () => {
  r = rig();
  seed([note(5)], () => '/m/f.md');
  await syncMemoryRoute(r.ctx({ apply: true }));
  r.host.settings.delete('memorySeen:relic');
  seed([note(2, { uid: 'note-old' })], () => '/m/f.md');
  expect(await syncMemoryRoute(r.ctx({ apply: true }))).toMatchObject({ ok: true, stale: 1, created: 0, superseded: 0 });
  expect(r.host.docs.size).toBe(1);
});
