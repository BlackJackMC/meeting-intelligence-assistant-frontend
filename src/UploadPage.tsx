import { useEffect, useRef, useState } from 'react'
import uploadCloud from './assets/HERO/web/upload-cloud.webp'
import PolygonSelector, { isConvexQuad, type Point } from './PolygonSelector'

const supportedImageTypes = ['image/jpeg', 'image/png', 'image/webp']
const maxImageBytes = 100_000_000

export type SelectedImage = {
  file: File
  url: string
  size: { width: number; height: number } | null
  polygon: Point[]
}

type UploadPageProps = {
  image: SelectedImage | null
  onImageChange: (image: SelectedImage | null) => void
  onClose: () => void
  onConvert: () => void
}

function UploadPage({ image, onImageChange, onClose, onConvert }: UploadPageProps) {
  const [error, setError] = useState('')
  const [isDragging, setIsDragging] = useState(false)
  const [isExpanded, setIsExpanded] = useState(false)
  const dragDepth = useRef(0)
  const inputRef = useRef<HTMLInputElement>(null)
  const titleRef = useRef<HTMLHeadingElement>(null)

  useEffect(() => {
    titleRef.current?.focus()
  }, [])

  useEffect(() => {
    if (!isExpanded) return
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') setIsExpanded(false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [isExpanded])

  function selectImage(files: FileList) {
    if (files.length === 0) return

    const file = files[0]

    if (files.length > 1) {
      setError('Choose one image at a time.')
    } else if (!supportedImageTypes.includes(file.type)) {
      setError('Choose a JPG, PNG, or WebP image.')
    } else if (file.size === 0) {
      setError('This file is empty. Choose another image.')
    } else if (file.size > maxImageBytes) {
      setError('Choose an image that is 100 MB or smaller.')
    } else {
      onImageChange({ file, url: URL.createObjectURL(file), size: null, polygon: [] })
      setIsExpanded(false)
      setError('')
    }
  }

  const points = image?.polygon ?? []
  const hasIncompletePolygon = points.length > 0 && points.length < 4
  const hasInvalidQuad = points.length === 4 && !isConvexQuad(points)
  const canConvert = Boolean(image?.size) && !hasIncompletePolygon && !hasInvalidQuad

  return (
    <main className={`mx-auto w-full px-5 pb-12 pt-8 sm:px-6 sm:pt-12 ${image ? 'max-w-3xl' : 'max-w-2xl'}`}>
      <section aria-labelledby="file-title" className="board-panel min-w-0 p-4 sm:p-6">
        <header className="mb-4 flex items-center justify-between gap-3">
          <h1 id="file-title" ref={titleRef} tabIndex={-1} className="text-xl font-extrabold tracking-tight">
            {image ? 'Preview & select board corners' : 'Source image'}
          </h1>
          <button
            type="button"
            aria-label="Close upload"
            onClick={onClose}
            className="brand-secondary grid size-11 shrink-0 place-items-center text-2xl leading-none"
          >
            ×
          </button>
        </header>

        <p id="upload-help" className="sr-only">Choose one JPG, PNG, or WebP image, up to 100 MB.</p>

        <input
          ref={inputRef}
          type="file"
          accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
          className="hidden"
          onChange={(event) => {
            if (event.currentTarget.files) selectImage(event.currentTarget.files)
            event.currentTarget.value = ''
          }}
        />

        {!image && (
          <div
            className={`grid min-h-52 place-items-center rounded-2xl border-2 border-dashed border-[#2059d8] p-5 text-center ${isDragging ? 'bg-[#f1ffb6]' : 'bg-[#f4f7ff]'}`}
            onDragEnter={(event) => {
              event.preventDefault()
              dragDepth.current += 1
              setIsDragging(true)
            }}
            onDragOver={(event) => event.preventDefault()}
            onDragLeave={() => {
              dragDepth.current = Math.max(0, dragDepth.current - 1)
              if (dragDepth.current === 0) setIsDragging(false)
            }}
            onDrop={(event) => {
              event.preventDefault()
              dragDepth.current = 0
              setIsDragging(false)
              selectImage(event.dataTransfer.files)
            }}
          >
            <div>
              <span className="mx-auto mb-3 grid size-12 place-items-center rounded-full border-2 border-black bg-[#d4ff2b]">
                <img src={uploadCloud} alt="" className="w-6" />
              </span>
              <p className="font-bold">{isDragging ? 'Drop your image here' : 'Drag your image here'}</p>
              <button
                type="button"
                aria-describedby="upload-help"
                onClick={() => inputRef.current?.click()}
                className="brand-secondary mt-3 min-h-11 px-4 py-2 text-sm font-bold"
              >
                Browse files
              </button>
            </div>
          </div>
        )}

        {error && (
          <p role="alert" className="mt-3 text-sm text-red-700">
            {error}
          </p>
        )}

        {image && (
          <figure className="mt-2">
            {!image.size ? (
              <div className="overflow-hidden rounded-2xl border-2 border-[#080808] bg-[#f4f7ff] p-4">
                <img
                  key={image.url}
                  src={image.url}
                  alt="Selected whiteboard preview"
                  className="mx-auto block max-h-72 max-w-full object-contain"
                  onLoad={({ currentTarget }) => {
                    if (image.size) return
                    const { naturalWidth: width, naturalHeight: height } = currentTarget
                    onImageChange({ ...image, size: { width, height } })
                  }}
                  onError={() => {
                    onImageChange(null)
                    setError('This image could not be opened. Choose another JPG, PNG, or WebP.')
                  }}
                />
              </div>
            ) : (
              <PolygonSelector
                imageUrl={image.url}
                imageName={image.file.name}
                naturalSize={image.size}
                points={points}
                onPointsChange={(nextPoints) => onImageChange({ ...image, polygon: nextPoints })}
                onToggleExpand={() => setIsExpanded(true)}
              />
            )}

            <figcaption className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border-2 border-[#080808] bg-white px-3 py-2 text-sm">
              <span className="min-w-0">
                <span className="block truncate font-semibold" title={image.file.name}>
                  {image.file.name}
                </span>
                <span className="text-neutral-600">
                  {new Intl.NumberFormat('en', {
                    style: 'unit',
                    unit: 'kilobyte',
                    maximumFractionDigits: 1,
                  }).format(image.file.size / 1000)}
                  {image.size ? ` · ${image.size.width} × ${image.size.height} px` : ''}
                </span>
              </span>
              <div className="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  className="cursor-pointer rounded-full px-3 py-1 font-semibold text-[#1741e6] hover:bg-[#e8efff] focus-visible:outline-2"
                  onClick={() => inputRef.current?.click()}
                >
                  Change image
                </button>
                <button
                  type="button"
                  className="cursor-pointer rounded-full px-3 py-1 font-semibold text-neutral-700 hover:bg-neutral-100 focus-visible:outline-2"
                  onClick={() => {
                    onImageChange(null)
                    setIsExpanded(false)
                    setError('')
                  }}
                >
                  Remove
                </button>
              </div>
            </figcaption>
          </figure>
        )}

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs font-medium text-neutral-600">
            {hasIncompletePolygon
              ? `Select ${4 - points.length} more corner${4 - points.length > 1 ? 's' : ''} or click Reset to use the full image.`
              : hasInvalidQuad
                ? 'Adjust the 4 corners so they form a valid non-overlapping board outline.'
                : points.length === 4
                  ? 'Custom 4-corner board crop ready.'
                  : image
                    ? 'Full image will be used unless you mark 4 corners.'
                    : ''}
          </p>
          <button
            type="button"
            disabled={!canConvert}
            onClick={onConvert}
            className="brand-button min-h-11 px-6 py-2 font-bold"
          >
            Convert
          </button>
        </div>
      </section>

      {isExpanded && image?.size && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Expanded whiteboard corner selector"
          className="fixed inset-0 z-50 grid place-items-center bg-[#080808]/60 p-4 backdrop-blur-[2px]"
          onClick={(event) => {
            if (event.target === event.currentTarget) setIsExpanded(false)
          }}
        >
          <div className="board-panel w-full max-w-5xl p-4 sm:p-5">
            <header className="mb-3 flex items-center justify-between gap-3">
              <h2 className="text-lg font-extrabold tracking-tight">
                Select 4 whiteboard corners
              </h2>
              <button
                type="button"
                aria-label="Close expanded selector"
                onClick={() => setIsExpanded(false)}
                className="brand-secondary grid size-10 shrink-0 place-items-center text-xl leading-none"
              >
                ×
              </button>
            </header>
            <PolygonSelector
              imageUrl={image.url}
              imageName={image.file.name}
              naturalSize={image.size}
              points={points}
              onPointsChange={(nextPoints) => onImageChange({ ...image, polygon: nextPoints })}
              expanded
              onToggleExpand={() => setIsExpanded(false)}
            />
          </div>
        </div>
      )}
    </main>
  )
}

export default UploadPage
