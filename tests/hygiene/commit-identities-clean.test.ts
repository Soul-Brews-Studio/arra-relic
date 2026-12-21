import { $ } from 'bun';
import { expect, test } from 'bun:test';
import { ROOT } from './_files.ts';
import { ourCommits, violations } from './_patterns.ts';

test('commit author and committer identities carry no personal email or machine name', async () => {
  const root = (await $`git rev-list --max-parents=0 HEAD`.cwd(ROOT).text()).trim().split('\n')[0];
  const log = await $`git log --format=${'%an %ae %cn %ce'} ${root}..HEAD`.cwd(ROOT).text();
  expect([...violations(log), ...(/\.local\b/.test(log) ? ['local hostname'] : [])]).toEqual([]);
  expect((await ourCommits()).length).toBeGreaterThan(0);
});
