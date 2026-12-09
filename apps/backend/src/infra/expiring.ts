// Entries past their `until` are swept at most once per `everyMs`, and only
// once `keepMs` more have gone by, so a caller can still tell an expired
// entry from one never set.
export function expiringEntries<E extends { until: number }>(
  everyMs: number,
  keepMs = 0
) {
  const entries = new Map<string, E>()
  let nextSweep = 0
  return {
    get(key: string, at: number): E | undefined {
      if (at >= nextSweep) {
        nextSweep = at + everyMs
        for (const [k, entry] of entries) {
          if (entry.until + keepMs <= at) entries.delete(k)
        }
      }
      return entries.get(key)
    },
    set(key: string, entry: E) {
      entries.set(key, entry)
    }
  }
}
