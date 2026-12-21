import { expect, test } from 'bun:test';
import { bodyOf, docOf } from '../../memory-map.ts';
import { readConfig } from '../../config.ts';
import { note } from '../_fixtures.ts';
import { FakeHost } from '../_fake-host.ts';

const n = note(1, { title: 'My title', description: 'My description' });

test('relic5\'s own "<title>: <description>" prefix and the original YAML block are dropped, in either order', () => {
  const yaml = '---\nname: x\ntype: feedback\n---\n';
  expect(bodyOf(n, `${yaml}Real body`)).toBe('Real body');
  expect(bodyOf(n, `My title: My description\n\n${yaml}Real body`)).toBe('Real body');
  expect(bodyOf(n, `${yaml}My title: My description\n\nReal body`)).toBe('Real body');
  expect(bodyOf(n, 'No front matter\n\nat all')).toBe('No front matter\n\nat all');
  expect(bodyOf(n, 'a --- b\n---\nstill body')).toBe('a --- b\n---\nstill body');
});

test('one document carries exactly one front matter block, ours', () => {
  const host = new FakeHost();
  const cfg = readConfig({ host: host.asHost(), config: {} } as never);
  const { doc } = docOf(n, bodyOf(n, '---\nname: old\n---\nBody'), 'memory-k-v1', undefined, cfg);
  expect(doc.content.split('\n---\n').length).toBe(2);
  expect(doc.content.startsWith('---\nname: My title\ndescription: My description\ntype: memory-feedback\n')).toBe(true);
  host.restoreEnv();
});

test('the whole document is capped at 200 000 characters and says it was cut', () => {
  const host = new FakeHost();
  const cfg = readConfig({ host: host.asHost(), config: {} } as never);
  const { doc, truncated } = docOf(n, 'x'.repeat(300_000), 'memory-k-v1', undefined, cfg);
  expect(truncated).toBe(true);
  expect(doc.content.length).toBeLessThanOrEqual(200_000);
  host.restoreEnv();
});
