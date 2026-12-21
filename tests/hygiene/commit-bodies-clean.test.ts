import { $ } from 'bun';
import { expect, test } from 'bun:test';
import { ROOT } from './_files.ts';
import { CORE_REF_LINE, REFS, commitLines, violations, withoutMergeSuffix } from './_patterns.ts';


/** Full commit messages (%B) of every commit after the initial one: no private string, and no issue reference except a core cross-link line. */
test('no commit message body carries a private string or a stray issue reference', async () => {
  const hits: string[] = [];
  for (const { sha, merge } of await commitLines()) {
    const body = withoutMergeSuffix(await $`git log -1 --format=%B ${sha}`.cwd(ROOT).text(), merge).replace(CORE_REF_LINE, '');
    for (const v of violations(body, REFS)) hits.push(`${sha.slice(0, 7)}: ${v}`);
  }
  expect(hits).toEqual([]);
});
