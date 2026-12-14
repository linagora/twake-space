import { makeFeedbackIntegration } from '@linagora/twake-feedback/sentry'
import * as Sentry from '@sentry/react'
import { describe, expect, it, vi } from 'vitest'

import { startSentry } from './sentryReporting'

vi.mock('@sentry/react', () => ({
  init: vi.fn(),
  setTag: vi.fn(),
  captureException: vi.fn(),
  consoleLoggingIntegration: vi.fn(() => ({ name: 'Console' }))
}))

const form = { appendToDom: vi.fn(), open: vi.fn(), removeFromDom: vi.fn() }
const integration = {
  name: 'Feedback',
  setTheme: vi.fn(),
  createForm: vi.fn<(options: Record<string, unknown>) => Promise<typeof form>>(
    () => Promise.resolve(form)
  )
}

vi.mock('@linagora/twake-feedback/sentry', () => ({
  makeFeedbackIntegration: vi.fn(() => integration)
}))

const formOptions = (call = 0): Record<string, unknown> =>
  integration.createForm.mock.calls[call]?.[0] ?? {}

const config = { dsn: 'https://k@errors.example.com/1', environment: 'test' }

describe('startSentry', () => {
  it('does nothing without a config', () => {
    expect(startSentry(null, '1.2.3')).toBeNull()
    expect(Sentry.init).not.toHaveBeenCalled()
  })

  it('tags events with the app and the release, without feedback', () => {
    const service = startSentry({ ...config, feedback: false }, '1.2.3')

    expect(Sentry.init).toHaveBeenCalledWith(
      expect.objectContaining({
        release: '1.2.3',
        initialScope: { tags: { app: 'twake-space' } }
      })
    )
    expect(makeFeedbackIntegration).not.toHaveBeenCalled()
    expect(service?.enabled).toBe(false)
    service?.open({})
    expect(integration.createForm).not.toHaveBeenCalled()
  })

  it('adds the shared feedback integration and opens its form', async () => {
    const service = startSentry({ ...config, feedback: true }, '1.2.3')

    expect(makeFeedbackIntegration).toHaveBeenCalledOnce()
    const init = vi.mocked(Sentry.init).mock.calls[0]?.[0]
    expect(init?.integrations).toHaveLength(2)
    expect(init?.integrations).toContain(integration)
    expect(service?.enabled).toBe(true)

    service?.open({ formTitle: 'Send feedback' })

    expect(formOptions()).toMatchObject({ formTitle: 'Send feedback' })
    await vi.waitFor(() => {
      expect(form.open).toHaveBeenCalledOnce()
    })
    expect(form.appendToDom).toHaveBeenCalledOnce()
  })

  it('opens one form at a time, and a new one once it is closed', async () => {
    const service = startSentry({ ...config, feedback: true }, '1.2.3')

    service?.open({})
    service?.open({})
    expect(integration.createForm).toHaveBeenCalledOnce()
    await vi.waitFor(() => {
      expect(form.open).toHaveBeenCalledOnce()
    })

    const close = formOptions().onFormClose as () => void
    close()
    expect(form.removeFromDom).toHaveBeenCalledOnce()

    service?.open({})
    expect(integration.createForm).toHaveBeenCalledTimes(2)
  })

  it('reports a form that fails to open, and opens a new one on the next click', async () => {
    const service = startSentry({ ...config, feedback: true }, '1.2.3')
    form.open.mockImplementationOnce(() => {
      throw new Error('render failed')
    })

    service?.open({})
    await vi.waitFor(() => {
      expect(Sentry.captureException).toHaveBeenCalledOnce()
    })

    service?.open({})
    expect(integration.createForm).toHaveBeenCalledTimes(2)
  })

  it('passes the color scheme of the app to the form', () => {
    const service = startSentry({ ...config, feedback: true }, '1.2.3')

    service?.setColorScheme('dark')

    expect(integration.setTheme).toHaveBeenCalledWith('dark')
  })

  it('tags the open space tab and clears it', () => {
    const service = startSentry({ ...config, feedback: false }, '1.2.3')

    service?.setSpaceTab('mail')
    service?.setSpaceTab(null)

    expect(Sentry.setTag).toHaveBeenNthCalledWith(1, 'space_tab', 'mail')
    expect(Sentry.setTag).toHaveBeenNthCalledWith(2, 'space_tab', undefined)
  })
})
