import type { HostPutDoc, HostPutResult, HostTraceAdoptResult, HostTracePut, HostTracePutResult, HostTraceRow, PluginHost } from '../sdk.d.ts';

export interface FakeTrace { sessionId: string; query: string; project: string | null; createdBy: string | null; tenant: string; queryType: string; updatedAt: number; createdAt: number; fileCount: number; agentCount: number; durationMs: number | null; linked?: boolean; ambiguous?: boolean }
export interface PutDocCall { docs: HostPutDoc[]; opts: { vectors?: boolean } | undefined }

const FEATURES = ['tracesPut', 'tracesAdopt', 'putSupersedes', 'putNoVectors', 'putRefusesAllSpaces', 'sdk', 'plugin', 'config', 'log'];
const ENV_KEYS = ['ORACLE_PRIVATE_SPACES', 'ARRA_RELIC_SPACE', 'ARRA_RELIC_ALLOW_TAILNET', 'ARRA_RELIC_VECTORS'];
const PLUGIN = 'relic';

export interface FakeOpts {
  space?: string; current?: string | undefined | null; id?: string; config?: Record<string, unknown>;
  env?: Record<string, string | undefined>; missing?: string[];
  /** host members to leave out: traces.put|list|adopt, documents.put, tenant, settings, log, sdk, sdk.has */
  without?: string[];
}

/** The host a plugin gets, in memory, with the rules core enforces that this plugin leans on (adopt's predicate, put's preflight). */
export class FakeHost {
  settings = new Map<string, unknown>();
  traces: FakeTrace[] = [];
  docs = new Map<string, { doc: HostPutDoc; superseded: boolean }>();
  /** every host call by name, in order */
  calls: string[] = [];
  logs: Array<{ level: string; msg: string; fields?: object }> = [];
  putDocCalls: PutDocCall[] = [];
  adoptCalls: Array<{ ids: string[]; opts: { writtenBefore: number; project?: string } }> = [];
  failTracePut = 0;
  failDocPut = 0;
  private saved: Record<string, string | undefined> = {};
  space: string;
  active: { current: string | undefined; id: string };
  configOverride: Record<string, unknown>;
  missing: Set<string>;
  without: Set<string>;

  constructor(opts: FakeOpts = {}) {
    this.space = opts.space ?? 'relic';
    this.active = { current: opts.current === null ? undefined : (opts.current ?? this.space), id: opts.id ?? opts.current ?? this.space };
    if (opts.current === null) this.active.id = opts.id ?? 'default';
    this.configOverride = opts.config ?? {};
    this.missing = new Set(opts.missing ?? []);
    this.without = new Set(opts.without ?? []);
    this.setEnv({ ORACLE_PRIVATE_SPACES: this.space, ARRA_RELIC_SPACE: this.space, ...opts.env });
  }

  /** The env injector: set (or unset with undefined) and remember the old values for restoreEnv(). */
  setEnv(env: Record<string, string | undefined>): void {
    for (const k of ENV_KEYS) if (!(k in this.saved)) this.saved[k] = process.env[k];
    for (const k of ENV_KEYS) delete process.env[k];
    for (const [k, v] of Object.entries(env)) if (v !== undefined) process.env[k] = v;
  }
  restoreEnv(): void {
    for (const k of ENV_KEYS) { if (this.saved[k] === undefined) delete process.env[k]; else process.env[k] = this.saved[k]; }
  }

  readonly sdk = { version: '0.3.0', has: (f: string) => FEATURES.includes(f) && !this.missing.has(f) };
  readonly plugin = { name: PLUGIN, version: '0.1.0', dir: '/x', dataDir: '/x' };
  readonly config = { get: () => ({ ...this.defaults(), ...this.configOverride }) };
  private defaults(): Record<string, unknown> { return (require('../plugin.json') as { config: Record<string, unknown> }).config; }
  readonly log = {
    info: (msg: string, fields?: object) => this.logs.push({ level: 'info', msg, fields }),
    warn: (msg: string, fields?: object) => this.logs.push({ level: 'warn', msg, fields }),
    error: (msg: string, fields?: object) => this.logs.push({ level: 'error', msg, fields }),
  };

