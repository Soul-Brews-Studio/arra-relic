import { afterEach, expect, test } from 'bun:test';
import { rig, type Rig } from '../_ctx.ts';
import { syncMemoryRoute } from '../../index.ts';
import { note } from '../_fixtures.ts';

let r: Rig;
afterEach(() => r.stop());

test('a throwing documents.put never echoes the host message back', async () => {
  r = rig();
  r.relic.notes = [note(1)];
  r.relic.shows = { 'note-0001': { path: '/x/mem/a.md', text: 'Body one' } };
  r.host.failDocPut = 2; // the batch, then the single retry
  const out = await syncMemoryRoute(r.ctx({ apply: true }));
  expect(JSON.stringify(out)).not.toContain('db is busy');
  expect((out as unknown as { errors: string[] }).errors.length).toBeGreaterThan(0);
});
