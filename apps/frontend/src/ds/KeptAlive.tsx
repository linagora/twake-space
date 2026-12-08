import { Box } from '@linagora/twake-mui'
import type { HTMLAttributes, ReactElement, ReactNode, Ref } from 'react'

import { PINNED_HEADER_HEIGHT } from '@/ds/Page'

// Holds what must survive while hidden (an app's frame): hidden, it keeps its
// size and its state, out of the layout and out of reach (`inert`). Not
// `display: none`, which would size the app to nothing. `reachable` keeps it
// within reach while hidden, for a frame that floats over the page.
// Out of reach, it is also moved out of the viewport: Chrome and Safari only
// slow down the timers and rendering of a cross-origin frame outside the
// viewport, and `visibility: hidden` alone leaves it running at full speed.
const outOfViewport = { transform: 'translateX(-300vw)' }

export function KeptAlive({
  active,
  reachable = false,
  children
}: {
  active: boolean
  reachable?: boolean
  children: ReactNode
}): ReactElement {
  const hidden = !active && !reachable
  return (
    <Box
      className="u-flex u-flex-column u-flex-auto"
      aria-hidden={hidden ? true : undefined}
      inert={hidden}
      sx={
        active
          ? undefined
          : {
              position: 'absolute',
              inset: 0,
              visibility: 'hidden',
              pointerEvents: 'none',
              ...(hidden && outOfViewport)
            }
      }
    >
      {children}
    </Box>
  )
}

// The place of the frames, under the shell's content: in the flow, edge to
// edge (an app keeps its own margins), while a framed tab shows; hidden over
// the content otherwise, so the frames keep a real size. Below lg, where the
// page scrolls as a whole, it is the screen's height between the space's
// pinned header and the bottom bar: the full header above scrolls away and
// leaves the rest of the screen to the app.
export function KeptAliveStack({
  active,
  reachable = false,
  children,
  ...rest
}: {
  active: boolean
  reachable?: boolean
  children: ReactNode
  ref?: Ref<HTMLDivElement>
} & Pick<
  HTMLAttributes<HTMLDivElement>,
  'role' | 'id' | 'aria-label' | 'aria-labelledby'
>): ReactElement {
  const hidden = !active && !reachable
  return (
    <Box
      {...rest}
      className="u-flex u-flex-column u-flex-auto"
      aria-hidden={hidden ? true : undefined}
      inert={hidden}
      sx={
        active
          ? theme => ({
              position: 'relative',
              minHeight: 0,
              [theme.breakpoints.down('lg')]: {
                height: `calc(100dvh - var(--sidebarHeight, 0px) - ${String(PINNED_HEADER_HEIGHT)}px)`
              }
            })
          : {
              position: 'absolute',
              inset: 0,
              visibility: 'hidden',
              pointerEvents: 'none',
              ...(hidden && outOfViewport)
            }
      }
    >
      {children}
    </Box>
  )
}
