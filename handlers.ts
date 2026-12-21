import type { PluginHandlerContext } from './sdk.d.ts';
import { readConfig } from './config.ts';
import { clock } from './deadline.ts';
import { PluginError, bad } from './errors.ts';
import { sdkGuard, spaceGuard, withLock } from './guard.ts';
import { adopt } from './adopt.ts';
import { syncMemory } from './memory-sync.ts';
import { oneLine, redact } from './redact.ts';
import { relic5 } from './relic5.ts';
import { SESSION_ID_RE } from './sessions-map.ts';
import { syncSessions } from './sessions-sync.ts';
import { status as statusAction } from './status.ts';
import { store, type Input, type Run } from './state.ts';

export type Action = 'status' | 'adopt' | 'sync_sessions' | 'sync_memory';
export const ACTIONS: Action[] = ['status', 'adopt', 'sync_sessions', 'sync_memory'];
type Result = { ok: true; [k: string]: unknown } | { ok: false; status: number; error: string };

const KEYS: Record<Action, string[]> = {
  status: [],
  adopt: ['apply', 'limit', 'sessionIds', 'acceptMissing', 'sample'],
  sync_sessions: ['apply', 'limit', 'since', 'until', 'sample'],
  sync_memory: ['apply', 'limit', 'sample'],
};
const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2})?$/;
const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** A Bangkok day (the relic5 meaning) or an ISO time (no zone = UTC), as ms. */
function when(v: unknown, key: string, end: boolean): number {
  if (typeof v !== 'string') throw bad(`${key} must be an ISO time or YYYY-MM-DD`);
  let ms = NaN;
  if (DAY.test(v)) ms = Date.parse(`${v}T${end ? '23:59:59.999' : '00:00:00'}+07:00`);
  else if (ISO.test(v)) ms = Date.parse(/(Z|[+-]\d{2}:?\d{2})$/.test(v) ? v.replace(/([+-]\d{2})(\d{2})$/, '$1:$2') : `${v}Z`);
  if (!Number.isFinite(ms)) throw bad(`${key} must be an ISO time or YYYY-MM-DD`);
  return ms;
}

/** The call's input, strictly. MCP: body ?? args[0]. A POST route: the JSON body only, no query. */
export function inputOf(ctx: PluginHandlerContext, action: Action, viaMcp = false): Input {
  let raw: unknown;
  if (viaMcp) raw = ctx.body ?? (Array.isArray(ctx.args) ? ctx.args[0] : ctx.args);
  else {
    if (ctx.query && Object.keys(ctx.query).length > 0 && action !== 'status') throw bad('send input as a JSON body');
    raw = ctx.body;
  }
  if (action === 'status') return { apply: false, acceptMissing: false, sample: false };
  if (raw === undefined || raw === null) raw = {};
  if (typeof raw !== 'object' || Array.isArray(raw) || ![Object.prototype, null].includes(Object.getPrototypeOf(raw))) throw bad('input must be a JSON object');
  const o = raw as Record<string, unknown>;
  const allowed = new Set([...KEYS[action], ...(viaMcp ? ['action', 'tenant'] : [])]);
  for (const k of Object.keys(o)) if (!allowed.has(k)) throw bad(`unknown field "${oneLine(k, 40)}"`);
  const flag = (k: string): boolean => {
    if (o[k] === undefined) return false;
    if (typeof o[k] !== 'boolean') throw bad(`${k} must be true or false`);
    return o[k] as boolean;
  };
  const input: Input = { apply: flag('apply') === true, acceptMissing: flag('acceptMissing'), sample: flag('sample') };
  if (o.limit !== undefined) {
    if (typeof o.limit !== 'number' || !Number.isInteger(o.limit) || o.limit < 1 || o.limit > 500) throw bad('limit must be an integer from 1 to 500');
    input.limit = o.limit;
  }
  if (o.since !== undefined) input.since = when(o.since, 'since', false);
  if (o.until !== undefined) input.until = when(o.until, 'until', true);
  if (input.since !== undefined && input.until !== undefined && input.since > input.until) throw bad('since is after until');
  if (o.sessionIds !== undefined) {
    const ids = o.sessionIds;
    if (!Array.isArray(ids) || ids.length > 500 || ids.some((i) => typeof i !== 'string' || !SESSION_ID_RE.test(i)) || new Set(ids).size !== ids.length) {
      throw bad('sessionIds must be up to 500 distinct session ids');
    }
    input.sessionIds = ids as string[];
  }
  return input;
}

