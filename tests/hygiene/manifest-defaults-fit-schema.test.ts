import { expect, test } from 'bun:test';
import manifest from '../../plugin.json';
import { readConfig } from '../../config.ts';
import { FakeHost } from '../_fake-host.ts';

type Prop = { type: string; description: string };
const schema = manifest.configSchema as { properties: Record<string, Prop>; additionalProperties: boolean };

test('19 keys, each with a type and a description, and the defaults satisfy their own schema', () => {
  const config = manifest.config as Record<string, unknown>;
  expect(Object.keys(config).sort()).toEqual(Object.keys(schema.properties).sort());
  expect(Object.keys(config)).toHaveLength(19);
  expect(schema.additionalProperties).toBe(false);
  const typeOf = (v: unknown) => (typeof v === 'number' ? 'integer' : typeof v);
  for (const [key, value] of Object.entries(config)) {
    expect([key, typeOf(value)]).toEqual([key, schema.properties[key].type]);
    expect(schema.properties[key].description.length).toBeGreaterThan(10);
  }
});

test('the defaults are the agreed ones and read back clean', () => {
  const host = new FakeHost();
  const cfg = readConfig({ host: host.asHost(), config: {} } as never);
  expect(cfg).toMatchObject({
    space: 'relic', titleFallback: 'session {id8} · {date}', keepFoundFiles: true, memoryVectors: false, memory: true,
    memoryProjects: ['Soul-Brews-Studio-arra-oracle-v3'], memoryTypes: ['feedback', 'project', 'reference'], memoryExclude: [], adoptBefore: null, sessionHome: '',
  });
  host.restoreEnv();
});
