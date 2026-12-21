/** One error type: the status is the first thing in the message, and nothing else a caller did not already know. */
export class PluginError extends Error {
  constructor(readonly status: number, text: string, readonly reason?: string) {
    super(`${status}: ${text}`);
    this.name = 'PluginError';
  }
}

export const bad = (text: string) => new PluginError(400, text);
export const conflict = (text: string, reason?: string) => new PluginError(409, text, reason);
export const upstream = (text: string) => new PluginError(502, text);
export const refused = (text: string) => new PluginError(503, text);
