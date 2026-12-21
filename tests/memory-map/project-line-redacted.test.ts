import { afterEach, expect, test } from 'bun:test';
import { rig, type Rig } from '../_ctx.ts';
import { syncMemoryRoute } from '../../index.ts';
import { note } from '../_fixtures.ts';

let r: Rig;
afterEach(() => r.stop());

test('a secret-shaped project name is redacted in the front matter, as are title, description and body', async () => {
  const secret = `ghp_${'a'.repeat(30)}`;
  const project = `proj-${secret}`;
  r = rig({ config: { memoryProjects: project } });
  r.relic.notes = [note(1, { project, title: `T ${secret}`, description: `D ${secret}` })];
  r.relic.shows = { 'note-0001': { path: '/m/a.md', text: `Body with ${secret} and /home/someone/file` } };
  const out = await syncMemoryRoute(r.ctx({ apply: true }));
  expect(out).toMatchObject({ ok: true, created: 1 });
  const text = JSON.stringify([...r.host.docs.values()]);
  expect(text).not.toContain(secret);
  expect(text).not.toContain('/home/someone');
  expect(text).toContain('project: proj-[token]');
});
