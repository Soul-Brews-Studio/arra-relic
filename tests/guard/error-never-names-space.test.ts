import { afterEach, expect, test } from 'bun:test';
import { rig, type Rig } from '../_ctx.ts';
import { session } from '../_fixtures.ts';
 import { adoptRoute, syncSessionsRoute, syncMemoryRoute } from '../../index.ts';

let r: Rig;
afterEach(() => r.stop());
const SPACE = 'hidden-space-zq';

const cases: Array<[string, Parameters<typeof rig>[0]]> = [
  ['not private', { space: SPACE, config: { space: SPACE }, env: { ORACLE_PRIVATE_SPACES: undefined, ARRA_RELIC_SPACE: SPACE } }],
  ['no opt-in', { space: SPACE, config: { space: SPACE }, env: { ARRA_RELIC_SPACE: undefined } }],
  ['wrong space', { space: SPACE, config: { space: SPACE }, current: 'other-one' }],
  ['no space named', { space: SPACE, config: { space: SPACE }, current: null }],
  ['named space, other id', { space: SPACE, config: { space: SPACE }, id: 'default' }],
];

for (const [name, opts] of cases) {
  test(`409 text for '${name}' never contains the configured space`, async () => {
    r = rig(opts);
    for (const route of [adoptRoute, syncSessionsRoute, syncMemoryRoute]) {
      const out = await route(r.ctx({ apply: true }));
      expect(out).toMatchObject({ ok: false, status: 409 });
      expect(JSON.stringify(out)).not.toContain(SPACE);
    }
    r.stop();
  });
}
