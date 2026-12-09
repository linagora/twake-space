import { describe, expect, it } from 'vitest'
import { expiringEntries } from './expiring.ts'

describe('expiringEntries', () => {
  it('keeps an expired entry until a sweep after its keep time', () => {
    const entries = expiringEntries<{ until: number }>(10, 5)
    const entry = { until: 10 }
    entries.set('a', entry)

    expect(entries.get('a', 0)).toBe(entry)
    expect(entries.get('a', 12)).toBe(entry)
    expect(entries.get('a', 15)).toBe(entry)
    expect(entries.get('a', 22)).toBeUndefined()
  })

  it('sweeps every entry past its time, not only the one asked for', () => {
    const entries = expiringEntries<{ until: number }>(10)
    entries.set('a', { until: 5 })
    entries.set('b', { until: 50 })
    entries.get('b', 0)

    entries.get('b', 10)

    // Swept at 10; the next sweep is not due before 20.
    expect(entries.get('a', 11)).toBeUndefined()
  })
})
