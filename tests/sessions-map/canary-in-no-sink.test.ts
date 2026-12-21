import { afterEach, expect, test } from 'bun:test';
import { rig, type Rig } from '../_ctx.ts';
import { adoptRoute, status, syncMemoryRoute, syncSessionsRoute } from '../../index.ts';
import { CANARY, PROJECT, note, session } from '../_fixtures.ts';

let r: Rig;
afterEach(() => r.stop());

test('no canary from a field this plugin must not read reaches a put, a result, a log, a setting or an error', async () => {
  r = rig({ config: { adoptBefore: '2026-06-10T00:00:00Z' } });
  r.relic.sessions = [session(1), session(2), session(3)];
  r.relic.failSession.add('sess-0003');
  r.relic.titles['sess-0001'] = 'Plain title';
  r.relic.notes = [note(1), note(2, { type: 'project' })];
  r.relic.shows = { 'note-0001': { path: '/x/mem/a.md', text: 'Body one' }, 'note-0002': { path: '/x/mem/b.md', text: 'Body two' } };
  r.host.legacy('sess-0001');
  const outs = [
    await adoptRoute(r.ctx({ apply: true })),
    await syncSessionsRoute(r.ctx({ apply: true })),
    await syncSessionsRoute(r.ctx({ apply: false, sample: true })),
    await syncMemoryRoute(r.ctx({ apply: true })),
    await status(r.ctx()),
    await syncSessionsRoute(r.ctx({ apply: 'x' })),
  ];
  expect(r.host.traces.length).toBeGreaterThan(0);
  expect(r.host.docs.size).toBe(2);
  const sinks = JSON.stringify([
    outs, r.host.traces, [...r.host.docs.values()], r.host.putDocCalls, r.host.logs, [...r.host.settings.entries()],
  ]);
  for (const [name, value] of Object.entries(CANARY)) expect([name, sinks.includes(value)]).toEqual([name, false]);
  expect(sinks).not.toContain('/Users/');
  expect(PROJECT).toBeTruthy();
});
