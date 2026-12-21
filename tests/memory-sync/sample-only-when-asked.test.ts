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

test('titles appear only in a dry run that asked for a sample, at most 5, and never in an apply', async () => {
  r = rig();
  seed(Array.from({ length: 8 }, (_, i) => note(i + 1)));
  const plain = await syncMemoryRoute(r.ctx({}));
  expect('sample' in plain).toBe(false);
  const sampled = (await syncMemoryRoute(r.ctx({ sample: true }))) as unknown as { sample: string[]; dryRun: boolean };
  expect(sampled.dryRun).toBe(true);
  expect(sampled.sample).toHaveLength(5);
  expect(sampled.sample[0]).toBe('Note title 1');
  expect(r.host.docs.size).toBe(0);
  const applied = await syncMemoryRoute(r.ctx({ apply: true, sample: true }));
  expect('sample' in applied).toBe(false);
});
