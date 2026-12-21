import { expect, test } from 'bun:test';
import { REFS, isMaintainerMerge, subjectIssueNumbers, violations, withoutMergeSuffix } from './_patterns.ts';

test('only a GitHub-committed merge is a maintainer merge, and it may only end with its PR number', () => {
  expect(isMaintainerMerge('GitHub', 'noreply@github.com')).toBe(true);
  expect(isMaintainerMerge('GitHub', 'someone@example.com')).toBe(false);
  expect(isMaintainerMerge('Claude', 'noreply@github.com')).toBe(false);
  expect(subjectIssueNumbers('feat: x (#1)', true)).toEqual([]);
  expect(subjectIssueNumbers('feat: x (#1)', false)).toEqual(['(#1)']);
  expect(subjectIssueNumbers('fix: y (#3374) (#2)', true)).toEqual(['(#3374)']);
  expect(subjectIssueNumbers('fix: (#3374) y', true)).toEqual(['(#3374)']);
});

test('the body check drops only a merge subject trailing PR number: an internal ref elsewhere is still caught', () => {
  const scan = (body: string, merge: boolean) => violations(withoutMergeSuffix(body, merge), REFS);
  expect(scan('feat: x (#10)\n\nbody\n', true)).toEqual([]);
  expect(scan('feat: x (#10)\n\nbody\n', false)).not.toEqual([]);
  expect(scan('fix: y (#3374) (#12)\n', true)).not.toEqual([]);
  expect(scan('feat: x (#10)\n\nsee #3374\n', true)).not.toEqual([]);
});
