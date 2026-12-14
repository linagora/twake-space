import type { TwakeBarHelpItem } from '@linagora/twake-bar'
import { getFeedbackLabels } from '@linagora/twake-feedback'
import { useColorScheme } from '@linagora/twake-mui'
import { useEffect } from 'react'

import { useI18n } from '@/ui/i18n/useI18n'
import { useServices } from '@/ui/services/Services'

export function useFeedbackHelpItems(): TwakeBarHelpItem[] {
  const { feedback } = useServices()
  const { t, lang } = useI18n()
  const { colorScheme = 'system' } = useColorScheme()
  const enabled = feedback?.enabled === true
  useEffect(() => {
    if (enabled) feedback.setColorScheme(colorScheme)
  }, [enabled, feedback, colorScheme])

  if (!enabled) return []
  return [
    {
      label: t('app.giveFeedback'),
      onClick: () => {
        feedback.open(getFeedbackLabels(lang))
      },
      'data-testid': 'twake-feedback-button'
    }
  ]
}
