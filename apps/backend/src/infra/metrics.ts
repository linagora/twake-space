import {
  collectDefaultMetrics,
  Histogram,
  Registry
} from '@prometheus-io/client'
import type { HttpServer } from './http.ts'

export type Metrics = ReturnType<typeof createMetrics>

export function createMetrics() {
  const registry = new Registry()
  collectDefaultMetrics({ register: registry })
  const requests = new Histogram({
    name: 'http_server_request_duration_seconds',
    help: 'API requests, by route, method and status.',
    labelNames: ['route', 'method', 'status'],
    registers: [registry]
  })
  const ldapRest = new Histogram({
    name: 'ldap_rest_request_duration_seconds',
    help: 'Directory calls to ldap-rest, by method, failed ones included.',
    labelNames: ['method'],
    registers: [registry]
  })
  return {
    registry,
    timeRequests(server: HttpServer) {
      server.addHook('onResponse', (request, reply, done) => {
        requests.observe(
          {
            // The route's pattern, not the path, so ids do not make a series each.
            route: request.routeOptions.url ?? 'unmatched',
            method: request.method,
            status: String(reply.statusCode)
          },
          reply.elapsedTime / 1000
        )
        done()
      })
    },
    timeLdapRest<
      T extends { [K in keyof T]: (...args: never[]) => Promise<unknown> }
    >(prefix: string, calls: T): T {
      const methods = calls as unknown as Record<
        string,
        (...args: unknown[]) => Promise<unknown>
      >
      return Object.fromEntries(
        Object.entries(methods).map(([name, call]) => [
          name,
          async (...args: unknown[]) => {
            const end = ldapRest.startTimer({ method: `${prefix}.${name}` })
            try {
              return await call.apply(calls, args)
            } finally {
              end()
            }
          }
        ])
      ) as unknown as T
    }
  }
}
