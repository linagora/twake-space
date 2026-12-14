import { SdkProvider, TwakeBar } from '@linagora/twake-bar'
import { createContext, type ReactElement } from 'react'

import spaceTextIcon from '@/assets/space-text.svg'
import spaceIcon from '@/assets/space.svg'
import { BarSearch } from '@/ds/Page'
import { useFeedbackHelpItems } from '@/ui/feedback/useFeedbackHelpItems'
import { useI18n } from '@/ui/i18n/useI18n'
import { useSession } from '@/ui/session/SessionGate'

// The bar's place for a page's search, null while the bar is not shown
export const BarSearchSlot = createContext<HTMLElement | null>(null)

/**
 * The platform top bar: home, the other apps and the account. Shown once the
 * SSO named the user's platform, which exchanges the id token for its own.
 */
export function PlatformBar({
  searchSlot
}: {
  searchSlot: (el: HTMLElement | null) => void
}): ReactElement | null {
  const { t } = useI18n()
  const { sdk, signOut } = useSession()
  const helpItems = useFeedbackHelpItems()
  if (!sdk) return null

  return (
    <SdkProvider client={sdk}>
      <TwakeBar
        app={{
          slug: 'space',
          name: t('app.name'),
          icon: new URL(spaceIcon, window.location.origin).href,
          textIcon: new URL(spaceTextIcon, window.location.origin).href
        }}
        onLogOut={() => void signOut()}
        slots={{ search: <BarSearch ref={searchSlot} /> }}
        helpItems={helpItems}
        fallback={{ userMenu: false }}
      />
    </SdkProvider>
  )
}
