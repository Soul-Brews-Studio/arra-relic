import { afterEach, expect, test } from 'bun:test';
import { readConfig } from '../../config.ts';
import { rig, type Rig } from '../_ctx.ts';

let r: Rig;
afterEach(() => r.stop());

const tailnetUrl = `http://${['100', '100', '1', '1'].join('.')}:8795`;

test('a tailnet relicUrl in the settings is refused unless the machine opts in', () => {
  r = rig({ config: { relicUrl: tailnetUrl } });
  expect(() => readConfig(r.ctx())).toThrow(/400/);
  r.stop();
  r = rig({ config: { relicUrl: tailnetUrl }, env: { ARRA_RELIC_ALLOW_TAILNET: '1' } });
  expect(readConfig(r.ctx()).relicUrl).toBe(tailnetUrl);
});
