import { $ } from 'bun';
import { expect, test } from 'bun:test';
import { ROOT } from './_files.ts';
import { REFS, ourCommits, violations } from './_patterns.ts';

/** A cross-link to the public core tracker, as a whole 'Refs Soul-Brews-Studio/arra-oracle-v3#N' line, is kept on purpose. */
const CORE_REF_LINE = /^Refs Soul-Brews-Studio\/arra-oracle-v3#\d+$/gm;

/** Full commit messages (%B) of every commit after the initial one: no private string, and no issue reference except a core cross-link line. */
test('no commit message body carries a private string or a stray issue reference', async () => {
  const hits: string[] = [];
  for (const sha of await ourCommits()) {
    const body = (await $`git log -1 --format=%B ${sha}`.cwd(ROOT).text()).replace(CORE_REF_LINE, '');
    for (const v of violations(body, REFS)) hits.push(`${sha.slice(0, 7)}: ${v}`);
  }
  expect(hits).toEqual([]);
});
