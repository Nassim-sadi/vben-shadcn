/**
 * Simple debounce helper. Returns a function that, when invoked, delays
 * executing `fn` by `delay` milliseconds, cancelling any pending invocation.
 */
export function useDebounce<T extends (...args: any[]) => any>(
  fn: T,
  delay = 300,
): T {
  let timer: ReturnType<typeof setTimeout> | null = null;
  const debounced = ((...args: any[]) => {
    if (timer) {
      clearTimeout(timer);
    }
    timer = setTimeout(() => {
      timer = null;
      fn(...args);
    }, delay);
  }) as T;
  return debounced;
}

/** Cancel any pending debounced invocation. */
export function cancelDebounce(timer: ReturnType<typeof setTimeout> | null) {
  if (timer) {
    clearTimeout(timer);
  }
}
