import { afterEach, expect, test } from 'bun:test';
import { rig, type Rig } from '../_ctx.ts';
import { syncSessionsRoute } from '../../index.ts';

let r: Rig;
afterEach(() => r.stop());

test('each host member the plugin calls, missing alone, is a 503 and not a crash', async () => {
  for (const without of ['traces.put', 'traces.list', 'traces.adopt', 'documents.put', 'tenant', 'settings', 'log', 'sdk', 'sdk.has']) {
    r = rig({ without: [without] });
    expect(await syncSessionsRoute(r.ctx({}))).toMatchObject({ ok: false, status: 503 });
    expect(r.relic.log).toEqual([]);
    r.stop();
  }
  r = rig();
});
