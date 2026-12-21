import { expect, test } from 'bun:test';
import { checkRelicUrl } from '../../url-guard.ts';

test('an empty query or fragment is refused as text, even though the parsed URL carries none', () => {
  expect(() => checkRelicUrl('http://127.0.0.1:8795/?', false)).toThrow(/400/);
  expect(() => checkRelicUrl('http://127.0.0.1:8795/#', false)).toThrow(/400/);
});
