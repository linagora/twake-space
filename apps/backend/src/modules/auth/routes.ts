import type { Identity, Oidc } from '@linagora/twake-node-oidc'
import { bearerToken, registerOidc } from '@linagora/twake-node-oidc/fastify'
import type { FastifyReply, FastifyRequest } from 'fastify'
import type { HttpServer } from '../../infra/http.ts'
import {
  API_TOKEN_PREFIX,
  type Scope,
  type TokenCaller
} from '../tokens/authenticator.ts'
import {
  DEFAULT_LIMITS,
  fixedWindows,
  type Limiter,
  type Limits
} from './limits.ts'

export type SessionCaller = Identity & {
  kind: 'session'
  organizationId: string
}
export type Caller = SessionCaller | TokenCaller

declare module 'fastify' {
  interface FastifyRequest {
    caller: Caller | null
  }
}

function unauthorized(reply: FastifyReply, error: string | null) {
  return reply
    .code(401)
    .header('www-authenticate', error ? `Bearer error="${error}"` : 'Bearer')
    .send({ error: 'unauthorized' })
}

type PreHandler = (
  request: FastifyRequest,
  reply: FastifyReply
) => Promise<FastifyReply | undefined>

// With a scope, API tokens holding it are let in too, and every token with
// 'any'; without, only sessions.
export type Authorize = (scope?: Scope | 'any') => PreHandler

export function registerAuth(
  app: HttpServer,
  deps: {
    oidc: Oidc
    authenticateToken: (token: string) => Promise<TokenCaller | null>
    limiter?: Limiter
    limits?: Limits
  }
): Authorize {
  const limiter = deps.limiter ?? fixedWindows()
  const limits = deps.limits ?? DEFAULT_LIMITS
  app.decorateRequest('caller', null)
  const requireIdentity = registerOidc(app, deps.oidc)

  const authorize: Authorize = scope => async (request, reply) => {
    const token = bearerToken(request)
    let identity: Identity | TokenCaller | null
    if (token?.startsWith(API_TOKEN_PREFIX)) {
      try {
        identity = await deps.authenticateToken(token)
      } catch (error) {
        request.log.error({ err: error }, 'access token check failed')
        return reply.code(503).send({ error: 'unavailable' })
      }
      if (!identity) return unauthorized(reply, 'invalid_token')
    } else {
      await requireIdentity(request, reply)
      if (!request.identity) return reply
      identity = request.identity
    }

    if ('kind' in identity) {
      if (!scope || (scope !== 'any' && !identity.scopes.includes(scope))) {
        return reply
          .code(403)
          .header(
            'www-authenticate',
            `Bearer error="insufficient_scope"${scope ? `, scope="${scope}"` : ''}`
          )
          .send({ error: 'insufficient_scope' })
      }
      request.caller = identity
    } else {
      const { organizationId } = identity
      if (!organizationId) return reply.code(403).send({ error: 'forbidden' })
      request.caller = { ...identity, kind: 'session', organizationId }
    }

    const caller = request.caller
    const who =
      caller.kind === 'session'
        ? `user:${caller.userId}`
        : `token:${caller.tokenId}`
    const name = request.routeOptions.config.limit ?? 'any'
    const waitMs = await limiter(`${who} ${name}`, limits[name])
    if (waitMs === 0) return
    request.log.warn({ caller: who, limit: name }, 'rate limited')
    return reply
      .code(429)
      .header('retry-after', Math.ceil(waitMs / 1000))
      .send({ error: 'rate_limited' })
  }

  return authorize
}
