import { expect, test } from 'bun:test';
import { wasRefused } from '../../memory-sync.ts';

test('a refused v10 does not flag v1, and a chunked id still matches its own version', () => {
  expect(wasRefused(['plugin_relic_memory-k-v10'], 'memory-k-v1', 'relic')).toBe(false);
  expect(wasRefused(['plugin_relic_memory-k-v10'], 'memory-k-v10', 'relic')).toBe(true);
  expect(wasRefused(['plugin_relic_memory-k-v1__chunk_2'], 'memory-k-v1', 'relic')).toBe(true);
  expect(wasRefused(['plugin_relic_memory-k-v1__chunk_2'], 'memory-k-v12', 'relic')).toBe(false);
});
