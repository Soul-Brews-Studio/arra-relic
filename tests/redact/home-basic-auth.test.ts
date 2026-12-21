import { expect, test } from 'bun:test';
import { redact } from '../../redact.ts';

test('a bare home path at the end of a title and a Basic credential are removed', () => {
  expect(redact('opened /Users/someone')).toBe('opened ~/');
  expect(redact('cd /home/someone and go')).toBe('cd ~/ and go');
  const cred = ['dXNlcjpw', 'YXNzd29yZA=='].join('');
  expect(redact(`Authorization Basic ${cred}`)).not.toContain(cred);
});
