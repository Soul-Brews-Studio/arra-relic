import { $ } from 'bun';
import { expect, test } from 'bun:test';
import { ROOT, read, repoFiles } from './_files.ts';

// The repository is public. These shapes must appear nowhere: not in a file, not in a commit message.
const dot = String.raw`\.`;
const PATTERNS: Array<[string, RegExp]> = [
  ['machine name', /\b(?:m5|m6|gb300)\b/i],
  ['organisation-internal name', /\b(?:laris|dustboy|floodboy)\b/i],
  ['concrete tailnet name', new RegExp(String.raw`[A-Za-z0-9-]+${dot}ts${dot}net`)],
  ['tailnet address', new RegExp(String.raw`\b100${dot}\d{1,3}${dot}\d{1,3}${dot}\d{1,3}\b(?!/\d)`)],
  ['personal email', /[\w.+-]+@(?!(?:users\.noreply\.github\.com|anthropic\.com|example\.(?:com|org))\b)[\w-]+\.[\w.]+/],
  ['home path of a person', /\/(?:Users|home)\/(?!someone\b|\$\{)[A-Za-z][\w.-]*/],
  ['token', /\b(?:ghp_|github_pat_|glpat-|sk-)[A-Za-z0-9_-]{16,}/],
];

const SELF = 'tests/hygiene/no-private-strings.test.ts';

test('no file carries a private string', async () => {
  const hits: string[] = [];
  for (const file of await repoFiles()) {
    if (file === SELF) continue;
    const text = await read(file);
    for (const [name, re] of PATTERNS) if (re.test(text)) hits.push(`${file}: ${name}`);
  }
  expect(hits).toEqual([]);
});

test('no commit message carries one either', async () => {
  const log = await $`git log --format=%B`.cwd(ROOT).text();
  const hits = PATTERNS.filter(([, re]) => re.test(log)).map(([name]) => name);
  expect(hits).toEqual([]);
});
