/**
 * Small LRU memoization keyed by local calendar day.
 *
 * Every entry is stored under a "settings key"; when the settings key changes
 * the whole cache is dropped, so stale results can never be served after the
 * user changes minhag / city / disabled rules / personal reminders / candle or
 * havdalah settings.
 */
export interface DayCache<T> {
  /** Returns the cached value for the day, or computes and stores it. */
  getOrCompute(date: Date, settingsKey: string, compute: () => T): T;
  clear(): void;
  readonly size: number;
}

export function toLocalDayKey(date: Date): string {
  return `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`;
}

export function createDayCache<T>(maxEntries = 800): DayCache<T> {
  const entries = new Map<string, T>();
  let activeSettingsKey: string | null = null;

  return {
    getOrCompute(date, settingsKey, compute) {
      if (settingsKey !== activeSettingsKey) {
        entries.clear();
        activeSettingsKey = settingsKey;
      }

      const dayKey = toLocalDayKey(date);
      if (entries.has(dayKey)) {
        const hit = entries.get(dayKey) as T;
        // Refresh recency (Map preserves insertion order).
        entries.delete(dayKey);
        entries.set(dayKey, hit);
        return hit;
      }

      const value = compute();
      entries.set(dayKey, value);
      if (entries.size > maxEntries) {
        const oldest = entries.keys().next().value;
        if (oldest !== undefined) {
          entries.delete(oldest);
        }
      }
      return value;
    },
    clear() {
      entries.clear();
      activeSettingsKey = null;
    },
    get size() {
      return entries.size;
    },
  };
}
