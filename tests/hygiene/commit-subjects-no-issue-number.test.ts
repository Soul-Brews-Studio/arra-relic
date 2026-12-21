import { $ } from 'bun';
import { expect, test } from 'bun:test';
import { ROOT } from './_files.ts';

test('no commit subject carries an internal issue number', async () => {
  const root = (await $`git rev-list --max-parents=0 HEAD`.cwd(ROOT).text()).trim().split('\n')[0];
  expect(await $`git log --format=%s ${root}..HEAD`.cwd(ROOT).text()).not.toMatch(/\(#\d+\)/);
});
