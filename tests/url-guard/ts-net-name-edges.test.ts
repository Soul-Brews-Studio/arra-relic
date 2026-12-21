import { expect, test } from 'bun:test';
import { checkRelicUrl } from '../../url-guard.ts';

const sfx = ['.ts', '.net'].join('');

test('with the opt-in, only a real name under the tailnet suffix is allowed', () => {
  expect(checkRelicUrl(`http://box${sfx}`, true).hostname).toBe(`box${sfx}`);
  for (const host of [`evil${sfx.slice(1)}`, `box${sfx}.evil.invalid`, sfx]) {
    expect(() => checkRelicUrl(`http://${host}`, true)).toThrow(/400/);
  }
});
