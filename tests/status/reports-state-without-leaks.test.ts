import { afterEach, expect, test } from 'bun:test';
import { rig, type Rig } from '../_ctx.ts';
import { relic, status, syncSessionsRoute } from '../../index.ts';
import { session } from '../_fixtures.ts';

let r: Rig;
afterEach(() => r.stop());

test('status reports counts and words, takes no lock, and names neither the space nor the hub', async () => {
  r = rig({ space: 'quiet-space', config: { space: 'quiet-space' } });
  r.host.markAdopted({ moved: 4, missing: ['a'], refused: [{ sessionId: 'b', reason: 'linked' }], leftInDefault: ['b'] });
  r.relic.sessions = [session(1)];
  await syncSessionsRoute(r.ctx({ apply: true }));
  const out = await status(r.ctx());
  expect(out).toMatchObject({
    ok: true, spaceOk: true, relic: { reachable: true, stale: false }, traces: { mine: 1 },
    sessions: { stuck: 0 }, adopt: { done: true, moved: 4, missing: 1, refused: 1, leftInDefault: 1, suspiciousMissing: 0 },
    memory: { on: true, vectors: false, vectorsAllowed: false, keys: 0, seen: 0 },
  });
  const text = JSON.stringify(out);
  expect(text).not.toContain('quiet-space');
  expect(text).not.toContain(r.relic.url);
  expect(r.host.settings.has('lock:quiet-space')).toBe(false);
  expect(r.host.calls.filter((c) => c === 'settings.set').length).toBeGreaterThan(0);
});

test('through the MCP tool: action=status works with no other input; a dead hub is reachable:false', async () => {
  r = rig();
  r.relic.stop();
  const out = await relic(r.ctx({ action: 'status' }, { source: 'mcp' }));
  expect(out).toMatchObject({ ok: true, spaceOk: true, relic: { reachable: false, stale: true } });
});
