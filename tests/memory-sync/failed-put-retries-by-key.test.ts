import { afterEach, expect, test } from 'bun:test';
import { rig, type Rig } from '../_ctx.ts';
import { syncMemoryRoute } from '../../index.ts';
import { note } from '../_fixtures.ts';

let r: Rig;
afterEach(() => r.stop());

test('a failed batch is retried key by key; a key that still fails leaves its state untouched and is reported by key', async () => {
  r = rig();
  r.relic.notes = [note(1), note(2)];
  for (const n of r.relic.notes) r.relic.shows[n.uid] = { path: `/m/${n.uid}.md`, text: 'body' };
  r.host.failDocPut = 2; // the batch, then the first key's retry
  const out = (await syncMemoryRoute(r.ctx({ apply: true }))) as unknown as { created: number; errors: string[]; remaining: number };
  expect(out).toMatchObject({ ok: true, created: 1, remaining: 1 });
  expect(out.errors).toHaveLength(1);
  expect(out.errors[0]).toMatch(/^[0-9a-f]{16}: /);
  expect(r.host.docs.size).toBe(1);
  expect((r.host.settings.get('memorySeen:relic') as string[])).toEqual(['note-0002']);
  const again = await syncMemoryRoute(r.ctx({ apply: true }));
  expect(again).toMatchObject({ ok: true, created: 1, errors: [], remaining: 0 });
  expect(r.host.docs.size).toBe(2);
});

test('memory:false answers off and fetches nothing', async () => {
  r = rig({ config: { memory: false } });
  expect(await syncMemoryRoute(r.ctx({}))).toMatchObject({ ok: true, off: true });
  expect(r.relic.log).toEqual([]);
});
