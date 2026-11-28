import { useEffect, useRef, useState } from 'react'
import logo from './assets/HERO/web/logo.webp'
import ring from './assets/HERO/web/hero-ring.webp'
import whiteboard from './assets/HERO/web/hero-whiteboard.webp'
import drawing from './assets/HERO/web/hero-image.webp'
import line from './assets/HERO/web/hero-line.webp'
import vectorBadge from './assets/HERO/web/hero-floating-1.webp'
import blueDot from './assets/HERO/web/hero-floating-2.webp'
import uploadBadge from './assets/HERO/web/hero-floating-3.webp'
import limeDot from './assets/HERO/web/hero-floating-4.webp'
import uploadCloud from './assets/HERO/web/upload-cloud.webp'
import PreviewPage from './PreviewPage'
import { isConvexQuad } from './PolygonSelector'
import UploadPage, { type SelectedImage } from './UploadPage'

type Screen = 'home' | 'upload' | 'preview'

function App() {
  const [screen, setScreen] = useState<Screen>('home')
  const [image, setImage] = useState<SelectedImage | null>(null)
  const uploadButtonRef = useRef<HTMLButtonElement>(null)
  const previewUrl = image?.url

  useEffect(() => {
    if (previewUrl) return () => URL.revokeObjectURL(previewUrl)
  }, [previewUrl])

  function closeUpload() {
    setImage(null)
    setScreen('home')
    requestAnimationFrame(() => uploadButtonRef.current?.focus())
  }

  return (
    <div className="site">
      <header className="site-header">
        <img src={logo} alt="Board2Vec" className="site-logo" />
      </header>

      {screen === 'upload' && (
        <UploadPage
          image={image}
          onImageChange={setImage}
          onClose={closeUpload}
          onConvert={() => {
            if (image?.size) setScreen('preview')
          }}
        />
      )}
      {screen === 'preview' && image?.size && (
        <PreviewPage
          file={image.file}
          size={image.size}
          polygon={isConvexQuad(image.polygon) ? image.polygon : null}
          onBack={() => setScreen('upload')}
        />
      )}
      {screen === 'home' && (
        <main className="landing-hero">
          <div className="hero-copy">
            <h1>
              <span>Think on Board</span>
              <span>Create in Vector</span>
            </h1>
            <p>Instant perspective fix and clean path tracing for your whiteboard sketches.</p>
            <button
              ref={uploadButtonRef}
              type="button"
              onClick={() => setScreen('upload')}
              className="brand-button upload-button"
            >
              <img src={uploadCloud} alt="" />
              Upload your image
            </button>
          </div>

          <div
            className="hero-art"
            role="img"
            aria-label="A whiteboard photo alongside its digitized project diagram"
          >
            <img src={ring} alt="" className="hero-layer hero-ring" />
            <img src={whiteboard} alt="" className="hero-layer hero-whiteboard hero-float" />
            <img src={drawing} alt="" className="hero-layer hero-drawing hero-float" />
            <img src={line} alt="" className="hero-layer hero-line" />
            <img src={blueDot} alt="" className="hero-layer hero-blue-dot hero-float" />
            <img src={limeDot} alt="" className="hero-layer hero-lime-dot hero-float" />
            <img src={uploadBadge} alt="" className="hero-layer hero-upload-badge hero-float" />
            <img src={vectorBadge} alt="" className="hero-layer hero-vector-badge hero-float" />
          </div>
        </main>
      )}
    </div>
  )
}

export default App
