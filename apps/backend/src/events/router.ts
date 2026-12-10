import type { Logger } from 'pino'
import { z } from 'zod'
import { postgresRefusal, type Tx } from '../infra/db.ts'
import type { Deduplicator, EventKey } from './dedupe.ts'
import {
  ACTIVITY_EXCHANGE,
  parseCloudEvent,
  parsePlatformEvent,
  type CloudEvent,
  type ParseResult,
  type PlatformEvent
} from './envelope.ts'

export type Handler<E> = (event: E, tx: Tx, log: Logger) => Promise<void>

// Thrown by a handler for an event it can never process, so it is acknowledged
// and dropped.
export class MalformedEventError extends Error {}

// Thrown by a handler for a well-formed event that contradicts the copy; kept on
// the dead letter queue for someone to look at.
export class RejectedEventError extends Error {}

// Thrown for an event about a space or member the copy doesn't hold yet: the
// platform event that brings it may only be late.
export class NotYetKnownError extends Error {}

export type Park = (
  message: IncomingMessage,
  key: EventKey,
  reason: string
) => Promise<void>

export type DeadLetter = (
  message: IncomingMessage,
  reason: string
) => Promise<void>

export function parseOrDrop<T extends z.ZodType>(
  schema: T,
  value: unknown,
  label: string
): z.output<T> {
  const result = schema.safeParse(value)
  if (!result.success) {
    throw new MalformedEventError(`${label}: ${z.prettifyError(result.error)}`)
  }
  return result.data
}

export interface Routes {
  activity: {
    get(type: string, event: CloudEvent): Handler<CloudEvent> | undefined
  }
  platform: { get(key: string): Handler<PlatformEvent> | undefined }
}

export interface IncomingMessage {
  exchange: string
  routingKey: string
  messageId?: string
  body: unknown
}

export type Outcome =
  'processed' | 'duplicate' | 'unrouted' | 'malformed' | 'rejected' | 'parked'

export function createMessageHandler(deps: {
  routes: Routes
  dedupe: Deduplicator
  park: Park
  logger: Logger
}) {
  const { routes, dedupe, park, logger } = deps

  async function dispatch<E>(
    message: IncomingMessage,
    parsed: ParseResult<E>,
    route: (event: E) => {
      key: string
      handler: Handler<E> | undefined
      dedupeKey: EventKey
    }
  ): Promise<Outcome> {
    const context = {
      exchange: message.exchange,
      routingKey: message.routingKey
    }
    // Other services publish their own messages on the activity exchange, and
    // the activity queue binds every key.
    if (
      !parsed.ok &&
      message.exchange === ACTIVITY_EXCHANGE &&
      !message.routingKey.startsWith('com.twake.')
    ) {
      logger.debug(context, 'no handler for event')
      return 'unrouted'
    }
    if (!parsed.ok) {
      logger.error(
        { ...context, error: parsed.error },
        'dropping malformed event'
      )
      return 'malformed'
    }
    const { key, handler, dedupeKey } = route(parsed.event)
    if (!handler) {
      logger.debug({ ...context, key }, 'no handler for event')
      return 'unrouted'
    }
    let processed: boolean
    try {
      processed = await dedupe.once(dedupeKey, tx =>
        handler(parsed.event, tx, logger.child({ ...context, key }))
      )
    } catch (caught) {
      let error = caught
      if (error instanceof NotYetKnownError) {
        try {
          await park(message, dedupeKey, error.message)
          logger.info(
            { ...context, key, ...dedupeKey, reason: error.message },
            'event parked'
          )
          return 'parked'
        } catch (parkError) {
          error = parkError
        }
      }
      const reason =
        error instanceof RejectedEventError
          ? error.message
          : postgresRefusal(error)
      if (reason) {
        logger.warn({ ...context, key, ...dedupeKey, reason }, 'event rejected')
        return 'rejected'
      }
      if (!(error instanceof MalformedEventError)) throw error
      logger.error(
        { ...context, key, ...dedupeKey, error: error.message },
        'dropping malformed event'
      )
      return 'malformed'
    }
    logger.info(
      { ...context, key, ...dedupeKey, duplicate: !processed },
      'event handled'
    )
    return processed ? 'processed' : 'duplicate'
  }

  return (message: IncomingMessage): Promise<Outcome> =>
    message.exchange === ACTIVITY_EXCHANGE
      ? dispatch(message, parseCloudEvent(message.body), event => ({
          key: event.type,
          handler: routes.activity.get(event.type, event),
          dedupeKey: { source: event.source, id: event.id }
        }))
      : dispatch(message, parsePlatformEvent(message), event => ({
          key: event.routingKey,
          handler: routes.platform.get(event.routingKey),
          dedupeKey: { source: 'amqp', id: event.messageId }
        }))
}
