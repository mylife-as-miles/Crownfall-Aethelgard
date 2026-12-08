// A model becomes ready only after every clone-local setup step succeeds. Each
// acquired resource registers its release immediately, so a later setup fault
// leaves no partial instance blocking an explicit Retry.
function resourceStack() {
  const releases: (() => void)[] = [];
  return {
    own(release: () => void): void { releases.push(release); },
    release(): void {
      let failed = false, failure: unknown;
      while (releases.length) {
        try { releases.pop()!(); } catch (error) { if (!failed) { failed = true; failure = error; } }
      }
      if (failed) throw failure;
    },
  };
}

export class EaldholtModelOwner<T> {
  private committed: { value: T; release(): void } | null = null;
  private pending: { cancelled: boolean; release(): void; promise: Promise<T> | null } | null = null;
  private settled: Promise<void> = Promise.resolve();
  failed = false;
  /** Capture inside the assembly callback. This attempt's producer, including
   * late cleanup after cancellation, finishes before a source GPU fence starts. */
  get whenSettled(): Promise<void> { return this.settled; }
  get ready(): boolean { return this.committed !== null; }
  get value(): T | null { return this.committed?.value ?? null; }

  create(assemble: (own: (release: () => void) => void) => T): T {
    if (this.committed) return this.committed.value;
    if (this.pending) throw Error('Village setup is already in progress.');
    this.settled = Promise.resolve();
    const resources = resourceStack();
    try {
      const value = assemble(resources.own);
      this.committed = { value, release: resources.release }; this.failed = false;
      return value;
    } catch (error) {
      this.failed = true;
      try { resources.release(); }
      catch (cleanupFailure) {
        throw Object.assign(new Error('Village setup failed and resource cleanup reported an error.'), { cause: error, cleanupFailure });
      }
      throw error;
    }
  }

  createAsync(assemble: (own: (release: () => void) => void) => Promise<T>): Promise<T> {
    if (this.committed) return Promise.resolve(this.committed.value);
    if (this.pending) return this.pending.promise ?? Promise.reject(Error('Village setup is already in progress.'));
    let resolveSettled!: () => void;
    this.settled = new Promise<void>(resolve => { resolveSettled = resolve; });
    const resources = resourceStack();
    const attempt = { cancelled: false, release: resources.release, promise: null as Promise<T> | null };
    this.pending = attempt;
    attempt.promise = (async () => {
      try {
        const value = await assemble(cleanup => {
          // A helper may finish after cancellation. Dispose its late result
          // immediately instead of attaching it to a new visit or attempt.
          if (attempt.cancelled) cleanup(); else resources.own(cleanup);
        });
        if (attempt.cancelled) throw Object.assign(Error('Village setup was cancelled.'), { name: 'AbortError' });
        this.committed = { value, release: resources.release }; this.failed = false;
        return value;
      } catch (error) {
        if (!attempt.cancelled && this.pending === attempt) this.failed = true;
        try { resources.release(); }
        catch (cleanupFailure) {
          throw Object.assign(new Error('Village setup failed and resource cleanup reported an error.'), { cause: error, cleanupFailure });
        }
        throw error;
      } finally { if (this.pending === attempt) this.pending = null; resolveSettled(); }
    })();
    return attempt.promise;
  }
  dispose(): void {
    const pending = this.pending; this.pending = null;
    if (pending) pending.cancelled = true;
    const committed = this.committed; this.committed = null;
    try { pending?.release(); } finally { committed?.release(); }
  }
}