  readonly tenant = {
    id: () => { this.calls.push('tenant.id'); return this.active.id; },
    current: () => { this.calls.push('tenant.current'); return this.active.current; },
    where: () => ({ clause: '', params: [] }),
    dataPath: (p: string) => p,
  };

  readonly settingsApi = {
    get: (k: string) => { this.calls.push('settings.get'); return (this.settings.get(k) ?? null) as never; },
    set: (k: string, v: unknown) => { this.calls.push('settings.set'); if (v === null) this.settings.delete(k); else this.settings.set(k, JSON.parse(JSON.stringify(v))); },
  };

  private row(t: FakeTrace): HostTraceRow {
    return { traceId: `t-${t.sessionId}`, sessionId: t.sessionId, query: t.query, project: t.project, createdBy: t.createdBy, fileCount: t.fileCount, agentCount: t.agentCount, durationMs: t.durationMs, status: 'raw', createdAt: t.createdAt, updatedAt: t.updatedAt };
  }

  readonly tracesApi = {
    put: async (items: HostTracePut[]): Promise<HostTracePutResult> => {
      this.calls.push('traces.put');
      if (this.failTracePut > 0) { this.failTracePut--; throw new Error('db is busy'); }
      items.forEach((it, i) => {
        if (!it.query?.trim()) throw new Error(`host.traces.put: trace ${i}: query is empty`);
        if (it.query.length > 500) throw new Error(`host.traces.put: trace ${i}: query is over 500 characters`);
        for (const k of Object.keys(it)) if (!['sessionId', 'query', 'createdAt', 'project', 'scope', 'durationMs', 'agentCount', 'foundFiles'].includes(k)) throw new Error(`host.traces.put: trace ${i}: unknown field ${JSON.stringify(k)}`);
      });
      const out: HostTracePutResult = { ids: {}, created: [], updated: [], unchanged: [], refused: [] };
      for (const it of items) {
        const have = this.traces.find((t) => t.tenant === this.space && t.sessionId === it.sessionId);
        const next = { query: it.query, project: it.project ?? null, fileCount: it.foundFiles?.length ?? 0, agentCount: it.agentCount ?? 1, durationMs: it.durationMs ?? null };
        out.ids[it.sessionId] = `t-${it.sessionId}`;
        if (!have) { this.traces.push({ sessionId: it.sessionId, ...next, createdBy: `plugin:${PLUGIN}`, tenant: this.space, queryType: 'session', updatedAt: Date.now(), createdAt: it.createdAt ?? Date.now() }); out.created.push(it.sessionId); }
        else if (have.createdBy !== `plugin:${PLUGIN}`) out.refused.push(it.sessionId);
        else if (JSON.stringify([have.query, have.project, have.fileCount, have.agentCount, have.durationMs]) === JSON.stringify(Object.values(next))) out.unchanged.push(it.sessionId);
        else { Object.assign(have, next, { updatedAt: Date.now() }); out.updated.push(it.sessionId); }
      }
      return out;
    },
    list: async (q: { sessionIds?: string[]; mine?: boolean; limit?: number } = {}) => {
      this.calls.push('traces.list');
      let rows = this.traces.filter((t) => t.tenant === this.space);
      if (q.sessionIds) rows = rows.filter((t) => q.sessionIds!.includes(t.sessionId));
      if (q.mine !== false) rows = rows.filter((t) => t.createdBy === `plugin:${PLUGIN}`);
      return { traces: rows.slice(0, q.limit ?? 50).map((t) => this.row(t)), total: rows.length, hasMore: false };
    },
    adopt: async (items: Array<{ sessionId: string; query: string }>, opts: { writtenBefore: number; project?: string }): Promise<HostTraceAdoptResult> => {
      this.calls.push('traces.adopt');
      this.adoptCalls.push({ ids: items.map((i) => i.sessionId), opts });
      if (!(opts.writtenBefore > 0) || opts.writtenBefore > Date.now()) throw new Error('host.traces.adopt needs opts.writtenBefore');
      const out: HostTraceAdoptResult = { moved: {}, already: [], missing: [], refused: [] };
      for (const it of items) {
        if (this.traces.some((t) => t.tenant === this.space && t.sessionId === it.sessionId && t.createdBy === `plugin:${PLUGIN}`)) { out.already.push(it.sessionId); continue; }
        const src = this.traces.filter((t) => t.tenant === 'default' && t.sessionId === it.sessionId && t.createdBy === null && t.queryType === 'session'
          && t.updatedAt <= opts.writtenBefore && (opts.project === undefined || t.project === opts.project));
        if (src.length === 0) { out.missing.push(it.sessionId); continue; }
        if (src.length > 1) { out.refused.push({ sessionId: it.sessionId, reason: 'ambiguous' }); continue; }
        if (src[0].linked) { out.refused.push({ sessionId: it.sessionId, reason: 'linked' }); continue; }
        Object.assign(src[0], { tenant: this.space, createdBy: `plugin:${PLUGIN}`, query: it.query, updatedAt: Date.now() });
        out.moved[it.sessionId] = `t-${it.sessionId}`;
      }
      return out;
    },
  };

