/** Synthetic data only. The CANARY strings sit in every relic5 field this plugin must never read. */
export const CANARY = {
  name: 'CANARY-NAME-7f3a', displayTitle: 'CANARY-DISPLAY-91bc', reading: 'CANARY-READING-33de', resume: 'CANARY-RESUME-5a0f',
  asked: 'CANARY-ASKED-c2d4', link: 'CANARY-LINK-8e1b', machine: 'CANARY-MACHINE-b47c', home: 'CANARY-HOME-0d9e',
};
export const OUR_REPO = '-opt-Code-github-com-Soul-Brews-Studio-arra-oracle-v3';
export const OTHER_REPO = '-opt-Code-github-com-example-org-other-arra-oracle-v3-copy';
export const BASE = Date.parse('2026-06-01T00:00:00Z');

export interface FxSession { uuid: string; repo: string | null; source: string; tier: string; startedAt: string | null; endedAt: string | null; events: number }

/** Session i starts i hours after BASE and lasts 30 minutes. */
export function session(i: number, over: Partial<FxSession> = {}): FxSession {
  return {
    uuid: `sess-${String(i).padStart(4, '0')}`, repo: OUR_REPO, source: 'claude', tier: 'main',
    startedAt: new Date(BASE + i * 3600_000).toISOString(), endedAt: new Date(BASE + i * 3600_000 + 1800_000).toISOString(), events: 5, ...over,
  };
}

export interface FxNote { uid: string; ts: string; type: string; project: string; title: string; description: string }
export const PROJECT = 'Soul-Brews-Studio-arra-oracle-v3';

export function note(i: number, over: Partial<FxNote> = {}): FxNote {
  return { uid: `note-${String(i).padStart(4, '0')}`, ts: new Date(BASE + i * 86400_000).toISOString(), type: 'feedback', project: PROJECT, title: `Note title ${i}`, description: `About thing ${i}`, ...over };
}
