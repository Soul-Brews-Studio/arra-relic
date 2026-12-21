import { expect, test } from 'bun:test';
import { isMaintainerMerge, subjectIssueNumbers } from './_patterns.ts';

test('only a GitHub-committed merge is a maintainer merge, and it may only end with its PR number', () => {
  expect(isMaintainerMerge('GitHub', 'noreply@github.com')).toBe(true);
  expect(isMaintainerMerge('GitHub', 'someone@example.com')).toBe(false);
  expect(isMaintainerMerge('Claude', 'noreply@github.com')).toBe(false);
  expect(subjectIssueNumbers('feat: x (#1)', true)).toEqual([]);
  expect(subjectIssueNumbers('feat: x (#1)', false)).toEqual(['(#1)']);
  expect(subjectIssueNumbers('fix: y (#3374) (#2)', true)).toEqual(['(#3374)']);
  expect(subjectIssueNumbers('fix: (#3374) y', true)).toEqual(['(#3374)']);
});
