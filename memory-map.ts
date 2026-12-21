import type { HostPutDoc } from './sdk.d.ts';
import type { Settings } from './config.ts';
import { oneLine, redact } from './redact.ts';
import { parseTs, type MemoryNote } from './relic5.ts';

export const DOC_MAX = 200_000;

export const typeAllowed = (type: string, cfg: Pick<Settings, 'memoryTypes'>): boolean => cfg.memoryTypes.includes(type);
export const versionId = (key: string, n: number): string => `memory-${key}-v${n}`;

const sha = (text: string) => new Bun.CryptoHasher('sha256').update(text).digest('hex');

/** One note = one key, however often it is rewritten: project + file name. No file name -> the title (counted). */
export function noteKey(project: string, file: string | null, title: string): { key: string; fromTitle: boolean } {
  return file ? { key: sha(`${project}\n${file}`).slice(0, 16), fromTitle: false } : { key: sha(`${project}\ntitle:${title}`).slice(0, 16), fromTitle: true };
}

function stripYaml(text: string): string {
  const m = /^---[ \t]*\r?\n[\s\S]*?\r?\n---[ \t]*(?:\r?\n|$)/.exec(text);
  return m ? text.slice(m[0].length) : text;
}

/** The note's own text: relic5's `<title>: <description>` prefix and the original front matter are ours to drop. */
export function bodyOf(note: Pick<MemoryNote, 'title' | 'description'>, raw: string): string {
  const prefix = `${note.title}: ${note.description}`;
  const dropPrefix = (t: string) => (note.title && t.startsWith(`${prefix}\n\n`) ? t.slice(prefix.length + 2) : t);
  return dropPrefix(stripYaml(dropPrefix(raw.replace(/^\uFEFF/, '')))).replace(/^\s*\n/, '').trimEnd();
}

const line = (t: string, max: number) => oneLine(redact(t), max);

/** The document: front matter (no machine, host, home or path) then the redacted body, capped at DOC_MAX. */
export function docOf(note: MemoryNote, body: string, id: string, supersedes: string | undefined, cfg: Settings): { doc: HostPutDoc; truncated: boolean } {
  const title = line(note.title, 200) || 'memory note';
  const head = ['---', `name: ${title}`, `description: ${line(note.description, 500)}`, `type: memory-${line(note.type, 40)}`,
    `project: ${line(note.project, 200)}`, `updated: ${line(note.ts, 40)}`, `source: relic5:${line(note.uid, 80)}`, '---', '', ''].join('\n');
  let text = redact(body);
  const room = DOC_MAX - head.length - 20;
  const truncated = text.length > room;
  if (truncated) text = text.slice(0, room);
  const created = parseTs(note.ts);
  const doc: HostPutDoc = {
    id, type: 'memory', title, project: cfg.traceProject, concepts: ['memory', `memory-${line(note.type, 40)}`],
    content: `${head}${text}`.trimEnd() || head,
  };
  if (Number.isFinite(created) && created > 0) doc.createdAt = created;
  if (supersedes) { doc.supersedes = supersedes; doc.supersedeReason = 'newer version of the same note'; }
  return { doc, truncated };
}
