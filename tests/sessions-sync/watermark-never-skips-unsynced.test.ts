import { afterEach, expect, test } from 'bun:test';
import { rig, type Rig } from '../_ctx.ts';
import { syncSessionsRoute } from '../../index.ts';
import { session } from '../_fixtures.ts';

let r: Rig;
afterEach(() => r.stop());

test('across limited calls the watermark never goes back and every session at or before it is already written', async () => {
  r = rig();
  r.host.markAdopted();
  r.relic.sessions = Array.from({ length: 9 }, (_, i) => session(i + 1));
  let prev = -Infinity;
  for (let call = 0; call < 6; call++) {
    await syncSessionsRoute(r.ctx({ apply: true, limit: 2 }));
    const mark = Date.parse(r.host.settings.get('watermark:relic') as string);
    expect(mark).toBeGreaterThanOrEqual(prev);
    prev = mark;
    const written = new Set(r.host.traces.map((t) => t.sessionId));
    for (const s of r.relic.sessions) if (Date.parse(s.endedAt!) <= mark) expect(written.has(s.uuid)).toBe(true);
  }
  expect(r.host.traces).toHaveLength(9);
});
