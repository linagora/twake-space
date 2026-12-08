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
// Kept with the space the frame showed, since one frame serves every space.
export interface FramedScroll {
  scrolled: (app: EmbeddedApp, spaceId: string) => boolean
  report: (app: EmbeddedApp, spaceId: string, scrolled: boolean) => void
}

const FramedScrollContext = createContext<FramedScroll | null>(null)

export function FramedScrollProvider({
  children
}: {
  children: ReactNode
}): ReactElement {
  const [apps, setApps] = useState<ReadonlyMap<EmbeddedApp, string>>(new Map())
  const report = useCallback(
    (app: EmbeddedApp, spaceId: string, scrolled: boolean) => {
      setApps(current => {
        if (scrolled ? current.get(app) === spaceId : !current.has(app)) {
          return current
        }
        const next = new Map(current)
        if (scrolled) next.set(app, spaceId)
        else next.delete(app)
        return next
      })
    },
    []
  )
  const value = useMemo<FramedScroll>(
    () => ({
      scrolled: (app, spaceId) => apps.get(app) === spaceId,
      report
    }),
    [apps, report]
  )
  return <FramedScrollContext value={value}>{children}</FramedScrollContext>
}

export function useFramedScroll(): FramedScroll {
  const value = useContext(FramedScrollContext)
  if (!value) throw new Error('useFramedScroll needs a FramedScrollProvider')
  return value
}
