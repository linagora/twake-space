import { pino } from 'pino'
import { expect, it } from 'vitest'
import { createServer } from './http.ts'
import { createMetrics } from './metrics.ts'

it("exports the process's event loop lag, GC pauses and heap", async () => {
  const { registry } = createMetrics()

  const text = await registry.metrics()

  expect(text).toContain('nodejs_eventloop_lag_p99_seconds')
  expect(text).toContain('# TYPE nodejs_gc_duration_seconds histogram')
  expect(text).toContain('nodejs_heap_size_used_bytes')
})

it('times API requests by route pattern, method and status', async () => {
  const metrics = createMetrics()
  const app = createServer({
    logger: pino({ level: 'silent' }),
    isReady: () => Promise.resolve(true)
  })
  metrics.timeRequests(app)
  app.get('/spaces/:spaceId', () => 'ok')

  await app.inject({ method: 'GET', url: '/spaces/s-1?q=x' })
  await app.inject({ method: 'GET', url: '/nowhere' })

  const text = await metrics.registry.metrics()
  expect(text).toContain(
    'http_server_request_duration_seconds_count{route="/spaces/:spaceId",method="GET",status="200"} 1'
  )
  expect(text).toContain(
    'http_server_request_duration_seconds_count{route="unmatched",method="GET",status="404"} 1'
  )
})

it('times each ldap-rest call by method, failed ones included', async () => {
  const metrics = createMetrics()
  const directory = metrics.timeLdapRest('directory', {
    organizationOf: (email: string) => Promise.resolve(`org-of-${email}`),
    organization: () => Promise.reject(new Error('ldap-rest down'))
  })

  await expect(directory.organizationOf('a@b')).resolves.toBe('org-of-a@b')
  await expect(directory.organization()).rejects.toThrow('ldap-rest down')

  const text = await metrics.registry.metrics()
  expect(text).toContain(
    'ldap_rest_request_duration_seconds_count{method="directory.organizationOf"} 1'
  )
  expect(text).toContain(
    'ldap_rest_request_duration_seconds_count{method="directory.organization"} 1'
  )
})