  /** error strings the next documents.put reports in `errors` (host text the plugin must not echo) */
  docPutErrors: string[] = [];

  readonly documentsApi = {
    put: async (docs: HostPutDoc[], opts?: { vectors?: boolean }): Promise<HostPutResult> => {
      this.calls.push('documents.put');
      this.putDocCalls.push({ docs: JSON.parse(JSON.stringify(docs)), opts });
      if (this.failDocPut > 0) { this.failDocPut--; throw new Error('db is busy'); }
      const out: HostPutResult = { ids: [], refused: [], superseded: [], jobs: 0, errors: [...this.docPutErrors] };
      const inCall = new Set<string>();
      for (const d of docs) {
        if (d.supersedes) {
          const t = this.docs.get(d.supersedes);
          if (!(t && !t.superseded) && !inCall.has(d.supersedes)) throw new Error(`host.documents.put: ${d.id}: supersedes ${d.supersedes} is not this plugin's head`);
        }
        const have = this.docs.get(d.id);
        if (have?.superseded) { out.refused.push(`plugin_${PLUGIN}_${d.id}`); continue; }
        this.docs.set(d.id, { doc: d, superseded: false });
        inCall.add(d.id);
        out.ids.push(`plugin_${PLUGIN}_${d.id}`);
        if (d.supersedes && this.docs.has(d.supersedes)) { this.docs.get(d.supersedes)!.superseded = true; out.superseded.push(d.supersedes); }
      }
      return out;
    },
  };

  /** Pretend adopt finished, so sync apply may run. */
  markAdopted(over: Record<string, unknown> = {}): void {
    this.settings.set(`adopt:${this.space}`, { moved: 0, already: 0, missing: [], refused: [], suspiciousMissing: [], leftInDefault: [], missingAccepted: false, done: true, at: 'x', ...over });
  }

  /** Seed a legacy default-space trace the plugin may adopt. */
  legacy(sessionId: string, over: Partial<FakeTrace> = {}): void {
    this.traces.push({ sessionId, query: 'legacy first-turn text', project: 'github.com/soul-brews-studio/arra-oracle-v3', createdBy: null, tenant: 'default', queryType: 'session', updatedAt: Date.parse('2026-06-02T00:00:00Z'), createdAt: 1, fileCount: 0, agentCount: 1, durationMs: null, ...over });
  }

  asHost(): PluginHost {
    const w = this.without;
    const host: Record<string, unknown> = { plugin: this.plugin, config: this.config };
    if (!w.has('sdk')) host.sdk = w.has('sdk.has') ? { version: '0.3.0' } : this.sdk;
    if (!w.has('log')) host.log = this.log;
    if (!w.has('tenant')) host.tenant = this.tenant;
    if (!this.missing.has('host.traces')) {
      const t: Record<string, unknown> = { ...this.tracesApi };
      for (const k of ['put', 'list', 'adopt']) if (w.has(`traces.${k}`)) delete t[k];
      host.traces = t;
    }
    host.documents = w.has('documents.put') ? {} : this.documentsApi;
    if (!w.has('settings')) host.settings = this.settingsApi;
    return host as unknown as PluginHost;
  }
}
