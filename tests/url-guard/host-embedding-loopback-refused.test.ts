import { expect, test } from 'bun:test';
import { checkRelicUrl } from '../../url-guard.ts';

test('a host that only contains a loopback address is refused', () => {
  for (const host of ['evil127.0.0.1', '1.127.0.0.1', '127.0.0.1.evil.invalid', 'x127.0.0.1']) expect(() => checkRelicUrl(`http://${host}`, true)).toThrow(/400/);
});
