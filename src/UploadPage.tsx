import { useEffect, useRef, useState } from 'react'
import uploadCloud from './assets/HERO/web/upload-cloud.webp'

const supportedImageTypes = ['image/jpeg', 'image/png', 'image/webp']
const maxImageBytes = 100_000_000

export type SelectedImage = {
  file: File
  url: string
  size: { width: number; height: number } | null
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
  const dragDepth = useRef(0)
  const inputRef = useRef<HTMLInputElement>(null)
  const titleRef = useRef<HTMLHeadingElement>(null)

  useEffect(() => {
    titleRef.current?.focus()
  }, [])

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
      onImageChange({ file, url: URL.createObjectURL(file), size: null })
      setError('')
    }
  }

  return (
    <main className="mx-auto w-full max-w-2xl px-5 pb-12 pt-8 sm:px-6 sm:pt-12">
      <section aria-labelledby="file-title" className="board-panel min-w-0 p-4 sm:p-6">
        <header className="mb-4 flex items-center justify-between gap-3">
          <h1 id="file-title" ref={titleRef} tabIndex={-1} className="text-xl font-extrabold tracking-tight">Source image</h1>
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

        {error && (
          <p role="alert" className="mt-3 text-sm text-red-700">
            {error}
          </p>
        )}

        {image && (
          <figure className="mt-4 overflow-hidden rounded-lg border border-neutral-200">
            <img
              key={image.url}
              src={image.url}
              alt="Selected whiteboard preview"
              className="block max-h-72 w-full object-contain"
              onLoad={({ currentTarget }) => {
                if (image.size) return
                const { naturalWidth: width, naturalHeight: height } = currentTarget
                onImageChange({ ...image, size: { width, height } })
              }}
              onError={() => {
                onImageChange(null)
                setError('This image could not be opened. Choose another JPG or PNG.')
              }}
            />
            <figcaption className="flex items-center justify-between gap-3 border-t border-neutral-200 px-3 py-2 text-sm">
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
                </span>
              </span>
              <button
                type="button"
                className="shrink-0 cursor-pointer rounded px-2 py-1 text-[#1741e6] hover:bg-blue-50 focus-visible:outline-2"
                onClick={() => {
                  onImageChange(null)
                  setError('')
                }}
              >
                Remove
              </button>
            </figcaption>
          </figure>
        )}

        <div className="mt-5 flex justify-end">
          <button
            type="button"
            disabled={!image?.size}
            onClick={onConvert}
            className="brand-button min-h-11 px-6 py-2 font-bold"
          >
            Convert
          </button>
        </div>
      </section>
    </main>
  )
}

export default UploadPage
