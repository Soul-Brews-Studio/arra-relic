import { afterEach, expect, test } from 'bun:test';
import { rig, type Rig } from '../_ctx.ts';
import { syncMemoryRoute } from '../../index.ts';
import { note } from '../_fixtures.ts';

let r: Rig;
afterEach(() => r.stop());

test('errors that documents.put reports are counted with a fixed word, never their host text', async () => {
  r = rig();
  r.relic.notes = [note(1)];
  r.relic.shows = { 'note-0001': { path: '/x/mem/a.md', text: 'Body one' } };
  r.host.docPutErrors = ['vector queue at /private/internal/path is down'];
  const out = await syncMemoryRoute(r.ctx({ apply: true })) as unknown as { errors: string[] };
  expect(JSON.stringify(out)).not.toContain('/private/internal/path');
  expect(out.errors).toEqual(['host reported an error']);
});
