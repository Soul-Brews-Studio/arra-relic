import { expect, test } from 'bun:test';
import { read, repoFiles } from './_files.ts';

test('nothing imports core: type imports come from ./sdk.d.ts and everything else is relative', async () => {
  const bad: string[] = [];
  for (const file of (await repoFiles()).filter((f) => f.endsWith('.ts') && !f.startsWith('tests/'))) {
    for (const m of (await read(file)).matchAll(/(?:from|import)\s*\(?\s*['"]([^'"]+)['"]/g)) {
      const spec = m[1];
      if (!spec.startsWith('./') && !spec.startsWith('node:') && spec !== 'bun') bad.push(`${file}: ${spec}`);
    }
  }
  expect(bad).toEqual([]);
});
