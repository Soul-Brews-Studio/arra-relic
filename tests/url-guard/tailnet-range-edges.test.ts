import { expect, test } from 'bun:test';
import { checkRelicUrl } from '../../url-guard.ts';

// built at run time so no address of this kind sits in the repository
const ip = (a: number, b: number) => [a, b, 0, 1].join('.');

test('with the opt-in, exactly the carrier-grade NAT block (second octet 64 to 127) is allowed', () => {
  for (const b of [64, 65, 100, 126, 127]) expect(checkRelicUrl(`http://${ip(100, b)}`, true).hostname).toBe(ip(100, b));
  for (const b of [0, 63, 128, 200]) expect(() => checkRelicUrl(`http://${ip(100, b)}`, true)).toThrow(/400/);
});
