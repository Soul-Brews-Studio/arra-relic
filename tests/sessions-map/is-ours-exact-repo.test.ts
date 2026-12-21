import { expect, test } from 'bun:test';
import { isOurs, isRelated } from '../../sessions-map.ts';

const cfg = { repoKey: 'soul-brews-studio-arra-oracle-v3' };
const at = (repo: string | null) => ({ repo });

test('ours: the checkout on any machine, its worktrees and agent checkouts, any case', () => {
  for (const repo of [
    '-home-nat-Code-github-com-Soul-Brews-Studio-arra-oracle-v3',
    '-opt-Code-github-com-soul-brews-studio-arra-oracle-v3',
    '-opt-Code-github-com-Soul-Brews-Studio-arra-oracle-v3-wt-sb-logcard-arra-9dec',
    '-home-nat-Code-github-com-Soul-Brews-Studio-arra-oracle-v3-agents-1-coder-2',
    '-opt-Code-github-com-Soul-Brews-Studio-arra-oracle-v3--claude-worktrees-fix-x',
  ]) expect([repo, isOurs(at(repo), cfg)]).toEqual([repo, true]);
});

test('not ours: a sibling repo that starts with our name, its agents, another owner, a name inside a worktree, nothing', () => {
  for (const repo of [
    '-home-nat-Code-github-com-Soul-Brews-Studio-arra-oracle-v3-oracle',
    '-opt-Code-github-com-soul-brews-studio-arra-oracle-v3-oracle-agents-1-searcher',
    '-opt-Code-github-com-Soul-Brews-Studio-arra-oracle-v3-haos',
    '-home-nat-Code-github-com-other-org-neo-oracle-wt-4-arra-oracle-v3',
    '-opt-Code-github-com-Soul-Brews-Studio-arra-oracle-v3-wt',
    '-opt-Code-github-com-xsoul-brews-studio-arra-oracle-v3',
    '',
  ]) expect([repo, isOurs(at(repo), cfg)]).toEqual([repo, false]);
  expect(isOurs(at(null), cfg)).toBe(false);
});

test('related (adopt only) still counts the sibling repos, and never another owner', () => {
  expect(isRelated(at('-home-nat-Code-github-com-Soul-Brews-Studio-arra-oracle-v3-oracle'), cfg)).toBe(true);
  expect(isRelated(at('-opt-Code-github-com-Soul-Brews-Studio-arra-oracle-v3-haos'), cfg)).toBe(true);
  expect(isRelated(at('-home-nat-Code-github-com-other-org-neo-oracle-wt-4-arra-oracle-v3'), cfg)).toBe(false);
});
