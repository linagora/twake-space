import { afterEach } from 'vitest'

import { resetScreen } from './phoneScreen'

// jsdom lays nothing out, so it has no scrolling to do.
Element.prototype.scrollIntoView = () => undefined
window.scrollTo = () => undefined

// Nor any resizing, which the bottom sheet's spring measures.
globalThis.ResizeObserver = class {
  observe = () => undefined
  unobserve = () => undefined
  disconnect = () => undefined
}

afterEach(resetScreen)
