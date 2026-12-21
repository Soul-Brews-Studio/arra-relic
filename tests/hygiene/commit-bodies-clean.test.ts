import { $ } from 'bun';
import { expect, test } from 'bun:test';
import { ROOT, read } from './_files.ts';
import { REFS, ourCommits, violations } from './_patterns.ts';

/** Full commit messages (%B) of every commit after the initial one, (those listed in known-refs.txt skip only the issue-reference check). */
test('no commit message body carries a private string or an issue reference', async () => {
  const known = (await read('tests/hygiene/known-refs.txt')).split('\n').map((l) => l.trim()).filter((l) => l && !l.startsWith('#'));
  const hits: string[] = [];
  for (const sha of await ourCommits()) {
    const allowed = known.some((k) => sha.startsWith(k));
    const body = await $`git log -1 --format=%B ${sha}`.cwd(ROOT).text();
    for (const v of violations(body, allowed ? [] : REFS)) hits.push(`${sha.slice(0, 7)}: ${v}`);
  }
  expect(hits).toEqual([]);
});
