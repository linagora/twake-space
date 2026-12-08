import { and, eq } from 'drizzle-orm'
import { fresh } from '../../events/freshness.ts'
import type { Db } from '../../infra/db.ts'
import type { Directory, OrganizationRole } from '../../infra/ldap-rest.ts'
import { organizationMembers } from './schema.ts'

// Read from ldap-rest every time: the copy only hears of a promotion, a
// demotion or a departure through the platform's events, and a lost or forged
// one would leave the wrong person in charge. The answer refreshes the copy,
// and is newer than any event already sent about it.
export async function liveOrganizationRole(
  db: Db,
  directory: Pick<Directory, 'organizationRole'>,
  { organizationId, userId }: { organizationId: string; userId: string | null }
): Promise<OrganizationRole | undefined> {
  if (userId === null) return undefined
  const live = await directory.organizationRole(organizationId, userId)
  await db.transaction(async tx => {
    await fresh(tx, new Date(), [
      `organization:${organizationId}:member:${userId}`
    ])
    // Not deleted: ldap-rest also answers nothing for a role this service
    // does not know, and the row still maps the person's email. The departure
    // event removes it.
    if (!live) {
      await tx
        .update(organizationMembers)
        .set({ role: 'member' })
        .where(
          and(
            eq(organizationMembers.organizationId, organizationId),
            eq(organizationMembers.userId, userId)
          )
        )
      return
    }
    await tx
      .insert(organizationMembers)
      .values({ organizationId, userId, ...live })
      .onConflictDoUpdate({
        target: [
          organizationMembers.organizationId,
          organizationMembers.userId
        ],
        set: live
      })
  })
  return live?.role
}

const READ_REFRESH_TTL_MS = 60_000

export type RefreshForReads = (
  caller: { organizationId: string; userId: string | null },
  onError: (error: unknown) => void
) => Promise<void>

// The menus of a read can do without a fresh role, so a read refreshes the
// copy at most once a minute per person. Only the first read of a person, or
// the first after two idle minutes, waits for ldap-rest, as an account created
// with its role sends no event; later refreshes run behind the response.
export function refreshForReads(
  db: Db,
  directory: Pick<Directory, 'organizationRole'>,
  now: () => number = Date.now
): RefreshForReads {
  // Promises, so concurrent reads of one person share one ldap-rest call.
  const refreshed = new Map<
    string,
    { done: Promise<void>; until: number; first: boolean }
  >()
  let nextSweep = 0
  return (caller, onError) => {
    if (caller.userId === null) return Promise.resolve()
    const at = now()
    if (at >= nextSweep) {
      nextSweep = at + READ_REFRESH_TTL_MS
      for (const [key, entry] of refreshed) {
        if (entry.until + READ_REFRESH_TTL_MS <= at) refreshed.delete(key)
      }
    }
    const key = `${caller.organizationId}|${caller.userId}`
    const known = refreshed.get(key)
    if (known && known.until > at) {
      return known.first ? known.done.catch(onError) : Promise.resolve()
    }
    const done = liveOrganizationRole(db, directory, caller).then(() => {})
    const entry = { done, until: at + READ_REFRESH_TTL_MS, first: !known }
    refreshed.set(key, entry)
    // A failed refresh is retried by the next read, behind its response.
    const reported = done.catch((error: unknown) => {
      entry.until = 0
      onError(error)
    })
    return known ? Promise.resolve() : reported
  }
}
