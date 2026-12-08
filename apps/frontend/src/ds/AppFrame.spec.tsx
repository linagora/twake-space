import { fireEvent, screen } from '@testing-library/react'
import { TWAKE_BAR_HEIGHT } from '@linagora/twake-bar'
import { useState, type ReactElement } from 'react'
import { describe, expect, it, vi } from 'vitest'

import { AppFrame, NameAvatar } from '@/ds/AppFrame'
import { KeptAliveStack } from '@/ds/KeptAlive'
import { mediaStyle } from '@/testing/phoneScreen'
import { renderWithProviders } from '@/testing/renderWithProviders'

const menu = {
  label: 'Menu',
  open: false,
  setOpen: () => undefined,
  onClosed: () => undefined
}

async function frameOf(): Promise<Element> {
  const frame = (await screen.findByText('nav')).closest('aside')?.parentElement
  if (!frame) throw new Error('no frame')
  return frame
}

async function barHeightOfFrame(): Promise<string> {
  return getComputedStyle(await frameOf()).getPropertyValue('--topBarHeight')
}

// A frame of the content, a panel beside it, and a switch that gives it the page
function Switchable({ onLoad }: { onLoad: () => void }): ReactElement {
  const [alone, setAlone] = useState(false)
  return (
    <AppFrame
      topBar={<p>bar</p>}
      sidebar={<span>nav</span>}
      menu={menu}
      aside={<p>aside</p>}
      alone={alone}
    >
      <button
        onClick={() => {
          setAlone(!alone)
        }}
      >
        switch
      </button>
      <iframe title="app" onLoad={onLoad} />
    </AppFrame>
  )
}

describe('AppFrame', () => {
  it('leaves room for the platform bar above it', async () => {
    renderWithProviders(
      <AppFrame topBar={<div />} sidebar={<span>nav</span>} menu={menu}>
        page
      </AppFrame>
    )

    expect(await barHeightOfFrame()).toBe(TWAKE_BAR_HEIGHT)
  })

  it('takes the whole window without a bar', async () => {
    renderWithProviders(
      <AppFrame sidebar={<span>nav</span>} menu={menu}>
        page
      </AppFrame>
    )

    expect(await barHeightOfFrame()).toBe('0px')
  })

  it('on a phone, holds the page to the screen while a framed app shows', async () => {
    renderWithProviders(
      <AppFrame topBar={<div />} sidebar={<span>nav</span>} menu={menu}>
        <KeptAliveStack active role="tabpanel" aria-label="Calendar">
          <iframe title="Calendar" />
        </KeptAliveStack>
      </AppFrame>
    )

    expect(mediaStyle(await frameOf(), 'height', 'max-width')).toBe(
      'calc(100dvh - var(--topBarHeight))'
    )
  })

  it('on a phone, lets the page scroll as a whole while no framed app shows', async () => {
    renderWithProviders(
      <AppFrame topBar={<div />} sidebar={<span>nav</span>} menu={menu}>
        <KeptAliveStack active={false} role="tabpanel" aria-label="Calendar">
          <iframe title="Calendar" />
        </KeptAliveStack>
      </AppFrame>
    )

    expect(mediaStyle(await frameOf(), 'height', 'max-width')).toBe('auto')
  })

  it('gives the whole page to the content alone, without loading its frames again', async () => {
    const onLoad = vi.fn()
    renderWithProviders(<Switchable onLoad={onLoad} />)
    const frame = await screen.findByTitle('app')
    onLoad.mockClear()

    fireEvent.click(screen.getByRole('button', { name: 'switch' }))

    expect(screen.queryByText('bar')).toBe(null)
    expect(screen.queryByText('nav')).toBe(null)
    // A panel opened beside the content stays
    expect(screen.getByText('aside')).toBeInTheDocument()
    expect(screen.getByTitle('app')).toBe(frame)

    fireEvent.click(screen.getByRole('button', { name: 'switch' }))

    expect(screen.getByText('bar')).toBeInTheDocument()
    expect(screen.getByText('nav')).toBeInTheDocument()
    expect(screen.getByTitle('app')).toBe(frame)
    expect(onLoad).not.toHaveBeenCalled()
  })
})

describe('NameAvatar', () => {
  it.each([
    ['QA Solo <i>A</i>', 'QI'],
    ['(Marketing) team', 'MT'],
    ['#general', 'GE'],
    ['R&D', 'RD'],
    ['!!', '!!']
  ])(
    'makes the initials of « %s » from letters and digits',
    async (name, initials) => {
      renderWithProviders(<NameAvatar name={name} size="m" />)

      expect(await screen.findByText(initials)).toBeInTheDocument()
    }
  )
})
