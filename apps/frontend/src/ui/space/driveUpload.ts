import type { Sdk } from '@linagora/twake-sdk'

import { Intents } from 'cozy-interapp'

export const UPLOAD_INTENT = { action: 'UPLOAD', type: 'io.cozy.files' }

// A frame that never says `ready` (Drive missing, signed out, unreachable)
// would keep the upload pending forever. Once ready, the upload takes as long
// as the files need. A first load of Drive's intent page takes about 30 s on a
// slow 3G.
export const READY_TIMEOUT = 60_000

const ABORTED = Symbol('aborted')

/** Bytes of the file at `index` in the files sent, as Drive reports them */
export interface UploadProgress {
  index: number
  loaded: number
  total: number
}

function readProgress(result: unknown, count: number): UploadProgress | null {
  if (typeof result !== 'object' || result === null) return null
  if (!('index' in result) || !('loaded' in result) || !('total' in result)) {
    return null
  }
  const { index, loaded, total } = result
  if (
    typeof index !== 'number' ||
    !Number.isInteger(index) ||
    index < 0 ||
    index >= count ||
    typeof loaded !== 'number' ||
    typeof total !== 'number' ||
    !Number.isFinite(loaded) ||
    !Number.isFinite(total) ||
    loaded < 0 ||
    total < 0
  ) {
    return null
  }
  return { index, loaded, total }
}

// Drive's Upload intent stores files at the root of a shared drive:
// linagora/twake-drive/docs/upload-intent.md. The files go in reply to the
// frame's `ready`: the stack keeps intent data as JSON. A Drive older than
// linagora/twake-drive#4624 ignores `progress` and reports none.
// Aborting removes the frame, which stops Drive: the files already stored stay.
export async function uploadToDrive(
  sdk: Sdk | null,
  driveId: string,
  files: readonly File[],
  {
    onProgress,
    signal
  }: {
    onProgress?: (progress: UploadProgress) => void
    signal?: AbortSignal
  } = {}
): Promise<void> {
  if (!sdk) throw new Error('No platform to upload to')
  if (signal?.aborted) return
  const container = document.createElement('div')
  container.hidden = true
  document.body.append(container)
  const started = new Intents({ client: sdk })
    .create(UPLOAD_INTENT.action, UPLOAD_INTENT.type, {
      driveId,
      files,
      progress: true
    })
    .start(container, {
      readyTimeout: READY_TIMEOUT,
      onResult: result => {
        const progress = readProgress(result, files.length)
        if (progress) onProgress?.(progress)
      }
    })
  const listening = new AbortController()
  try {
    const stored = await Promise.race([
      started,
      new Promise<typeof ABORTED>(resolve => {
        signal?.addEventListener(
          'abort',
          () => {
            resolve(ABORTED)
          },
          { signal: listening.signal }
        )
      })
    ])
    if (stored === null) throw new Error('Drive did not store the files')
  } finally {
    listening.abort()
    started.stop()
    container.remove()
  }
}
