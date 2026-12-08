import { Alert, Button } from '@linagora/twake-mui'
import type { ReactElement } from 'react'

import { useI18n } from '@/ui/i18n/useI18n'

export function LoadFailure({
  message,
  query,
  retry = true,
  className
}: {
  message: string
  query: { isFetching: boolean; refetch: () => Promise<unknown> }
  retry?: boolean
  className?: string
}): ReactElement {
  const { t } = useI18n()
  return (
    <Alert
      severity="error"
      className={className}
      action={
        retry && (
          <Button
            size="small"
            disabled={query.isFetching}
            onClick={() => {
              void query.refetch()
            }}
          >
            {t('errors.retry')}
          </Button>
        )
      }
    >
      {message}
    </Alert>
  )
}
