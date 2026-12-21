import { expect, test } from 'bun:test';
import { read, repoFiles } from './_files.ts';

test('every file is at most 250 lines', async () => {
  const long: string[] = [];
  for (const file of await repoFiles()) {
    const lines = (await read(file)).split('\n').length - 1;
    if (lines > 250) long.push(`${file}: ${lines}`);
  }
  expect(long).toEqual([]);
});
