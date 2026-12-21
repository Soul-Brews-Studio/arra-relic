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

test('memoryExclude drops a note by uid, and by file name after it is shown', async () => {
  r = rig({ config: { memoryExclude: 'note-0001, private-file.md' } });
  seed([note(1), note(2), note(3)], (n) => (n.uid === 'note-0002' ? '/m/private-file.md' : `/m/${n.uid}.md`));
  const out = await syncMemoryRoute(r.ctx({ apply: true }));
  expect(out).toMatchObject({ ok: true, created: 1, excluded: 2 });
  expect([...r.host.docs.keys()]).toHaveLength(1);
  expect(JSON.stringify([...r.host.docs.values()])).not.toContain('note-0001');
  expect(r.relic.log.some((l) => l.includes('note-0001'))).toBe(false);
});
