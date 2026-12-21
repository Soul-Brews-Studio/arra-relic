import { expect, test } from 'bun:test';
import { redact } from '../../redact.ts';

// assembled at run time so no secret-shaped literal sits in the repository
const rep = (s: string, n: number) => s.repeat(Math.ceil(n / s.length)).slice(0, n);
const word = (...p: string[]) => p.join('');

test('every bare secret shape is removed on its own, without a "token=" label to help', () => {
  const shapes: Array<[string, string]> = [
    ['private key', word('-----BEGIN RSA PRIVATE', ' KEY-----\n', rep('QUJD', 40), '\n-----END RSA PRIVATE', ' KEY-----')],
    ['unterminated private key', word('-----BEGIN PRIVATE', ' KEY-----\n', rep('QUJD', 40))],
    ['sk token', word('sk', '-', rep('a1B2', 24))],
    ['pk token', word('pk', '-', rep('a1B2', 24))],
    ['fine-grained pat', word('github', '_pat_', rep('a1B2', 24))],
    ['slack token', word('xox', 'b-', rep('1234', 12))],
    ['aws key id', word('AK', 'IA', 'ABCDEFGHIJKLMNOP')],
    ['jwt', word('ey', 'J', rep('abcd', 12), '.', rep('efgh', 12), '.', rep('ijkl', 12))],
  ];
  for (const [name, secret] of shapes) {
    const out = redact(`before ${secret} after`);
    expect([name, out.includes(rep('a1B2', 8)) || out.includes('QUJD') || out.includes(rep('1234', 4)) || out.includes('ABCDEFGH') || out.includes('abcdabcd')]).toEqual([name, false]);
    expect(out).toMatch(/^before .*after$|^before \[/);
  }
});
