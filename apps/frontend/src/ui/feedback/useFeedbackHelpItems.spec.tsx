import type { TwakeBarProps } from '@linagora/twake-bar'
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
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
  TwakeBar: ({ helpItems = [] }: TwakeBarProps): ReactElement => (
    <header role="banner">
      {helpItems.map(item => (
        <button
          key={item.label}
          type="button"
          data-testid={item['data-testid']}
          onClick={item.onClick}
        >
          {item.label}
        </button>
      ))}
    </header>
  )
}))

const withBar = () => fakeSession(() => Promise.resolve(fakeUser('id-token')))

function fakeFeedback(enabled = true): FeedbackService {
  return {
    enabled,
    open: vi.fn(),
    setColorScheme: vi.fn(),
    setSpaceTab: vi.fn()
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

describe('feedback in the help menu', () => {
  it('opens the form with translated labels', async () => {
    const feedback = fakeFeedback()
    renderRoute('/', { feedback, lang: 'fr', session: withBar() })

    const bar = within(await screen.findByRole('banner'))
    fireEvent.click(bar.getByRole('button', { name: 'Donnez-nous votre avis' }))

    expect(feedback.open).toHaveBeenCalledWith(
      expect.objectContaining<Record<string, string>>({
        formTitle: 'Donner un avis'
      })
    )
    await waitFor(() => {
      expect(feedback.setColorScheme).toHaveBeenCalled()
    })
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
    expect(feedback.setColorScheme).not.toHaveBeenCalled()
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
