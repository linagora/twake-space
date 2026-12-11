import type { AuthStore } from '@linagora/twake-node-oidc'
import { eq, inArray, lt, sql } from 'drizzle-orm'
import type { Logger } from 'pino'
import type { Db } from '../../infra/db.ts'
import { tellRevoked } from '../live/notify.ts'
import { oidcRevokedSessions } from './schema.ts'

// Not the library's drizzleAuthStore: each replica closes the session's live
// streams on revoke, and the check every request runs is a prepared statement.
export function postgresAuthStore(db: Db): AuthStore {
  // Every request with a session runs it: drizzle builds its SQL once.
  const revoked = db
    .select({ sid: oidcRevokedSessions.sid })
    .from(oidcRevokedSessions)
    .where(eq(oidcRevokedSessions.sid, sql.placeholder('sid')))
    .limit(1)
    .prepare('oidc_session_revoked')
  return {
    async isRevoked(sessionId) {
      const rows = await revoked.execute({ sid: sessionId })
      return rows.length > 0
    },

    async revoke(sessionId, until) {
      await db.transaction(async tx => {
        await tx
          .delete(oidcRevokedSessions)
          .where(lt(oidcRevokedSessions.expiresAt, new Date()))
        await tx
          .insert(oidcRevokedSessions)
          .values({ sid: sessionId, expiresAt: until })
          .onConflictDoNothing()
        // Every replica closes the streams it holds for the session.
        tellRevoked(tx, sessionId)
      })
    }
  }
}

const SWEEP_EVERY_MS = 60_000

// A replica misses a revocation sent while it was disconnected from RabbitMQ,
// or by a replica of another version.
export function scheduleRevocationSweep(
  db: Db,
  streams: { sessions: () => string[]; closeSession: (id: string) => void },
  logger: Logger
): () => void {
  const sweep = async () => {
    const open = streams.sessions()
    if (open.length === 0) return
    const revoked = await db
      .select({ sid: oidcRevokedSessions.sid })
      .from(oidcRevokedSessions)
      .where(inArray(oidcRevokedSessions.sid, open))
    for (const { sid } of revoked) streams.closeSession(sid)
  }
  const timer = setInterval(() => {
    sweep().catch((error: unknown) => {
      logger.error({ err: error }, 'revocation sweep failed')
    })
  }, SWEEP_EVERY_MS)
  return () => {
    clearInterval(timer)
  }
}
