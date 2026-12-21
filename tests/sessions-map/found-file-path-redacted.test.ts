import { expect, test } from 'bun:test';
import { editedFiles } from '../../sessions-map.ts';

test('a secret-shaped or email-shaped edited path is redacted before it is stored', () => {
  const cfg = { repoKey: 'soul-brews-studio-arra-oracle-v3', repoMark: 'arra-oracle-v3' };
  const email = `someone${'@'}example.invalid`;
  const token = 'ghp_' + 'a1B2'.repeat(8);
  const root = '/opt/Code/github.com/Soul-Brews-Studio/arra-oracle-v3/';
  const { files } = editedFiles({ [`${root}notes/${email}.md`]: 1, [`${root}keys/${token}.txt`]: 2 }, cfg);
  const stored = JSON.stringify(files);
  expect(files).toHaveLength(2);
  expect(stored).not.toContain(email);
  expect(stored).not.toContain('a1B2');
  expect(stored).toContain('[email]');
  expect(stored).toContain('[token]');
});
