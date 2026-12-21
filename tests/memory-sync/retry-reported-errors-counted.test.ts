import { afterEach, expect, test } from 'bun:test';
import { rig, type Rig } from '../_ctx.ts';
import { syncMemoryRoute } from '../../index.ts';
import { note } from '../_fixtures.ts';

let r: Rig;
afterEach(() => r.stop());

test('errors reported by the one-by-one retry are counted too, with the fixed word', async () => {
  r = rig();
  r.relic.notes = [note(1)];
  r.relic.shows = { 'note-0001': { path: '/x/mem/a.md', text: 'Body one' } };
  r.host.failDocPut = 1; // the batch throws, the single retry answers
  r.host.docPutErrors = ['queue down at /private/internal/path'];
  const out = await syncMemoryRoute(r.ctx({ apply: true })) as unknown as { errors: string[] };
  expect(out.errors).toEqual(['host reported an error']);
  expect(JSON.stringify(out)).not.toContain('/private/internal/path');
});
