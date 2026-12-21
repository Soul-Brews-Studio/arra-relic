import { expect, test } from 'bun:test';
import { CORE_REF_LINE, REFS, violations } from './_patterns.ts';

test('only a whole core cross-link line is allowed: any other repo, or an inline ref, is still a violation', () => {
  const scan = (body: string) => violations(body.replace(CORE_REF_LINE, ''), REFS);
  expect(scan('fix: x\n\nRefs Soul-Brews-Studio/arra-oracle-v3#3374\n')).toEqual([]);
  expect(scan('fix: x\n\nRefs some-org/private-repo#1234\n')).not.toEqual([]);
  expect(scan('fix: x, see Soul-Brews-Studio/arra-oracle-v3#3374 for why\n')).not.toEqual([]);
  expect(scan('fix: x\n\nsee also Refs Soul-Brews-Studio/arra-oracle-v3#3374 here\n')).not.toEqual([]);
});
