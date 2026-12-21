import { expect, test } from 'bun:test';
import { checkRelicUrl } from '../../url-guard.ts';

// built at run time so no address of this kind sits in the repository
const ip = (a: number, b: number) => [a, b, 0, 1].join('.');

test('with the opt-in, another first octet in the same second-octet range is still refused', () => {
  for (const a of [99, 101, 10, 172]) expect(() => checkRelicUrl(`http://${ip(a, 64)}`, true)).toThrow(/400/);
});
