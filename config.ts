import type { PluginHandlerContext } from './sdk.d.ts';
import { bad } from './errors.ts';
import { allowTailnet } from './env.ts';
import { checkRelicUrl, originOf } from './url-guard.ts';

export interface Settings {
  space: string;
  relicUrl: string;
  requestTimeoutMs: number;
  traceProject: string;
  repoKey: string;
  repoMark: string;
  titleFallback: string;
  keepFoundFiles: boolean;
  countSubagents: boolean;
  sessionHome: string;
  syncLimit: number;
  adoptLimit: number;
  /** adopt also moves a sibling repo's legacy traces (repo key merely contains repoKey); sync never reads them */
  adoptRelated: boolean;
  /** ms, clamped to now - 1000; null while the setting is empty */
  adoptBefore: number | null;
  memory: boolean;
  memoryProjects: string[];
  memoryTypes: string[];
  memoryExclude: string[];
  memoryVectors: boolean;
  memoryLimit: number;
}

const SPACE_RE = /^[a-z0-9][a-z0-9_-]{0,39}$/;
const TYPE_RE = /^[a-z0-9-]+$/;
const HOME_RE = /^[A-Za-z0-9._/-]{1,100}$/;
// eslint-disable-next-line no-control-regex
const CONTROL = /[\u0000-\u001f\u007f]/;

type Raw = Record<string, unknown>;

function str(raw: Raw, key: string, fallback: string, max = 500): string {
  const v = raw[key] ?? fallback;
  if (typeof v !== 'string') throw bad(`${key} must be text`);
  const t = v.trim();
  if (t.length > max || CONTROL.test(t)) throw bad(`${key} is too long or has control characters`);
  return t;
}
function bool(raw: Raw, key: string, fallback: boolean): boolean {
  const v = raw[key] ?? fallback;
  if (typeof v !== 'boolean') throw bad(`${key} must be true or false`);
  return v;
}
function int(raw: Raw, key: string, fallback: number, min: number, max: number): number {
  const v = raw[key] ?? fallback;
  if (typeof v !== 'number' || !Number.isFinite(v)) throw bad(`${key} must be a number`);
  return Math.min(max, Math.max(min, Math.trunc(v)));
}
const list = (text: string) => text.split(',').map((s) => s.trim()).filter(Boolean);

/** The manifest defaults, overlaid with what the Plugins page saved, typed and clamped. Throws PluginError(400). */
export function readConfig(ctx: PluginHandlerContext): Settings {
  const raw = (ctx.host.config?.get?.() ?? ctx.config ?? {}) as Raw;
  const space = str(raw, 'space', 'relic', 40);
  if (!SPACE_RE.test(space) || space === 'default') throw bad('space must be the id of a private space, not default or *');

  const relicUrl = originOf(checkRelicUrl(str(raw, 'relicUrl', 'http://127.0.0.1:8795', 200), allowTailnet()));
  const titleFallback = str(raw, 'titleFallback', 'session {id8} · {date}', 200);
  if (!titleFallback) throw bad('titleFallback must not be empty');

  const memory = bool(raw, 'memory', true);
  const memoryTypes = list(str(raw, 'memoryTypes', 'feedback,project,reference', 200));
  if (memoryTypes.some((t) => !TYPE_RE.test(t))) throw bad('memoryTypes must be a comma list of [a-z0-9-] words');
  if (memory && memoryTypes.length === 0) throw bad('memoryTypes must not be empty while memory is on');

  const sessionHome = str(raw, 'sessionHome', '', 100);
  if (sessionHome && !HOME_RE.test(sessionHome)) throw bad('sessionHome has characters that are not allowed');

  const before = str(raw, 'adoptBefore', '', 40);
  let adoptBefore: number | null = null;
  if (before) {
    const ms = Date.parse(before);
    if (!/^\d{4}-\d{2}-\d{2}/.test(before) || !Number.isFinite(ms)) throw bad('adoptBefore must be an ISO time');
    adoptBefore = Math.min(ms, Date.now() - 1000);
  }

  return {
    space, relicUrl, titleFallback, memory, memoryTypes, sessionHome, adoptBefore,
    requestTimeoutMs: int(raw, 'requestTimeoutMs', 20_000, 1000, 60_000),
    traceProject: str(raw, 'traceProject', 'github.com/soul-brews-studio/arra-oracle-v3', 200),
    repoKey: str(raw, 'repoKey', 'soul-brews-studio-arra-oracle-v3', 200).toLowerCase(),
    repoMark: str(raw, 'repoMark', 'arra-oracle-v3', 100).toLowerCase(),
    keepFoundFiles: bool(raw, 'keepFoundFiles', true),
    countSubagents: bool(raw, 'countSubagents', true),
    syncLimit: int(raw, 'syncLimit', 100, 1, 200),
    adoptLimit: int(raw, 'adoptLimit', 200, 1, 500),
    adoptRelated: bool(raw, 'adoptRelated', false),
    memoryProjects: list(str(raw, 'memoryProjects', 'Soul-Brews-Studio-arra-oracle-v3', 500)),
    memoryExclude: list(str(raw, 'memoryExclude', '', 2000)),
    memoryVectors: bool(raw, 'memoryVectors', false),
    memoryLimit: int(raw, 'memoryLimit', 100, 1, 200),
  };
}
