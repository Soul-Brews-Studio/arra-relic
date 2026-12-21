/**
 * The only environment this plugin reads: which spaces are private, and the machine's opt-ins. It never reads a token
 * value (ORACLE_TENANT_TOKENS and ORACLE_TENANT_TOKEN are not touched here or anywhere else).
 */
type Env = Record<string, string | undefined>;

/** ORACLE_PRIVATE_SPACES the way core parses it: comma list, trimmed, `default` and `*` dropped. */
export function privateSpaceIds(env: Env = process.env): Set<string> {
  const out = new Set<string>();
  for (const part of (env.ORACLE_PRIVATE_SPACES ?? '').split(',')) {
    const id = part.trim();
    if (id && id !== 'default' && id !== '*') out.add(id);
  }
  return out;
}

/** The space this machine allows relic to run in (ARRA_RELIC_SPACE), or ''. */
export const envOptIn = (env: Env = process.env): string => (env.ARRA_RELIC_SPACE ?? '').trim();
export const allowTailnet = (env: Env = process.env): boolean => env.ARRA_RELIC_ALLOW_TAILNET === '1';
export const allowVectors = (env: Env = process.env): boolean => env.ARRA_RELIC_VECTORS === '1';
