import { expect, test } from 'bun:test';
import { bannedWords, sha256 } from './_patterns.ts';

test('the banned-word check matches whole words by hash and the hygiene files do not spell them', () => {
  const word = ['m', '5'].join('');
  expect(bannedWords(`copied from ${word} yesterday`)).toEqual([sha256(word).slice(0, 8)]);
  expect(bannedWords(`${word}x and x${word} are other words`)).toEqual([]);
  expect(bannedWords('nothing to see')).toEqual([]);
});
