import { expect, test } from 'bun:test';
import manifest from '../../plugin.json';

const tool = manifest.mcpTools[0];

test('the MCP tool is never served on /mcp, runs up to 120 s and may write', () => {
  expect(tool.remote).toBe(false);
  expect(tool.timeoutMs).toBe(120_000);
  expect(tool.readOnly).toBe(false);
  expect(tool.handler).toBe('relic');
});

test('its description names no space and no host', () => {
  expect(tool.description).toBe("relic5 -> arra into this plugin's private space only (stdio with ORACLE_TENANT_TOKEN set, tenant=<the space>). action=status|adopt|sync_sessions|sync_memory; dry run unless apply=true; repeat while remaining>0. Nothing is deleted.");
  expect(tool.description).not.toMatch(/https?:|127\.|localhost/);
});

test('the input schema carries limit up to 500, sample and until, and tenant', () => {
  const p = tool.inputSchema.properties as Record<string, { maximum?: number; type: string }>;
  expect(p.limit.maximum).toBe(500);
  expect(p.sample.type).toBe('boolean');
  expect(p.until.type).toBe('string');
  expect(p.tenant.type).toBe('string');
});

test('every route is 120 s, and its handler is exported by the entry file', async () => {
  const entry = await import('../../index.ts');
  expect(manifest.apiRoutes.map((r) => `${r.methods[0]} ${r.path}`)).toEqual([
    'GET /api/plugins/relic/status', 'POST /api/plugins/relic/adopt', 'POST /api/plugins/relic/sessions/sync', 'POST /api/plugins/relic/memory/sync',
  ]);
  for (const r of manifest.apiRoutes) { expect(r.timeoutMs).toBe(120_000); expect(typeof (entry as Record<string, unknown>)[r.handler]).toBe('function'); }
  expect(typeof (entry as Record<string, unknown>)[tool.handler]).toBe('function');
  expect(manifest.sdk).toBe('^0.3.0');
  expect(manifest.host.needs).toContain('traces.adopt');
});
