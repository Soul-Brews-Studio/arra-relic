import { $ } from 'bun';

export const ROOT = new URL('../../', import.meta.url).pathname;

/** Tracked files plus untracked-but-not-ignored ones, so the checks hold before a file is committed. */
export async function repoFiles(): Promise<string[]> {
  const out = await $`git ls-files --cached --others --exclude-standard`.cwd(ROOT).text();
  return out.split('\n').filter((f) => f && !f.endsWith('bun.lock'));
}

export const read = (file: string) => Bun.file(ROOT + file).text();
