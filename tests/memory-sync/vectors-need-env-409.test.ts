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

test('memoryVectors without ARRA_RELIC_VECTORS=1 is a 409 and nothing is fetched', async () => {
  r = rig({ config: { memoryVectors: true } });
  seed([note(1)]);
  expect(await syncMemoryRoute(r.ctx({ apply: true }))).toEqual({ ok: false, status: 409, error: '409: memoryVectors needs ARRA_RELIC_VECTORS=1 on this machine' });
  expect(r.relic.log).toEqual([]);
});

test('with the env opt-in vectors are passed on; without the setting, vectors:false is passed explicitly', async () => {
  r = rig({ config: { memoryVectors: true }, env: { ARRA_RELIC_VECTORS: '1' } });
  seed([note(1)]);
  await syncMemoryRoute(r.ctx({ apply: true }));
  expect(r.host.putDocCalls[0].opts).toEqual({ vectors: true });
  r.stop();
  r = rig();
  seed([note(1)]);
  await syncMemoryRoute(r.ctx({ apply: true }));
  expect(r.host.putDocCalls[0].opts).toEqual({ vectors: false });
});
