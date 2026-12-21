import { expect, test } from 'bun:test';
import { violations } from './_patterns.ts';

test("GitHub's own noreply@github.com is allowed; any other address at github.com, or a longer name ending in it, is not", () => {
  const at = '@';
  expect(violations(`GitHub noreply${at}github.com`)).toEqual([]);
  expect(violations(`someone${at}github.com`)).not.toEqual([]);
  expect(violations(`xnoreply${at}github.com`)).not.toEqual([]);
  expect(violations(`noreply${at}github.company.io`)).not.toEqual([]);
  expect(violations(`noreply${at}github.com.evil.io`)).not.toEqual([]);
});
