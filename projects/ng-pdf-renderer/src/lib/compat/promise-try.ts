/** PDF.js 6 needs Promise.try, which ZoneAwarePromise may not implement. */
export function ensurePromiseTry(): void {
  if (typeof (Promise as PromiseConstructor & { try?: unknown }).try === 'function') return;

  Object.defineProperty(Promise, 'try', {
    configurable: true,
    writable: true,
    // Like native Promise.try: call synchronously, adopt thenables, reject throws.
    value: function <T, Args extends unknown[]>(
      this: PromiseConstructor,
      callback: (...args: Args) => T,
      ...args: Args
    ): Promise<T> {
      return new this<T>(resolve => resolve(callback(...args)));
    }
  });
}
