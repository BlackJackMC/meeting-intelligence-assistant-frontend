import { useEffect, useRef, useState } from 'react'

type PreviewPageProps = {
  file: File
  size: { width: number; height: number }
  onBack: () => void
}

type ExportState = { status: 'preparing' } | { status: 'ready'; url: string } | { status: 'failed' }

function PreviewPage({ file, size: { width, height }, onBack }: PreviewPageProps) {
  const titleRef = useRef<HTMLHeadingElement>(null)
  const [svg, setSvg] = useState<ExportState>({ status: 'preparing' })
  const downloadName = (file.name.replace(/\.[^.]+$/, '') || 'board2vec') + '.svg'

  useEffect(() => {
    titleRef.current?.focus()
  }, [])

  useEffect(() => {
    const reader = new FileReader()
    let svgUrl: string | undefined

    reader.onload = () => {
      if (typeof reader.result !== 'string') {
        setSvg({ status: 'failed' })
        return
      }

      // Embed the source bytes so the exported SVG opens without the original file.
      const markup = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <image width="${width}" height="${height}" href="${reader.result}"/>
</svg>`
      svgUrl = URL.createObjectURL(new Blob([markup], { type: 'image/svg+xml' }))
      setSvg({ status: 'ready', url: svgUrl })
    }
    reader.onerror = () => setSvg({ status: 'failed' })
    reader.readAsDataURL(file)

    return () => {
      reader.abort()
      if (svgUrl) URL.revokeObjectURL(svgUrl)
    }
  }, [file, width, height])

  return (
    <main className="mx-auto w-full max-w-5xl px-5 pb-12 pt-10 sm:px-8 sm:pt-16">
      <header className="mb-6 flex flex-wrap items-end justify-between gap-5">
        <div>
          <h1 ref={titleRef} tabIndex={-1} className="text-5xl leading-none font-extrabold tracking-tight sm:text-7xl">
            SVG <span className="text-[#2059d8]">preview</span>
          </h1>
          <p className="mt-3 max-w-lg text-neutral-700">
            This SVG contains the original image. Vector tracing is not available yet.
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <button type="button" onClick={onBack} className="brand-secondary min-h-11 px-5 py-2 font-bold">
            Back
          </button>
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
          {svg.status === 'preparing' && <p role="status">Preparing SVG…</p>}
          {svg.status === 'failed' && <p role="alert" className="text-red-700">Could not prepare the SVG. Go back and try again.</p>}
          {svg.status === 'ready' && (
            <img src={svg.url} alt="Whiteboard in the exported SVG" className="block h-auto max-h-[65svh] max-w-full object-contain" />
          )}
        </div>
      </figure>
    </main>
  )
}

export default PreviewPage
