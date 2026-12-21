import { expect, test } from 'bun:test';
import { read } from './_files.ts';
import { REFS, violations } from './_patterns.ts';

test('sdk.d.ts carries no issue reference', async () => {
  expect(violations(await read('sdk.d.ts'), REFS)).toEqual([]);
});
