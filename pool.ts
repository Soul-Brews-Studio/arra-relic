export interface PoolResult<T, R> {
  done: Array<{ index: number; item: T; value: R }>;
  failed: Array<{ index: number; item: T; error: unknown }>;
  /** the first index that was never started (deadline or abort), or null when every item ran */
  stoppedAt: number | null;
}

/** Runs `fn` over `items`, `size` at a time. Nothing starts once `signal` aborts or `startDeadline()` says no. */
export async function pool<T, R>(
  items: T[], size: number, fn: (item: T, index: number) => Promise<R>,
  opts: { signal?: AbortSignal; startDeadline?: () => boolean } = {},
): Promise<PoolResult<T, R>> {
  const done: PoolResult<T, R>['done'] = [];
  const failed: PoolResult<T, R>['failed'] = [];
  let next = 0;
  let stoppedAt: number | null = null;
  const worker = async () => {
    while (next < items.length) {
      if (opts.signal?.aborted || (opts.startDeadline && !opts.startDeadline())) { stoppedAt ??= next; return; }
      const index = next++;
      const item = items[index];
      try { done.push({ index, item, value: await fn(item, index) }); } catch (error) { failed.push({ index, item, error }); }
    }
  };
  await Promise.all(Array.from({ length: Math.max(1, Math.min(size, items.length)) }, worker));
  done.sort((a, b) => a.index - b.index);
  failed.sort((a, b) => a.index - b.index);
  return { done, failed, stoppedAt };
}
