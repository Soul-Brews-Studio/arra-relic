import { expect, test } from 'bun:test';
import { commitLines, violations } from './_patterns.ts';

/** A maintainer merge is authored by whoever merged on GitHub, so only its committer (GitHub) is checked. */
test('commit author and committer identities carry no personal email or machine name', async () => {
  const commits = await commitLines();
  const log = commits.map((c) => (c.merge ? c.committer : `${c.author} ${c.committer}`)).join('\n');
  expect([...violations(log), ...(/\.local\b/.test(log) ? ['local hostname'] : [])]).toEqual([]);
  expect(commits.length).toBeGreaterThan(0);
});
