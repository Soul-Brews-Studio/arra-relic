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

test('feedback, project and reference come in; user and note do not, and byType still shows them', async () => {
  r = rig();
  seed([note(1, { type: 'feedback' }), note(2, { type: 'user' }), note(3, { type: 'note' }), note(4, { type: 'project' }), note(5, { type: 'reference' }), note(6, { project: 'Other-Project' })]);
  const out = await syncMemoryRoute(r.ctx({ apply: true }));
  expect(out).toMatchObject({ ok: true, notes: 5, created: 3, byType: { feedback: 1, user: 1, note: 1, project: 1, reference: 1 } });
  expect(r.host.docs.size).toBe(3);
  expect(r.relic.log.filter((l) => l.startsWith('/api/show'))).toHaveLength(3);
});
