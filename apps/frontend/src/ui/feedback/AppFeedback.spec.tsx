import type { TwakeBarProps } from '@linagora/twake-bar'
import { cleanup, screen, waitFor, within } from '@testing-library/react'
import type { ReactElement, ReactNode } from 'react'
import { describe, expect, it, vi } from 'vitest'

import type { FeedbackService } from '@/application/feedback'
import type { Space } from '@/application/spaces'
import { fakeSession, fakeUser } from '@/testing/fakeSession'
import { fakeSpaces } from '@/testing/fakeSpaces'
import { renderRoute } from '@/testing/renderWithProviders'

vi.mock('@linagora/twake-sdk', () => ({
  createSdk: () => ({ status: 'ready' })
}))

vi.mock('@linagora/twake-bar', () => ({
  TWAKE_BAR_HEIGHT: '3rem',
  SdkProvider: ({ children }: { children: ReactNode }): ReactNode => children,
  TwakeBar: ({ slots }: TwakeBarProps): ReactElement => (
    <header role="banner">{slots?.right}</header>
  )
}))

const withBar = () => fakeSession(() => Promise.resolve(fakeUser('id-token')))

function fakeFeedback(enabled = true): FeedbackService & {
  detach: ReturnType<typeof vi.fn>
} {
  const detach = vi.fn()
  return {
    enabled,
    attach: vi.fn(() => detach),
    setColorScheme: vi.fn(),
    setSpaceTab: vi.fn(),
    detach
  }
}

const space: Space = {
  id: 'a1',
  name: 'Roadmap',
  role: 'editor',
  createdAt: new Date().toISOString(),
  color: null,
  description: '',
  pinnedAt: null,
  openedAt: null,
  manages: false,
  apps: ['chat', 'tasks', 'drive', 'mail', 'calendar'],
  chat: false,
  mail: true,
  homeserverUrl: null,
  chatUrl: null,
  banner: null,
  members: [],
  groups: [],
  resources: []
}

describe('feedback button', () => {
  it('is in the platform bar, attached with translated labels, and detached with it', async () => {
    const feedback = fakeFeedback()
    renderRoute('/', { feedback, lang: 'fr', session: withBar() })

    const bar = within(await screen.findByRole('banner'))
    expect(bar.getByTestId('twake-feedback-button')).toBeInTheDocument()
    expect(feedback.setColorScheme).toHaveBeenCalled()
    await waitFor(() => {
      expect(feedback.attach).toHaveBeenLastCalledWith(
        expect.any(HTMLElement),
        expect.objectContaining<Record<string, string>>({
          formTitle: 'Donner un avis'
        })
      )
    })

    cleanup()
    expect(feedback.detach).toHaveBeenCalled()
  })

  it('shows nothing without a feedback service', async () => {
    renderRoute('/', { session: withBar() })
    await screen.findByRole('banner')

    expect(screen.queryByTestId('twake-feedback-button')).toBeNull()
  })

  it('shows nothing when feedback is off', async () => {
    const feedback = fakeFeedback(false)
    renderRoute('/', { feedback, session: withBar() })
    await screen.findByRole('banner')

    expect(screen.queryByTestId('twake-feedback-button')).toBeNull()
    expect(feedback.attach).not.toHaveBeenCalled()
  })

  it('tags the open space tab and clears it on leaving', async () => {
    const feedback = fakeFeedback()
    const spaces = fakeSpaces()
    vi.mocked(spaces.get).mockResolvedValue(space)
    const { unmount } = renderRoute('/spaces/a1/feed', { feedback, spaces })
    await screen.findByRole('tab', { name: 'Feed' })

    await waitFor(() => {
      expect(feedback.setSpaceTab).toHaveBeenCalledWith('feed')
    })

    unmount()
    expect(feedback.setSpaceTab).toHaveBeenLastCalledWith(null)
  })
})
