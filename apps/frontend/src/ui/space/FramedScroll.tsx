import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactElement,
  type ReactNode
} from 'react'

import type { EmbeddedApp } from '@/application/embeddedApps'

// Whether the content of each framed app left its top, as the app reports it
// (`twake-embed:scroll`): it scrolls inside its frame, where the page cannot
// see it. On a phone the space folds its header while the app shown has.
export interface FramedScroll {
  scrolled: (app: EmbeddedApp) => boolean
  report: (app: EmbeddedApp, scrolled: boolean) => void
}

const FramedScrollContext = createContext<FramedScroll | null>(null)

export function FramedScrollProvider({
  children
}: {
  children: ReactNode
}): ReactElement {
  const [apps, setApps] = useState<ReadonlySet<EmbeddedApp>>(new Set())
  const report = useCallback((app: EmbeddedApp, scrolled: boolean) => {
    setApps(current => {
      if (current.has(app) === scrolled) return current
      const next = new Set(current)
      if (scrolled) next.add(app)
      else next.delete(app)
      return next
    })
  }, [])
  const value = useMemo<FramedScroll>(
    () => ({ scrolled: app => apps.has(app), report }),
    [apps, report]
  )
  return <FramedScrollContext value={value}>{children}</FramedScrollContext>
}

export function useFramedScroll(): FramedScroll {
  const value = useContext(FramedScrollContext)
  if (!value) throw new Error('useFramedScroll needs a FramedScrollProvider')
  return value
}
