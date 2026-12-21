import { afterEach, expect, setSystemTime, test } from 'bun:test';
import { clock } from '../../deadline.ts';
import { pool } from '../../pool.ts';
import { rig, type Rig } from '../_ctx.ts';
import { syncSessionsRoute } from '../../index.ts';
import { session } from '../_fixtures.ts';

let r: Rig | undefined;
afterEach(() => { setSystemTime(); r?.stop(); });

test('a sync whose listing ate the 75 s starts no session read and says so', async () => {
  r = rig();
  r.host.markAdopted();
  r.relic.sessions = [session(1), session(2)];
  r.relic.onRequest = (path) => { if (path === '/api/sessions') setSystemTime(new Date(Date.now() + 80_000)); };
  const out = await syncSessionsRoute(r.ctx({ apply: true }));
  expect(out).toMatchObject({ ok: true, stoppedEarly: true, created: 0, remaining: 2 });
  expect(r.relic.log.filter((l) => l.startsWith('/api/session?'))).toEqual([]);
  expect(r.host.traces).toHaveLength(0);
});
