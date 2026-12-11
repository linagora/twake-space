import { FeedbackBarButton, getFeedbackLabels } from '@linagora/twake-feedback'
import { useColorScheme } from '@linagora/twake-mui'
import { useCallback, useEffect, type ReactElement } from 'react'

import type { FeedbackService } from '@/application/feedback'
import { useI18n } from '@/ui/i18n/useI18n'
import { useServices } from '@/ui/services/Services'

export function AppFeedback(): ReactElement | null {
  const { feedback } = useServices()
  return feedback?.enabled === true ? <Button feedback={feedback} /> : null
}

function Button({ feedback }: { feedback: FeedbackService }): ReactElement {
  const { lang } = useI18n()
  const { colorScheme = 'system' } = useColorScheme()
  useEffect(() => {
    feedback.setColorScheme(colorScheme)
  }, [feedback, colorScheme])
  const attach = useCallback(
    (el: HTMLElement) => feedback.attach(el, getFeedbackLabels(lang)),
    [feedback, lang]
  )

  return <FeedbackBarButton attach={attach} />
}
