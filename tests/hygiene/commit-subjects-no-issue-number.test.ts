import { expect, test } from 'bun:test';
import { commitLines, subjectIssueNumbers } from './_patterns.ts';

test('no commit subject carries an internal issue number (a maintainer merge may end with its PR number)', async () => {
  const hits = (await commitLines()).flatMap((c) => subjectIssueNumbers(c.subject, c.merge).map((n) => `${c.sha.slice(0, 7)}: ${n}`));
  expect(hits).toEqual([]);
});
