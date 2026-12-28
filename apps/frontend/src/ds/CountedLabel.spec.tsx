import { Stack } from '@linagora/twake-mui'
import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { CountedLabel } from '@/ds/CountedLabel'
import { declaredStyle } from '@/testing/declaredStyle'
import { renderWithProviders } from '@/testing/renderWithProviders'

describe('CountedLabel', () => {
  it('lays the label and its count out in a row of their own, whatever holds them', async () => {
    renderWithProviders(
      <Stack>
        <CountedLabel label="Chat" count="3" />
      </Stack>
    )

    const row = (await screen.findByText('Chat')).parentElement
    expect(row).toHaveTextContent('Chat3')
    expect(declaredStyle(row as Element, 'display')).toBe('inline-flex')
    expect(declaredStyle(row as Element, 'align-items')).toBe('flex-start')
  })

  it('shows no badge without a count', async () => {
    renderWithProviders(<CountedLabel label="Chat" count={null} />)

    expect(await screen.findByText('Chat')).toBeInTheDocument()
    expect(document.querySelector('.MuiBadge-root')).toBe(null)
  })
})
