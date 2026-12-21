import { afterEach, expect, test } from 'bun:test';
import { readConfig } from '../../config.ts';
import { rig, type Rig } from '../_ctx.ts';

let r: Rig;
afterEach(() => r.stop());

test('a text setting with a control character is a 400', () => {
  for (const key of ['traceProject', 'repoKey', 'titleFallback', 'memoryProjects']) {
    r = rig({ config: { [key]: 'line one\nline two' } });
    expect(() => readConfig(r.ctx())).toThrow(/400/);
    r.stop();
  }
  r = rig();
});