/** The common path: input, config, SDK and space guards, then the lock. Errors come back as `{ok:false,status,error}`. */
export async function run(ctx: PluginHandlerContext, action: Action, viaMcp = false): Promise<Result> {
  try {
    const host = ctx.host;
    if (action !== 'status') sdkGuard(host); // status answers `reason: sdk` itself
    const input = inputOf(ctx, action, viaMcp);
    const cfg = readConfig(ctx);
    const base = { host, cfg, st: store(host, cfg.space), clock: clock(), signal: ctx.signal, input };
    const call = (): Run => ({ ...base, relic: relic5(cfg, base.clock, ctx.signal) });
    if (action === 'status') return await statusAction(call());
    spaceGuard(host, cfg);
    const fn: (r: Run) => Promise<object> = { adopt, sync_sessions: syncSessions, sync_memory: syncMemory }[action];
    const out = await withLock(host, cfg.space, action, () => fn(call()));
    if (input.apply && !base.st.boundSpace()) base.st.setBound();
    return out as Result;
  } catch (e) {
    return failure(ctx, e);
  }
}

/** Core messages that mean a deploy mistake: mapped to fixed words, never echoed. */
const KNOWN_HOST: Array<[string, number, string]> = [
  ['moves sessions only into a space with its own token', 409, 'the space has no own token entry'],
  ['refused under an all-spaces request', 409, 'the call was an all-spaces request'],
];

function failure(ctx: PluginHandlerContext, e: unknown): Result {
  if (e instanceof PluginError) return { ok: false, status: e.status, error: redact(e.message) };
  const timedOut = ctx.signal.aborted;
  const known = e instanceof Error ? KNOWN_HOST.find(([prefix]) => e.message.includes(prefix)) : undefined;
  if (known && !timedOut) {
    try { ctx.host.log.error('relic call failed', { name: known[2] }); } catch { /* logging must not mask the answer */ }
    return { ok: false, status: known[1], error: `${known[1]}: ${known[2]}` };
  }
  try { ctx.host.log.error('relic call failed', { name: e instanceof Error ? e.name : 'unknown' }); } catch { /* logging must not mask the answer */ }
  return timedOut ? { ok: false, status: 504, error: '504: the call was aborted' } : { ok: false, status: 500, error: '500: unexpected error' };
}

/** The MCP tool: `action` picks the work. */
export async function relic(ctx: PluginHandlerContext): Promise<Result> {
  const raw = ctx.body ?? (Array.isArray(ctx.args) ? ctx.args[0] : ctx.args);
  const action = typeof raw === 'object' && raw !== null ? (raw as { action?: unknown }).action : undefined;
  if (typeof action !== 'string' || !ACTIONS.includes(action as Action)) return { ok: false, status: 400, error: `400: action must be one of ${ACTIONS.join('|')}` };
  return run(ctx, action as Action, true);
}

export const status = (ctx: PluginHandlerContext) => run(ctx, 'status');
export const adoptRoute = (ctx: PluginHandlerContext) => run(ctx, 'adopt');
export const syncSessionsRoute = (ctx: PluginHandlerContext) => run(ctx, 'sync_sessions');
export const syncMemoryRoute = (ctx: PluginHandlerContext) => run(ctx, 'sync_memory');
