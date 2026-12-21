import { expect, test } from 'bun:test';
import { checkRelicUrl } from '../../url-guard.ts';

test('0.0.0.0, mapped and unspecified IPv6, a trailing-dot localhost and any other host are refused', () => {
  for (const url of ['http://0.0.0.0:8795', 'http://[::ffff:127.0.0.1]:8795', 'http://[::]:8795', 'http://localhost.:8795',
    'http://example.org', 'http://10.0.0.1', 'http://192.168.1.1', 'http://[::2]']) {
    expect(() => checkRelicUrl(url, true)).toThrow(/400/);
  }
});
