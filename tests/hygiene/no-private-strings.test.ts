import { expect, test } from 'bun:test';
import { read, repoFiles } from './_files.ts';
import { violations } from './_patterns.ts';

test('no file carries a private string', async () => {
  const hits: string[] = [];
  for (const file of await repoFiles()) for (const v of violations(await read(file))) hits.push(`${file}: ${v}`);
  expect(hits).toEqual([]);
});
