import { afterEach, expect, test } from 'bun:test';
import { readConfig } from '../../config.ts';
import { FakeHost } from '../_fake-host.ts';

let fake: FakeHost;
afterEach(() => fake.restoreEnv());
const cfgOf = (config: Record<string, unknown>) => { fake = new FakeHost({ config }); return readConfig({ host: fake.asHost(), config: {} } as never); };

test('adoptRelated is off unless set, and must be a real boolean', () => {
  expect(cfgOf({}).adoptRelated).toBe(false);
  expect(cfgOf({ adoptRelated: true }).adoptRelated).toBe(true);
  expect(() => cfgOf({ adoptRelated: 'true' })).toThrow(/^400: /);
});
