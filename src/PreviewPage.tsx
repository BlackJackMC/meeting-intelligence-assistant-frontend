import { useEffect, useRef, useState } from 'react'
import { convertBoardImage, type ConversionStage, type PolygonCorners } from './api'

type PreviewPageProps = {
  file: File
  size: { width: number; height: number }
  polygon: PolygonCorners | null
  onBack: () => void
}

type ExportState =
  | { status: 'preparing'; stage: ConversionStage }
  | { status: 'ready'; url: string }
  | { status: 'failed'; message: string }

const stageMessages: Record<ConversionStage, string> = {
  uploading: 'Uploading whiteboard image…',
  processing: 'Vectorizing whiteboard (this may take a moment)…',
  downloading: 'Downloading generated SVG…',
}

function PreviewPage({ file, size: { width, height }, polygon, onBack }: PreviewPageProps) {
  const titleRef = useRef<HTMLHeadingElement>(null)
  const [attempt, setAttempt] = useState(0)
  const [svg, setSvg] = useState<ExportState>({ status: 'preparing', stage: 'uploading' })
  const downloadName = (file.name.replace(/\.[^.]+$/, '') || 'board2vec') + '.svg'

  useEffect(() => {
    titleRef.current?.focus()
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    let svgUrl: string | undefined

    setSvg({ status: 'preparing', stage: 'uploading' })

    convertBoardImage(
      file,
      (stage) => {
        if (!controller.signal.aborted) {
          setSvg({ status: 'preparing', stage })
        }
      },
      controller.signal,
      polygon,
    )
      .then((blob) => {
        if (controller.signal.aborted) return
        svgUrl = URL.createObjectURL(blob)
        setSvg({ status: 'ready', url: svgUrl })
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return
        const message =
          error instanceof Error ? error.message : 'Could not vectorize the whiteboard image.'
        setSvg({ status: 'failed', message })
      })

    return () => {
      controller.abort()
      if (svgUrl) URL.revokeObjectURL(svgUrl)
    }
  }, [file, polygon, attempt])

  return (
    <main className="mx-auto w-full max-w-5xl px-5 pb-12 pt-10 sm:px-8 sm:pt-16">
      <header className="mb-6 flex flex-wrap items-end justify-between gap-5">
        <div>
          <h1 ref={titleRef} tabIndex={-1} className="text-5xl leading-none font-extrabold tracking-tight sm:text-7xl">
            SVG <span className="text-[#2059d8]">preview</span>
          </h1>
          <p className="mt-3 max-w-lg text-neutral-700">
            {svg.status === 'ready'
              ? 'Your vectorized SVG is ready to preview and download.'
              : 'Converting your whiteboard photo into clean vector paths.'}
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <button type="button" onClick={onBack} className="brand-secondary min-h-11 px-5 py-2 font-bold">
            Back
          </button>
          {svg.status === 'failed' && (
            <button
              type="button"
              onClick={() => setAttempt((count) => count + 1)}
              className="brand-button min-h-11 px-6 py-2 font-bold"
            >
              Retry
            </button>
          )}
          {svg.status === 'ready' && (
            <a href={svg.url} download={downloadName} className="brand-button min-h-11 px-6 py-2 font-bold">
              Download SVG
            </a>
          )}
        </div>
      </header>

      <figure className="board-panel overflow-hidden">
        <figcaption className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b-2 border-[#080808] px-4 py-3 sm:px-6">
          <span className="min-w-0 font-bold [overflow-wrap:anywhere]">{downloadName}</span>
          <span className="text-sm text-neutral-600">{width} × {height} px</span>
        </figcaption>
        <div className="grid min-h-44 place-items-center bg-[#f4f7ff] p-4 sm:p-6">
          {svg.status === 'preparing' && <p role="status">{stageMessages[svg.stage]}</p>}
          {svg.status === 'failed' && (
            <p role="alert" className="max-w-lg text-center text-red-700">
              {svg.message}
            </p>
          )}
          {svg.status === 'ready' && (
            <img src={svg.url} alt="Vectorized whiteboard SVG" className="block h-auto max-h-[65svh] max-w-full object-contain" />
          )}
        </div>
      </figure>
    </main>
  )
}

export default PreviewPage
