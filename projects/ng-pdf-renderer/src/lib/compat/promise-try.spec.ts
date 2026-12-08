import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ensurePromiseTry } from './promise-try';

type PromiseTry = <T, Args extends unknown[]>(callback: (...args: Args) => T, ...args: Args) => Promise<Awaited<T>>;
const currentPromise = () => Promise as PromiseConstructor & { try: PromiseTry };

describe('Promise.try fallback', () => {
  let original: PropertyDescriptor | undefined;
  beforeEach(() => {
    original = Object.getOwnPropertyDescriptor(Promise, 'try');
    Object.defineProperty(Promise, 'try', { value: undefined, configurable: true, writable: true });
  });
  afterEach(() => {
    if (original) Object.defineProperty(Promise, 'try', original);
    else Reflect.deleteProperty(Promise, 'try');
  });

  it('calls the callback synchronously with every argument', async () => {
    ensurePromiseTry();
    const callback = vi.fn((a: number, b: number) => a + b);
    const result = currentPromise().try(callback, 2, 3);
    expect(callback).toHaveBeenCalledWith(2, 3);
    await expect(result).resolves.toBe(5);
  });

  it('rejects synchronous throws instead of throwing to the caller', async () => {
    ensurePromiseTry();
    const error = new Error('callback failed');
    const result = currentPromise().try(() => { throw error; });
    await expect(result).rejects.toBe(error);
  });

  it('adopts resolved promises, thenables and rejected promises', async () => {
    ensurePromiseTry();
    await expect(currentPromise().try(() => Promise.resolve(7))).resolves.toBe(7);
    await expect(currentPromise().try(() => ({ then: (resolve: (value: number) => void) => resolve(8) }))).resolves.toBe(8);
    const error = new Error('async failed');
    await expect(currentPromise().try(() => Promise.reject(error))).rejects.toBe(error);
  });

  it('does not overwrite an existing implementation or reinstall its fallback', () => {
    ensurePromiseTry();
    const fallback = currentPromise().try;
    ensurePromiseTry();
    expect(currentPromise().try).toBe(fallback);
    const existing = vi.fn();
    Object.defineProperty(Promise, 'try', { value: existing, configurable: true });
    ensurePromiseTry();
    expect(currentPromise().try).toBe(existing);
  });

  it('is non-enumerable and respects a Promise subclass receiver', async () => {
    ensurePromiseTry();
    expect(Object.getOwnPropertyDescriptor(Promise, 'try')?.enumerable).toBe(false);
    class DerivedPromise<T> extends Promise<T> {}
    const result = currentPromise().try.call(DerivedPromise, () => 9);
    expect(result).toBeInstanceOf(DerivedPromise);
    await expect(result).resolves.toBe(9);
  });
});
