import { afterEach, describe, expect, it } from 'vitest'

import { declaredStyle } from '@/testing/declaredStyle'

function sheet(css: string): void {
  const style = document.createElement('style')
  style.textContent = css
  document.head.append(style)
}

describe('declaredStyle', () => {
  afterEach(() => {
    document.head.replaceChildren()
    document.body.replaceChildren()
  })

  it('gives the value the matching rules declare, as written', () => {
    sheet('.entry { color: var(--danger) } .entry.big { color: var(--danger) }')
    const entry = document.createElement('div')
    entry.className = 'entry big'
    document.body.append(entry)

    expect(declaredStyle(entry, 'color')).toBe('var(--danger)')
    expect(declaredStyle(entry, 'margin-top')).toBe('')
  })

  it('throws rather than pick between rules that declare different values', () => {
    sheet('.icon { color: var(--icon) } .danger .icon { color: var(--danger) }')
    const entry = document.createElement('div')
    entry.className = 'danger'
    const icon = document.createElement('span')
    icon.className = 'icon'
    entry.append(icon)
    document.body.append(entry)

    expect(() => declaredStyle(icon, 'color')).toThrow(
      'color is declared var(--icon) and var(--danger)'
    )
  })
})
