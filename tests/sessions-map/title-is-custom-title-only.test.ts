import { afterEach, expect, test } from 'bun:test';
import { titleOf } from '../../sessions-map.ts';
import { rig, type Rig } from '../_ctx.ts';
import { syncSessionsRoute } from '../../index.ts';
import { CANARY, session } from '../_fixtures.ts';

const cfg = { titleFallback: 'session {id8} · {date}' };
let r: Rig;
afterEach(() => r?.stop());

test('the custom title is used, redacted and on one line; without one the placeholder fills in', () => {
  const s = session(1);
  expect(titleOf({ title: '  Fix   the\nbug  ' }, s, cfg)).toBe('Fix the bug');
  expect(titleOf({ title: null }, s, cfg)).toBe('session sess-000 · 2026-06-01');
  expect(titleOf({ title: '   ' }, s, cfg)).toBe('session sess-000 · 2026-06-01');
  expect(titleOf({ title: 'see /Users/someone/secret/dir/file' }, s, cfg)).toBe('see ~/secret/dir/file');
  expect(titleOf({ title: 'x'.repeat(900) }, s, cfg).length).toBe(500);
});

test('name, display_title and the first prompt are never what a trace is called', async () => {
  r = rig();
  r.host.markAdopted();
  r.relic.sessions = [session(1)];
  await syncSessionsRoute(r.ctx({ apply: true }));
  const q = r.host.traces[0].query;
  expect(q).toBe('session sess-000 · 2026-06-01');
  for (const c of [CANARY.name, CANARY.displayTitle, CANARY.asked]) expect(q).not.toContain(c);
});
