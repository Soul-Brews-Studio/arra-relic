import { createHash } from 'node:crypto';
import { $ } from 'bun';
import { ROOT } from './_files.ts';

// The repository is public. These shapes must appear nowhere: not in a file, not in a commit message.
// Internal names are not spelled here: a word is banned by its sha256 (lower case, whole word), so this file does not
// carry what it forbids. A short word's hash can be brute-forced, so this is a tripwire, not secrecy: real non-disclosure is the env list. Extra words can be added per machine with ARRA_RELIC_BANNED=word,word without touching the repo.
const BANNED_SHA256 = new Set([
  'b5f2031eb62e37c6d38287b38f83afeaed2665f0424eb3c29c1a38a596a13d57',
  'e341fcc488934e2578956254b5b7de15bdcc07eca1ae5d9877aeaaae523e6e19',
  'd3ef2a5db87a473fed69bb194ca8d141b8fa6f0b4810a7493b28abe3c02ec567',
  '45282a1b38b32e01140254a63c5786a5ddfdbc0affe7e0cea530cb54d5063de5',
  '3074b755d2c0e501cea646e157dd41e67466e406ca0fd7ac21bd380bd4f151a8',
  'cd3d52f5907a929ecae2c90791c8dd2570bf05aea71d7ea4098a608270b3d279',
]);
export const sha256 = (word: string) => createHash('sha256').update(word).digest('hex');
const extra = new Set((process.env.ARRA_RELIC_BANNED ?? '').split(',').map((w) => w.trim().toLowerCase()).filter(Boolean));

/** Whole words of the text (letters and digits) that are on the banned list, by hash or by the env list. */
export function bannedWords(text: string): string[] {
  const hits = new Set<string>();
  for (const w of text.toLowerCase().match(/[a-z0-9]+/g) ?? []) if (BANNED_SHA256.has(sha256(w)) || extra.has(w)) hits.add(sha256(w).slice(0, 8));
  return [...hits];
}

const dot = String.raw`\.`;
export const PATTERNS: Array<[string, RegExp]> = [
  ['concrete tailnet name', new RegExp(String.raw`[A-Za-z0-9-]+${dot}ts${dot}net`)],
  ['tailnet address', new RegExp(String.raw`\b100${dot}\d{1,3}${dot}\d{1,3}${dot}\d{1,3}\b(?!/\d)`)],
  ['personal email', /(?<![\w.+-])(?!noreply@github\.com(?![\w.-]))[\w.+-]+@(?!(?:users\.noreply\.github\.com|anthropic\.com|example\.(?:com|org))\b)[\w-]+\.[\w.]+/],
  ['home path of a person', /\/(?:Users|home)\/(?!someone\b|\$\{)[A-Za-z][\w.-]*/],
  ['token', /\b(?:ghp_|github_pat_|glpat-|sk-)[A-Za-z0-9_-]{16,}/],
];
/** Only for commit messages: an internal issue reference (`owner/repo#123` or a bare `#123`). */
export const REFS: Array<[string, RegExp]> = [['issue reference', /(?:[\w.-]+\/[\w.-]+)?#\d{2,}\b/]];

/** Names of the checks a text fails (hashes shortened for banned words). */
export function violations(text: string, extraPatterns: Array<[string, RegExp]> = []): string[] {
  return [...PATTERNS, ...extraPatterns].filter(([, re]) => re.test(text)).map(([name]) => name)
    .concat(bannedWords(text).map((h) => `banned word ${h}`));
}

/** Commits after the initial one. */
export async function ourCommits(): Promise<string[]> {
  const root = (await $`git rev-list --max-parents=0 HEAD`.cwd(ROOT).text()).trim().split('\n')[0];
  return (await $`git rev-list ${root}..HEAD`.cwd(ROOT).text()).split('\n').filter(Boolean);
}

/** A cross-link to the public core tracker, as a whole 'Refs Soul-Brews-Studio/arra-oracle-v3#N' line, is kept on purpose. */
export const CORE_REF_LINE = /^Refs Soul-Brews-Studio\/arra-oracle-v3#\d+$/gm;

/** A maintainer's squash merge on GitHub (committed by GitHub itself): its author line and `(#N)` suffix are GitHub's. */
export const isMaintainerMerge = (committerName: string, committerEmail: string): boolean =>
  committerName === 'GitHub' && committerEmail === 'noreply@github.com';

/** Issue numbers in a subject; a maintainer merge may end with the PR number GitHub appends (` (#N)`), nothing else. */
export const subjectIssueNumbers = (subject: string, merge: boolean): string[] =>
  (merge ? subject.replace(/ \(#\d+\)$/, '') : subject).match(/\(#\d+\)/g) ?? [];

/** Every commit after the initial one with its subject and identities, split on a unit separator. */
export async function commitLines(): Promise<Array<{ sha: string; subject: string; author: string; committer: string; merge: boolean }>> {
  const root = (await $`git rev-list --max-parents=0 HEAD`.cwd(ROOT).text()).trim().split('\n')[0];
  const out = await $`git log --format=${'%H%x1f%s%x1f%an %ae%x1f%cn%x1f%ce'} ${root}..HEAD`.cwd(ROOT).text();
  return out.split('\n').filter(Boolean).map((l) => {
    const [sha, subject, author, cn, ce] = l.split('\x1f');
    return { sha, subject, author, committer: `${cn} ${ce}`, merge: isMaintainerMerge(cn, ce) };
  });
}

/** A maintainer merge's first line without the ` (#N)` PR suffix GitHub appends; every other line as it is. */
export const withoutMergeSuffix = (body: string, merge: boolean): string => (merge ? body.replace(/^(.*?) \(#\d+\)$/m, '$1') : body);
