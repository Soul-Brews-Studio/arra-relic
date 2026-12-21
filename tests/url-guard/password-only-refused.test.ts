import { expect, test } from 'bun:test';
import { checkRelicUrl } from '../../url-guard.ts';

test('a password without a user name is refused', () => {
  expect(() => checkRelicUrl(`http://:secret${'@'}127.0.0.1:8795`, false)).toThrow(/400/);
});
