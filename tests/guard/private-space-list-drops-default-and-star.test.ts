import { expect, test } from 'bun:test';
import { allowTailnet, allowVectors, envOptIn, privateSpaceIds } from '../../env.ts';

test('the private-space list drops default and *, and trims', () => {
  expect([...privateSpaceIds({ ORACLE_PRIVATE_SPACES: ' default, *,relic ,, other' })].sort()).toEqual(['other', 'relic']);
  expect(privateSpaceIds({}).size).toBe(0);
});

test('the opt-ins are exact: only 1 turns the tailnet and vectors switches on, and the space is trimmed', () => {
  for (const v of [undefined, '', '0', 'true', 'yes']) {
    expect([allowTailnet({ ARRA_RELIC_ALLOW_TAILNET: v }), allowVectors({ ARRA_RELIC_VECTORS: v })]).toEqual([false, false]);
  }
  expect([allowTailnet({ ARRA_RELIC_ALLOW_TAILNET: '1' }), allowVectors({ ARRA_RELIC_VECTORS: '1' })]).toEqual([true, true]);
  expect([envOptIn({}), envOptIn({ ARRA_RELIC_SPACE: ' relic ' })]).toEqual(['', 'relic']);
});
