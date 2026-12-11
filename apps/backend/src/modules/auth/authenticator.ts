import { createHash } from 'node:crypto'
import {
  createAuthenticator,
  type Authenticate,
  type AuthenticatorOptions
} from '@linagora/twake-node-oidc'
import type { StillInOrganization } from './membership.ts'

export const NEW_TOKEN_CHECKS = 10
export const NEW_TOKENS_WAITING = 100

export function sha256(value: string): string {
  return createHash('sha256').update(value).digest('base64url')
}

export function sessionAuthenticator(
  options: AuthenticatorOptions & { stillInOrganization: StillInOrganization }
): Authenticate {
  const authenticate = createAuthenticator(options)
  return async accessToken => {
    const identity = await authenticate(accessToken)
    // The org_id claim stays in the token until it expires.
    if (
      identity?.organizationId &&
      !(await options.stillInOrganization(
        identity.organizationId,
        identity.userId,
        false
      ))
    ) {
      return null
    }
    return identity
  }
}
