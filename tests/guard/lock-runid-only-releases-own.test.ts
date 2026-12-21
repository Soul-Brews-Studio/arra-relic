import { expect, test } from 'bun:test';
import { FakeHost } from '../_fake-host.ts';
import { withLock } from '../../guard.ts';

test('a run clears only a lock that still carries its own runId', async () => {
  const fake = new FakeHost();
  const host = fake.asHost();
  await withLock(host, 'relic', 'adopt', async () => {
    const mine = fake.settings.get('lock:relic') as { runId: string };
    expect(mine.runId).toBeTruthy();
    return {};
  });
  expect(fake.settings.has('lock:relic')).toBe(false);

  await withLock(host, 'relic', 'adopt', async () => {
    fake.settings.set('lock:relic', { action: 'sync_sessions', at: Date.now(), runId: 'someone-else' });
    return {};
  });
  expect((fake.settings.get('lock:relic') as { runId: string }).runId).toBe('someone-else');
  fake.restoreEnv();
});

test('a lock older than 150 s is taken over and says so', async () => {
  const fake = new FakeHost();
  fake.settings.set('lock:relic', { action: 'adopt', at: Date.now() - 151_000, runId: 'old' });
  const out = await withLock(fake.asHost(), 'relic', 'adopt', async () => ({ ok: true }));
  expect(out).toMatchObject({ ok: true, tookStaleLock: true });
  fake.restoreEnv();
});
