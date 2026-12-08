/**
 * Whether the embedded desktop app (embedded-original-play.ts) has actually started in this page.
 *
 * Fetching the desktop build's page is not starting it: its code can still fail to download or run. Only a start that
 * ran the code and left its host behind lets a later open remount the app; until then every open must start it again.
 * A browser keeps a failed module as failed for the page's lifetime, so each retry asks for the entry script under a
 * fresh query instead of the URL that failed.
 */
export class EmbeddedAppStart {
  private started = false;
  private failures = 0;

  /** True until a start has run the app's code and its host is registered. */
  get needed(): boolean { return !this.started; }

  /** Starts that failed so far in this page. */
  get failedAttempts(): number { return this.failures; }

  /** The entry script's address for the next start: unchanged the first time, then a fresh query per retry. */
  scriptUrl(script: string): string {
    if (this.failures === 0) return script;
    const url = new URL(script);
    url.searchParams.set('embeddedRetry', String(this.failures));
    return url.href;
  }

  succeeded(): void { this.started = true; }
  failed(): void { this.failures++; }
}
