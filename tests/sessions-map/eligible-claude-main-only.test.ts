import { expect, test } from 'bun:test';
import { eligible, isOurs } from '../../sessions-map.ts';
import { OTHER_REPO, OUR_REPO, session } from '../_fixtures.ts';

const cfg = { repoKey: 'soul-brews-studio-arra-oracle-v3' };

test('only a Claude main session of our repo, with events and a start, is eligible', () => {
  expect(eligible(session(1), cfg)).toBe(true);
  expect(eligible(session(1, { source: 'codex' }), cfg)).toBe(false);
  expect(eligible(session(1, { tier: 'sub' }), cfg)).toBe(false);
  expect(eligible(session(1, { events: 0 }), cfg)).toBe(false);
  expect(eligible(session(1, { startedAt: null }), cfg)).toBe(false);
  expect(eligible(session(1, { repo: OTHER_REPO }), cfg)).toBe(false);
  expect(eligible(session(1, { repo: null }), cfg)).toBe(false);
});

test('a worktree of our repo is ours, a sibling worktree of another org is not', () => {
  expect(isOurs({ repo: `${OUR_REPO}-wt-x` }, cfg)).toBe(true);
  expect(isOurs({ repo: OTHER_REPO }, cfg)).toBe(false);
});
