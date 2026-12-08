import { Counter, Gauge, type Registry } from '@prometheus-io/client'
import { count } from 'drizzle-orm'
import type { Logger } from 'pino'
import { parkedEvents } from '../../events/schema.ts'
import type { Db } from '../../infra/db.ts'
import { createServer } from '../../infra/http.ts'
import type { ConsumerStats } from '../../infra/amqp.ts'

// The metrics take no token: they get a server of their own, on a port kept
// off the public network, and are never registered on the API server.
export function createMetricsServer(deps: {
  logger: Logger
  db: Db
  consumer: ConsumerStats
  registry: Registry
}) {
  const { db, consumer, registry } = deps
  new Counter({
    name: 'twake_space_events_total',
    help: 'Messages handled, by outcome.',
    labelNames: ['outcome'],
    registers: [registry],
    collect() {
      this.reset()
      for (const [outcome, total] of consumer.outcomes) {
        this.inc({ outcome }, total)
      }
    }
  })
  new Gauge({
    name: 'twake_space_parked_events',
    help: 'Events waiting for a space or member.',
    registers: [registry],
    // A failed count keeps the last value: rejecting would fail the whole
    // scrape and drop the process metrics with it.
    async collect() {
      try {
        const [parked] = await db.select({ events: count() }).from(parkedEvents)
        this.set(parked?.events ?? 0)
      } catch (error) {
        deps.logger.warn({ err: error }, 'could not count the parked events')
      }
    }
  })
  const app = createServer({
    logger: deps.logger,
    isReady: () => Promise.resolve(true)
  })

  app.get('/metrics', async (_request, reply) =>
    reply.type(registry.contentType).send(await registry.metrics())
  )
  return app
}
