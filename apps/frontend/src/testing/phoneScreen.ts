import { vi } from 'vitest'

interface ScreenSize {
  width: number
  height: number
}

interface ScreenEnvironment {
  getScreenSize: (window: unknown) => ScreenSize
}

// jsdom applies CSS media queries and answers `matchMedia` for one screen of
// 1024 × 768, lg and up to the theme, and has no option to change it. A
// browser has its own viewport, and no Node modules.
// shortcut: reaches into jsdom's own module; check it on each jsdom upgrade.
const jsdomScreen = navigator.userAgent.includes('jsdom')
  ? (process.getBuiltinModule('node:module').createRequire(import.meta.url)(
      'jsdom/lib/jsdom/living/window/environment.js'
    ) as ScreenEnvironment)
  : null
const desktopScreen = jsdomScreen?.getScreenSize

// A phone: under jsdom the stylesheets apply their rules below lg, and every
// max-width query matches, so the shell keeps its navigation in a menu.
// `window.screen` keeps 1024 × 768, read once by jsdom; the app never reads it.
export function stubPhoneScreen(): void {
  if (jsdomScreen) {
    jsdomScreen.getScreenSize = (): ScreenSize => ({ width: 414, height: 896 })
  }
  stubMediaQueries(query => query.includes('max-width'))
}

// Back to the desktop screen, after each test.
export function resetScreen(): void {
  if (jsdomScreen && desktopScreen) jsdomScreen.getScreenSize = desktopScreen
}

export function stubTouchScreen(): void {
  stubMediaQueries(query => query === '(pointer: coarse)')
}

// The value the rules below lg (`max-width`) or from lg up (`min-width`) give
// the element, whatever the screen.
export function mediaStyle(
  element: Element,
  property: string,
  media: 'max-width' | 'min-width'
): string {
  let value = ''
  for (const sheet of Array.from(document.styleSheets)) {
    for (const rule of Array.from(sheet.cssRules)) {
      if (!(rule instanceof CSSMediaRule)) continue
      if (!rule.conditionText.includes(media)) continue
      for (const inner of Array.from(rule.cssRules)) {
        if (
          inner instanceof CSSStyleRule &&
          element.matches(inner.selectorText) &&
          inner.style.getPropertyValue(property)
        ) {
          value = inner.style.getPropertyValue(property)
        }
      }
    }
  }
  return value
}

function stubMediaQueries(matches: (query: string) => boolean): void {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: matches(query),
    media: query,
    addListener: () => undefined,
    removeListener: () => undefined,
    addEventListener: () => undefined,
    removeEventListener: () => undefined
  }))
}
