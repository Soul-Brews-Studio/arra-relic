import { afterEach, expect, test } from 'bun:test';
import type { Settings } from '../../config.ts';
import { relic5 } from '../../relic5.ts';
import { rig, type Rig } from '../_ctx.ts';
import { BASE, session } from '../_fixtures.ts';

let r: Rig;
afterEach(() => r.stop());

test('window narrowing starts no new request once the clock says stop', async () => {
  r = rig();
  r.relic.sessions = Array.from({ length: 600 }, (_, i) => session(i, { startedAt: new Date(BASE).toISOString(), endedAt: new Date(BASE + 1000).toISOString() }));
  const cfg = { relicUrl: r.relic.url, repoMark: 'arra-oracle-v3', requestTimeoutMs: 5000, sessionHome: '' } as unknown as Settings;
  const clock = { elapsed: () => 80_000, canStart: () => false, canStartMemory: () => false, timeoutFor: () => 5000 };
  await expect(relic5(cfg, clock, new AbortController().signal).sessions('2026-05-01T00:00:00Z' as unknown as number)).rejects.toThrow();
  expect(r.relic.log.filter((l) => l.startsWith('/api/sessions'))).toHaveLength(1);
});

test('a request with no time left is not started', async () => {
  r = rig();
  const cfg = { relicUrl: r.relic.url, repoMark: 'x', requestTimeoutMs: 5000, sessionHome: '' } as unknown as Settings;
  const clock = { elapsed: () => 96_000, canStart: () => false, canStartMemory: () => false, timeoutFor: () => -1000 };
  await expect(relic5(cfg, clock, new AbortController().signal).status()).rejects.toThrow(/relic5 \/api\/status failed/);
  expect(r.relic.log).toEqual([]);
});
