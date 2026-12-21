import { afterEach, expect, test } from 'bun:test';
import { rig, type Rig } from '../_ctx.ts';
import { syncMemoryRoute } from '../../index.ts';
import { note } from '../_fixtures.ts';

let r: Rig;
afterEach(() => r.stop());

test('memorySeen is updated right after each successful batch, not once at the end', async () => {
  r = rig();
  r.relic.notes = Array.from({ length: 30 }, (_, i) => note(i + 1));
  for (const n of r.relic.notes) r.relic.shows[n.uid] = { path: `/m/${n.uid}.md`, text: 'body' };
  const real = r.host.documentsApi.put;
  const seenAtCall: number[] = [];
  r.host.documentsApi.put = async (docs, opts) => {
    seenAtCall.push(((r.host.settings.get('memorySeen:relic') as string[] | undefined) ?? []).length);
    return real(docs, opts);
  };
  await syncMemoryRoute(r.ctx({ apply: true }));
  expect(seenAtCall).toEqual([0, 25]);
});
