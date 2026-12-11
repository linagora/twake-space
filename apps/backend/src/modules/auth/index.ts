import {
  discoverIdentityProvider,
  type OidcOptions
} from '@linagora/twake-node-oidc'
import type { Db } from '../../infra/db.ts'
import type { HttpServer } from '../../infra/http.ts'
import type { Directory } from '../../infra/ldap-rest.ts'
import { apiTokenAuthenticator } from '../tokens/authenticator.ts'
import { sessionAuthenticator } from './authenticator.ts'
import type { Limiter, Limits } from './limits.ts'
import { organizationMembership } from './membership.ts'
import { registerAuth, type Authorize } from './routes.ts'
import { postgresAuthStore } from './store.ts'

export {
  DEFAULT_LIMITS,
  fixedWindows,
  perHour,
  perMinute,
  redisWindows,
  type Limit,
  type Limiter,
  type Limits
} from './limits.ts'
export type { Identity } from '@linagora/twake-node-oidc'
export type { Authorize, Caller } from './routes.ts'
export { scheduleRevocationSweep } from './store.ts'

export async function setUpAuth(
  app: HttpServer,
  deps: {
    db: Db
    oidc: OidcOptions
    directory: Directory
    newTokenChecks: number
    newTokensWaiting: number
    limiter: Limiter
    limits: Limits
  }
): Promise<Authorize> {
  const provider = await discoverIdentityProvider(deps.oidc)
  const store = postgresAuthStore(deps.db)
  const stillInOrganization = organizationMembership(deps.directory)
  return registerAuth(app, {
    oidc: {
      provider,
      store,
      authenticate: sessionAuthenticator({
        provider,
        store,
        stillInOrganization,
        newTokenChecks: deps.newTokenChecks,
        newTokensWaiting: deps.newTokensWaiting
      })
    },
    authenticateToken: apiTokenAuthenticator(deps.db, stillInOrganization),
    limiter: deps.limiter,
    limits: deps.limits
  })
}
