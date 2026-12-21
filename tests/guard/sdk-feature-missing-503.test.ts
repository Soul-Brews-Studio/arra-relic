import { afterEach, expect, test } from 'bun:test';
import { rig, type Rig } from '../_ctx.ts';
import { syncSessionsRoute } from '../../index.ts';

let r: Rig;
afterEach(() => r.stop());

test('each SDK feature the plugin needs, missing alone, is a 503 that names it and calls nothing', async () => {
  for (const feature of ['tracesPut', 'tracesAdopt', 'putSupersedes', 'putNoVectors', 'putRefusesAllSpaces']) {
    r = rig({ missing: [feature] });
    const out = await syncSessionsRoute(r.ctx({}));
    expect(out).toMatchObject({ ok: false, status: 503 });
    expect((out as { error: string }).error).toContain(feature);
    expect(r.relic.log).toEqual([]);
    r.stop();
  }
  r = rig();
});
