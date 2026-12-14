import {
  makeFeedbackIntegration,
  type FeedbackIntegration
} from '@linagora/twake-feedback/sentry'
import * as Sentry from '@sentry/react'

import type { FeedbackLabels, FeedbackService } from '@/application/feedback'
import type { SentryConfig } from './sentryConfig'

// A new form for each opening, removed once closed or sent: the labels follow
// the language, and a menu item is gone by the time a click listener would run.
function formOpener(
  feedback: FeedbackIntegration
): (labels: FeedbackLabels) => void {
  let isOpen = false
  return labels => {
    if (isOpen) return
    isOpen = true
    let form: Awaited<ReturnType<FeedbackIntegration['createForm']>> | null =
      null
    const remove = (): void => {
      form?.removeFromDom()
      isOpen = false
    }
    feedback
      .createForm({ ...labels, onFormClose: remove, onFormSubmitted: remove })
      .then(created => {
        form = created
        created.appendToDom()
        created.open()
      })
      .catch((error: unknown) => {
        isOpen = false
        Sentry.captureException(error)
      })
  }
}

// The feedback integration is the sync one, bundled: the async one loads code
// from Sentry's CDN, which `script-src 'self'` refuses.
// Starts error reporting, and returns the service the UI talks to. Without a
// config nothing starts and there is no service. Tracing and replay stay off,
// and the user's email and name never go on an event.
export function startSentry(
  config: SentryConfig | null,
  release: string
): FeedbackService | null {
  if (!config) return null
  const feedback = config.feedback ? makeFeedbackIntegration() : null
  Sentry.init({
    dsn: config.dsn,
    environment: config.environment,
    release,
    initialScope: { tags: { app: 'twake-space' } },
    integrations: [
      Sentry.consoleLoggingIntegration({ levels: ['info', 'warn', 'error'] }),
      ...(feedback ? [feedback] : [])
    ],
    denyUrls: [/^(chrome|moz|safari(-web)?)-extension:\/\//]
  })
  return {
    enabled: feedback !== null,
    open: feedback ? formOpener(feedback) : () => undefined,
    setColorScheme: scheme => {
      feedback?.setTheme(scheme)
    },
    setSpaceTab: tab => {
      Sentry.setTag('space_tab', tab ?? undefined)
    }
  }
}
