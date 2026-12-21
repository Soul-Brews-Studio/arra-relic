import { afterEach, expect, test } from 'bun:test';
import { rig, type Rig } from '../_ctx.ts';
import { status } from '../../index.ts';

let r: Rig;
afterEach(() => r.stop());

test('a call whose active space is another one, even if the tenant id is ours, is wrong-space', async () => {
  r = rig({ current: 'other', id: 'relic' });
  expect(await status(r.ctx())).toMatchObject({ ok: true, spaceOk: false, reason: 'wrong-space' });
  expect(r.relic.log).toEqual([]);
});
