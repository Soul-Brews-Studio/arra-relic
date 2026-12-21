import { afterEach, expect, test } from 'bun:test';
import { rig, type Rig } from '../_ctx.ts';
import { SEEN_CAP } from '../../state.ts';
import { syncMemoryRoute } from '../../index.ts';
import { note } from '../_fixtures.ts';

let r: Rig;
afterEach(() => r.stop());

test('memorySeen is capped: the oldest uids drop off and the newest stays', async () => {
  r = rig();
  r.host.settings.set('memorySeen:relic', Array.from({ length: SEEN_CAP }, (_, i) => `old-${i}`));
  r.relic.notes = [note(1)];
  r.relic.shows['note-0001'] = { path: '/m/a.md', text: 'body' };
  await syncMemoryRoute(r.ctx({ apply: true }));
  const seen = r.host.settings.get('memorySeen:relic') as string[];
  expect(seen).toHaveLength(SEEN_CAP);
  expect(seen[0]).toBe('old-1');
  expect(seen.at(-1)).toBe('note-0001');
});
