import { isCurrentCheck } from "../shared/check-version";

export interface CheckTimers {
  setTimeout: (fn: () => void, ms: number) => number;
  clearTimeout: (id: number) => void;
}

export class FieldCheckGate {
  private versions = new WeakMap<object, number>();
  private timers = new WeakMap<object, number>();

  version(adapter: object): number {
    return this.versions.get(adapter) ?? 0;
  }

  bump(adapter: object): number {
    const next = this.version(adapter) + 1;
    this.versions.set(adapter, next);
    return next;
  }

  cancel(adapter: object, timers: CheckTimers): void {
    const existing = this.timers.get(adapter);
    if (existing === undefined) return;
    timers.clearTimeout(existing);
    this.timers.delete(adapter);
  }

  schedule(adapter: object, delayMs: number, run: () => void, timers: CheckTimers): number {
    const version = this.bump(adapter);
    this.cancel(adapter, timers);
    this.timers.set(adapter, timers.setTimeout(run, delayMs));
    return version;
  }

  beginImmediate(adapter: object, timers: CheckTimers): number {
    this.cancel(adapter, timers);
    return this.bump(adapter);
  }

  isCurrent(adapter: object, expectedVersion: number, expectedText: string, currentText: string): boolean {
    return isCurrentCheck(expectedVersion, this.version(adapter), expectedText, currentText);
  }
}
