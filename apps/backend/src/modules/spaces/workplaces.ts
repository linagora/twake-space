import { expiringEntries } from '../../infra/expiring.ts'
import type { Directory } from '../../infra/ldap-rest.ts'

export type Workplaces = (
  orgId: string,
  accountIds: string[]
) => Promise<Map<string, string | null>>

// An instance address barely changes, but an account gets one some time after
// it joins: the cache keeps it a while, not for good.
const TTL_MS = 10 * 60 * 1000
// While the directory fails, each page would otherwise wait for its timeout.
const FAILURE_TTL_MS = 60 * 1000

/**
 * Each account's Twake Workplace address, or null while it has none. A failing
 * directory gives null: an avatar is not worth failing a page for.
 */
export function cachedWorkplaces(
  directory: Pick<Directory, 'workplaceFqdn'>,
  now: () => number = Date.now
): Workplaces {
  const cache = expiringEntries<{
    until: number
    fqdn: Promise<string | null>
  }>(TTL_MS)
  const lookup = (orgId: string, accountId: string) => {
    const key = `${orgId}:${accountId}`
    const at = now()
    const hit = cache.get(key, at)
    if (hit && at < hit.until) return hit.fqdn
    const entry: { until: number; fqdn: Promise<string | null> } = {
      until: at + TTL_MS,
      fqdn: directory.workplaceFqdn(orgId, accountId).catch(() => {
        entry.until = now() + FAILURE_TTL_MS
        return null
      })
    }
    cache.set(key, entry)
    return entry.fqdn
  }
  return async (orgId, accountIds) => {
    const unique = [...new Set(accountIds)]
    const fqdns = await Promise.all(unique.map(id => lookup(orgId, id)))
    return new Map(unique.map((id, i) => [id, fqdns[i] ?? null]))
  }
}
