/** Secrets, private addresses and home paths out of any text this plugin stores, returns or logs. */
const RULES: Array<[RegExp, string]> = [
  [/-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?(?:-----END [A-Z ]*PRIVATE KEY-----|$)/g, '[key]'],
  [/\b\w{1,20}:\/\/[^/\s:@]{1,100}:[^/\s@]{1,200}@/g, '[userinfo]@'],
  [/\b(Bearer|Basic)\s+[A-Za-z0-9._~+/=-]{8,}/gi, '$1 [token]'],
  [/\b(?:sk|pk|rk)-[A-Za-z0-9_-]{16,}/g, '[token]'],
  [/\bgh[pousr]_[A-Za-z0-9]{20,}/g, '[token]'],
  [/\bgithub_pat_[A-Za-z0-9_]{20,}/g, '[token]'],
  [/\bglpat-[\w-]{20,}/g, '[token]'],
  [/\bnpm_[A-Za-z0-9]{36}/g, '[token]'],
  [/\bxox[abprs]-[A-Za-z0-9-]{10,}/g, '[token]'],
  [/\bAKIA[0-9A-Z]{16}\b/g, '[token]'],
  [/\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}/g, '[token]'],
  [/hooks\.slack\.com\/services\/\S+/g, '[webhook]'],
  [/\b(token|secret|password|passwd|api[_-]?key|authorization)(\s*[:=]\s*)(?!\[)\S+/gi, '$1$2[redacted]'],
  [/[\w.+-]{1,64}@[\w-]{1,63}(?:\.[\w-]{1,63}){1,8}/g, '[email]'],
  [/\b100\.(?:6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.\d+\.\d+\b/g, '[addr]'],
  [/[\w-]{1,63}\.ts\.net\b/g, '[host]'],
  [/\/(?:Users|home)\/[^/\s]+(?:\/|(?=\s|$))/g, '~/'],
];

export function redact(text: string): string {
  let out = text;
  for (const [re, to] of RULES) out = out.replace(re, to);
  return out;
}

/** A path for a stored file list: redacted, control characters out (backslashes stay). */
export function redactPath(path: string): string {
  // eslint-disable-next-line no-control-regex
  return redact(path).replace(/[\u0000-\u001f\u007f]/g, '').slice(0, 1000);
}

/** One line: whitespace folded, control characters out, cut to `max` characters (an ellipsis counts). */
export function oneLine(text: string, max: number): string {
  // eslint-disable-next-line no-control-regex
  const flat = text.replace(/[\u0000-\u001f\u007f\s]+/g, ' ').trim();
  return flat.length <= max ? flat : `${flat.slice(0, max - 1).trimEnd()}…`;
}
