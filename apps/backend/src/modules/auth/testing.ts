import type { Identity } from '@linagora/twake-node-oidc'
import {
  fakeOidc,
  anIdentity as libraryIdentity
} from '@linagora/twake-node-oidc/testing'
import type { HttpServer } from '../../infra/http.ts'
import type { TokenCaller } from '../tokens/authenticator.ts'
import { registerAuth, type Authorize } from './routes.ts'

export function fakeAuth(
  app: HttpServer,
  identityOf: (token: string) => Identity | null,
  tokenOf: (token: string) => TokenCaller | null = () => null
): Authorize {
  return registerAuth(app, {
    oidc: fakeOidc(identityOf),
    authenticateToken: token => Promise.resolve(tokenOf(token))
  })
}

export function anIdentity(overrides: Partial<Identity> = {}): Identity {
  return libraryIdentity({
    userId: '8f14e45f-ceea-467a-9575-1d1c2b0c4b2e',
    ...overrides
  })
}

export function aTokenCaller(
  overrides: Partial<TokenCaller> = {}
): TokenCaller {
  return {
    kind: 'token',
    tokenId: '5f2b1c3d-4e6f-4a8b-9c0d-1e2f3a4b5c6d',
    name: 'release bot',
    organizationId: 'org-1',
    userId: '8f14e45f-ceea-467a-9575-1d1c2b0c4b2e',
    technical: false,
    role: null,
    scopes: ['space:read'],
    spaceIds: null,
    expiresAt: null,
    ...overrides
  }
}
