import { afterEach, expect, test } from 'bun:test';
import { rig, type Rig } from '../_ctx.ts';
import { relic, syncMemoryRoute, syncSessionsRoute } from '../../index.ts';

let r: Rig;
afterEach(() => r.stop());

test('an unknown key is a 400 on every route', async () => {
  r = rig();
  expect(await syncSessionsRoute(r.ctx({ apply: false, surprise: 1 }))).toMatchObject({ ok: false, status: 400 });
  expect(await syncMemoryRoute(r.ctx({ since: '2026-01-01' }))).toMatchObject({ ok: false, status: 400 });
  expect(await syncSessionsRoute(r.ctx({ action: 'adopt' }))).toMatchObject({ ok: false, status: 400 });
  expect(await syncSessionsRoute(r.ctx({ tenant: 'relic' }))).toMatchObject({ ok: false, status: 400 });
});

test('the MCP form takes action and tenant, and nothing else unknown', async () => {
  r = rig();
  expect(await relic(r.ctx({ action: 'sync_memory', tenant: 'relic' }, { source: 'mcp' }))).toMatchObject({ ok: true });
  expect(await relic(r.ctx({ action: 'sync_memory', nope: 1 }, { source: 'mcp' }))).toMatchObject({ ok: false, status: 400 });
  expect(await relic(r.ctx({ action: 'delete' }, { source: 'mcp' }))).toMatchObject({ ok: false, status: 400 });
  expect(await relic(r.ctx(undefined, { source: 'mcp', args: [{ action: 'sync_memory' }] }))).toMatchObject({ ok: true });
});
