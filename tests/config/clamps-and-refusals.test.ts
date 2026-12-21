import { afterEach, expect, test } from 'bun:test';
import { readConfig } from '../../config.ts';
import { FakeHost } from '../_fake-host.ts';

let fake: FakeHost;
afterEach(() => fake.restoreEnv());
const cfgOf = (config: Record<string, unknown>) => { fake = new FakeHost({ config }); return readConfig({ host: fake.asHost(), config: {} } as never); };
const refuses = (config: Record<string, unknown>) => expect(() => cfgOf(config)).toThrow(/^400: /);

test('numbers are clamped, not refused', () => {
  expect(cfgOf({ syncLimit: 9999, adoptLimit: 0, memoryLimit: 1000, requestTimeoutMs: 5 })).toMatchObject({ syncLimit: 200, adoptLimit: 1, memoryLimit: 200, requestTimeoutMs: 1000 });
});

test('a future adoptBefore is clamped to just before now; garbage is refused', () => {
  const at = cfgOf({ adoptBefore: '2999-01-01T00:00:00Z' }).adoptBefore!;
  expect(at).toBeLessThanOrEqual(Date.now() - 900);
  expect(cfgOf({ adoptBefore: '2026-06-10T00:00:00Z' }).adoptBefore).toBe(Date.parse('2026-06-10T00:00:00Z'));
  refuses({ adoptBefore: 'last tuesday' });
});

test('types, lists and the space are checked', () => {
  refuses({ space: 'default' });
  refuses({ space: '*' });
  refuses({ space: 'Has Spaces' });
  refuses({ memoryTypes: '' });
  refuses({ memoryTypes: 'Feedback,project' });
  expect(cfgOf({ memory: false, memoryTypes: '' }).memory).toBe(false);
  refuses({ sessionHome: '../../etc' + ' x' });
  expect(cfgOf({ sessionHome: 'home/a.b' }).sessionHome).toBe('home/a.b');
  refuses({ keepFoundFiles: 'yes' });
  refuses({ syncLimit: '5' });
  refuses({ titleFallback: '   ' });
  refuses({ relicUrl: 'http://example.org' });
});

test('the address comes back as an origin without a trailing slash', () => {
  expect(cfgOf({ relicUrl: 'http://127.0.0.1:9000/' }).relicUrl).toBe('http://127.0.0.1:9000');
});
