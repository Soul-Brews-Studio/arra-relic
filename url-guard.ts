import { bad } from './errors.ts';

const V4 = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/;

/**
 * The relic5 hub address, checked as text: no DNS. Loopback always; a tailnet address (100.64.0.0/10 or *.ts.net)
 * only when the machine opts in. Redirects are refused at fetch time (`redirect: 'error'`), which closes the bypass.
 * The error never repeats the address.
 */
export function checkRelicUrl(raw: string, allowTailnet: boolean): URL {
  let url: URL;
  try { url = new URL(raw); } catch { throw bad('relicUrl is not a URL'); }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') throw bad('relicUrl must be http or https');
  if (url.username || url.password) throw bad('relicUrl must not carry credentials');
  if (url.search || url.hash || raw.includes('?') || raw.includes('#')) throw bad('relicUrl must not carry a query or fragment');
  if (url.pathname !== '/') throw bad('relicUrl must be a bare address');
  if (!hostAllowed(url.hostname, allowTailnet)) throw bad('relicUrl is not an allowed address (loopback only unless the machine opts in to a tailnet address)');
  return url;
}

function hostAllowed(host: string, allowTailnet: boolean): boolean {
  if (host === 'localhost' || host === '[::1]') return true;
  const m = V4.exec(host);
  if (m) {
    const [a, b] = [Number(m[1]), Number(m[2])];
    if (a === 127) return true;
    return allowTailnet && a === 100 && b >= 64 && b <= 127;
  }
  return allowTailnet && host.endsWith('.ts.net') && host.length > '.ts.net'.length && !host.startsWith('.');
}

/** The origin without a trailing slash, for building endpoint URLs. */
export const originOf = (url: URL): string => url.origin.replace(/\/$/, '');
