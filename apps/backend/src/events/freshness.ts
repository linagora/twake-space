import { sql } from 'drizzle-orm'
import type { Tx } from '../infra/db.ts'
import { RejectedEventError } from './router.ts'
import { lastChanges } from './schema.ts'

const CLOCK_SKEW_MS = 60_000

// A time ahead of the clock would hold back every change made until then.
export function refuseAhead(at: Date | undefined) {
  if (at !== undefined && at.getTime() > Date.now() + CLOCK_SKEW_MS) {
    throw new RejectedEventError(
      `dated ${at.toISOString()}, ahead of the clock`
    )
  }
}

// An email can be given to a new user later, so its marker only holds back older events.
export const deletedUserKey = (uuid: string) => `user:${uuid}:deleted`
export const deletedEmailKey = (email: string) => `email:${email}:deleted`

// An event without a time cannot be ordered, so it changes every object.
export async function fresh(
  tx: Tx,
  at: Date | undefined,
  objects: string[]
): Promise<Set<string>> {
  refuseAhead(at)
  const unique = [...new Set(objects)]
  if (at === undefined || unique.length === 0) return new Set(unique)
  const accepted = await tx
    .insert(lastChanges)
    .values(unique.map(object => ({ object, at })))
    .onConflictDoUpdate({
      target: lastChanges.object,
      set: { at: sql`excluded.at` },
      setWhere: sql`${lastChanges.at} <= excluded.at`
    })
    .returning({ object: lastChanges.object })
  return new Set(accepted.map(row => row.object))
}
