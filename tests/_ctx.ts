import type { PluginHandlerContext } from '../sdk.d.ts';
import { FakeHost, type FakeOpts } from './_fake-host.ts';
import { startRelic5, type FakeRelic5 } from './_fake-relic5.ts';

export interface Rig { host: FakeHost; relic: FakeRelic5; ctx(body?: unknown, extra?: Partial<PluginHandlerContext>): PluginHandlerContext; stop(): void }

/** A fake host plus a fake relic5 hub on a loopback port. Call stop() in afterEach: it also restores the env. */
export function rig(opts: FakeOpts = {}): Rig {
  const relic = startRelic5();
  const host = new FakeHost({ ...opts, config: { relicUrl: relic.url, ...opts.config } });
  return {
    host, relic,
    ctx: (body, extra = {}) => ({ source: 'api', plugin: 'relic', body, config: {}, host: host.asHost(), signal: new AbortController().signal, ...extra }),
    stop: () => { relic.stop(); host.restoreEnv(); },
  };
}
