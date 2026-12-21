import { expect, test } from 'bun:test';
import { oneLine, redact, redactPath } from '../../redact.ts';

// secret-shaped values are assembled at run time so none sits in the repository as a literal
const tok = (prefix: string, n: number) => prefix + 'a1B2'.repeat(Math.ceil(n / 4)).slice(0, n);
const tailnetIp = ['100', '101', '2', '3'].join('.');

test('tokens, userinfo, webhooks, tailnet addresses and home paths are removed', () => {
  const cases: Array<[string, string]> = [
    [`key ${tok('ghp_', 30)}`, '[token]'],
    [`key ${tok('glpat-', 24)}`, '[token]'],
    [`key ${tok('npm_', 36)}`, '[token]'],
    [`header Bearer ${tok('', 30)}`, 'Bearer [token]'],
    [`postgres://user:hunter2${'@'}db.invalid/x`, '[userinfo]@'],
    [`hooks.slack${'.com'}/services/T0/B0/xyz`, '[webhook]'],
    [`at ${tailnetIp} now`, '[addr]'],
    [`at box${'.ts'}.net now`, '[host]'],
    ['password = hunter2', 'password = [redacted]'],
    ['see /Users/someone/work/file.ts', '~/work/file.ts'],
    ['see /home/someone/work/file.ts', '~/work/file.ts'],
    [`mail me at someone${'@'}example.invalid`, '[email]'],
  ];
  for (const [input, expected] of cases) expect([input, redact(input)]).toEqual([input, expect.stringContaining(expected)]);
  expect(redact(`x ${tok('ghp_', 30)}`)).not.toContain('a1B2');
});

test('ordinary text and a 100.0 version number are left alone', () => {
  expect(redact('Fix the bug in step 100.0.1 of v1.2')).toBe('Fix the bug in step 100.0.1 of v1.2');
});

test('redaction of a 300 000 character body stays fast', () => {
  const start = performance.now();
  redact('x'.repeat(300_000) + ' ' + 'ab.'.repeat(100_000));
  expect(performance.now() - start).toBeLessThan(1500);
});

test('oneLine folds whitespace and cuts with an ellipsis; paths lose control characters', () => {
  expect(oneLine('a \n\t b', 10)).toBe('a b');
  expect(oneLine('abcdefghij', 5)).toBe('abcd…');
  expect(redactPath('a/b\u0000c')).toBe('a/bc');
});
