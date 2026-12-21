import { afterEach, expect, test } from 'bun:test';
import { rig, type Rig } from '../_ctx.ts';
import { syncMemoryRoute } from '../../index.ts';
import { CANARY, note } from '../_fixtures.ts';

let r: Rig;
afterEach(() => r.stop());

test('the document names its source by uid only: no machine, host, home or path', async () => {
  r = rig();
  r.relic.notes = [note(1)];
  r.relic.shows = { 'note-0001': { path: '/Users/someone/proj/memory/feedback-a.md', text: 'The body text' } };
  await syncMemoryRoute(r.ctx({ apply: true }));
  const [{ doc }] = [...r.host.docs.values()];
  expect(doc.content).toContain('source: relic5:note-0001');
  expect(doc.content).toContain('type: memory-feedback');
  expect(doc.content).toEndWith('The body text');
  for (const bad of [CANARY.machine, CANARY.home, CANARY.link, '/Users/', 'feedback-a.md', 'someone']) expect(JSON.stringify(doc)).not.toContain(bad);
  expect(doc).toMatchObject({ type: 'memory', concepts: ['memory', 'memory-feedback'], project: 'github.com/soul-brews-studio/arra-oracle-v3' });
});
