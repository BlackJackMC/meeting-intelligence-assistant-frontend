export type ConversionStage = 'uploading' | 'processing' | 'downloading'
export type PolygonPoint = [number, number]
export type PolygonCorners = [PolygonPoint, PolygonPoint, PolygonPoint, PolygonPoint]

type PresignResponse = {
  image_id: string
  upload_url: string
  expires_in: number
}

type BoardStatusResponse = {
  status: 'pending' | 'processing' | 'completed' | 'failed' | 'canceled'
  result_url: string | null
}

type DownloadResponse = {
  download_url: string
  expires_in: number
}

const API_BASE = (import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/$/, '')
const POLL_INTERVAL_MS = 1500
const POLL_TIMEOUT_MS = 600_000

async function readErrorMessage(response: Response, fallback: string): Promise<string> {
  try {
    const body = (await response.json()) as { detail?: string; title?: string }
    return body.detail || body.title || `${fallback} (HTTP ${response.status})`
  } catch {
    return `${fallback} (HTTP ${response.status})`
  }
}

function delay(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) {
      reject(signal.reason ?? new DOMException('Aborted', 'AbortError'))
      return
    }
    const timer = window.setTimeout(() => {
      signal.removeEventListener('abort', onAbort)
      resolve()
    }, ms)
    function onAbort() {
      window.clearTimeout(timer)
      reject(signal.reason ?? new DOMException('Aborted', 'AbortError'))
    }
    signal.addEventListener('abort', onAbort, { once: true })
  })
}

export async function convertBoardImage(
  file: File,
  onStage: (stage: ConversionStage) => void,
  signal: AbortSignal,
  polygon?: PolygonCorners | null,
): Promise<Blob> {
  onStage('uploading')

  const presignRes = await fetch(`${API_BASE}/api/v1/boards`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      filename: file.name,
      content_type: file.type || 'image/png',
      size_bytes: file.size,
    }),
    signal,
  })
  if (!presignRes.ok) {
    throw new Error(await readErrorMessage(presignRes, 'Could not initialize board upload'))
  }
  const { image_id, upload_url } = (await presignRes.json()) as PresignResponse

  const uploadRes = await fetch(upload_url, {
    method: 'PUT',
    headers: { 'Content-Type': file.type || 'application/octet-stream' },
    body: file,
    signal,
  })
  if (!uploadRes.ok) {
    throw new Error(`Could not upload image to storage (HTTP ${uploadRes.status})`)
  }

  onStage('processing')

  const processRes = await fetch(`${API_BASE}/api/v1/boards/${encodeURIComponent(image_id)}/process`, {
    method: 'POST',
    headers: polygon ? { 'Content-Type': 'application/json' } : undefined,
    body: polygon ? JSON.stringify({ polygon }) : undefined,
    signal,
  })
  if (!processRes.ok) {
    throw new Error(await readErrorMessage(processRes, 'Could not start board vectorization'))
  }

  const deadline = Date.now() + POLL_TIMEOUT_MS
  while (true) {
    if (Date.now() > deadline) {
      throw new Error('Board vectorization timed out. Please try again.')
    }

    const statusRes = await fetch(`${API_BASE}/api/v1/boards/${encodeURIComponent(image_id)}`, {
      signal,
    })
    if (!statusRes.ok) {
      throw new Error(await readErrorMessage(statusRes, 'Could not check board status'))
    }
    const { status } = (await statusRes.json()) as BoardStatusResponse

    if (status === 'completed') {
      break
    }
    if (status === 'failed' || status === 'canceled') {
      throw new Error(`Board vectorization ${status}.`)
    }

    await delay(POLL_INTERVAL_MS, signal)
  }

  onStage('downloading')

  const downloadMetaRes = await fetch(
    `${API_BASE}/api/v1/boards/${encodeURIComponent(image_id)}/download`,
    { method: 'POST', signal },
  )
  if (!downloadMetaRes.ok) {
    throw new Error(await readErrorMessage(downloadMetaRes, 'Could not request SVG download URL'))
  }
  const { download_url } = (await downloadMetaRes.json()) as DownloadResponse

  const svgRes = await fetch(download_url, { signal })
  if (!svgRes.ok) {
    throw new Error(`Could not download SVG result (HTTP ${svgRes.status})`)
  }
  const svgText = await svgRes.text()
  return new Blob([svgText], { type: 'image/svg+xml' })
}
