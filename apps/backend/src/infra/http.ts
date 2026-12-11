import { genReqId } from '@linagora/twake-node-telemetry'
import Fastify, {
  LogController,
  type FastifyInstance,
  type FastifyReply,
  type FastifyRequest,
  type RawServerDefault
} from 'fastify'
import type { Logger } from 'pino'

// The query string can carry search terms and the links people share.
const pathOf = (request: FastifyRequest) => request.url.replace(/\?.*/s, '')

// Each pino line pays the logger's wildcard redaction, so a request is logged
// once, when it completes (#630).
class AccessLogController extends LogController {
  override incomingRequest() {}

  override requestCompleted(
    error: Error | null | undefined,
    request: FastifyRequest,
    reply: FastifyReply
  ) {
    if (this.isLogDisabled(request)) return
    const line = { req: request, res: reply, responseTime: reply.elapsedTime }
    if (error) reply.log.error({ ...line, err: error }, 'request errored')
    else reply.log.info(line, 'request completed')
  }

  override routeNotFound(request: FastifyRequest) {
    if (this.isLogDisabled(request)) return
    request.log.info(`Route ${request.method}:${pathOf(request)} not found`)
  }
}

export function createServer(deps: {
  logger: Logger
  isReady: () => Promise<boolean>
  isAlive?: () => boolean
}): FastifyInstance {
  const app = Fastify<RawServerDefault>({
    loggerInstance: deps.logger.child(
      {},
      {
        serializers: {
          req: (request: FastifyRequest) => ({
            method: request.method,
            url: pathOf(request),
            host: request.host,
            remoteAddress: request.ip
          })
        }
      }
    ),
    logController: new AccessLogController({
      disableRequestLogging: request => request.url.startsWith('/health/')
    }),
    genReqId
  })

  app.setErrorHandler((error: { statusCode?: number }, request, reply) => {
    const status = error.statusCode ?? 500
    if (status < 500) return reply.send(error)
    request.log.error({ err: error }, 'request failed')
    return reply.code(500).send({ error: 'internal' })
  })

  app.get('/health/live', (_request, reply) => {
    const alive = deps.isAlive?.() ?? true
    return reply
      .code(alive ? 200 : 503)
      .send({ status: alive ? 'ok' : 'unavailable' })
  })

  app.get('/health/ready', async (_request, reply) => {
    const ready = await deps.isReady().catch(() => false)
    return reply
      .code(ready ? 200 : 503)
      .send({ status: ready ? 'ok' : 'unavailable' })
  })

  return app
}

export type HttpServer = ReturnType<typeof createServer>
