import { type PointerEvent, useEffect, useRef, useState } from 'react'

export type Point = [number, number]
export type PolygonCorners = [Point, Point, Point, Point]

type PolygonSelectorProps = {
  imageUrl: string
  imageName: string
  naturalSize: { width: number; height: number }
  points: Point[]
  onPointsChange: (points: Point[]) => void
  expanded?: boolean
  onToggleExpand?: () => void
}

export function isConvexQuad(points: Point[]): points is PolygonCorners {
  if (points.length !== 4) return false
  const crossProducts: number[] = []
  for (let i = 0; i < 4; i++) {
    const p0 = points[i]
    const p1 = points[(i + 1) % 4]
    const p2 = points[(i + 2) % 4]
    const dx1 = p1[0] - p0[0]
    const dy1 = p1[1] - p0[1]
    const dx2 = p2[0] - p1[0]
    const dy2 = p2[1] - p1[1]
    crossProducts.push(dx1 * dy2 - dy1 * dx2)
  }
  const allPos = crossProducts.every((cp) => cp > 0)
  const allNeg = crossProducts.every((cp) => cp < 0)
  return allPos || allNeg
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

function PolygonSelector({
  imageUrl,
  imageName,
  naturalSize,
  points,
  onPointsChange,
  expanded = false,
  onToggleExpand,
}: PolygonSelectorProps) {
  const svgRef = useRef<SVGSVGElement>(null)
  const [cursor, setCursor] = useState<Point | null>(null)
  const [draggingIndex, setDraggingIndex] = useState<number | null>(null)
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null)
  const [pxPerScreenPx, setPxPerScreenPx] = useState(() => Math.max(naturalSize.width, naturalSize.height) / 560)
  const [hint, setHint] = useState<string>('')

  useEffect(() => {
    const svg = svgRef.current
    if (!svg) return
    const updateScale = () => {
      const rect = svg.getBoundingClientRect()
      if (rect.width > 0) {
        setPxPerScreenPx(naturalSize.width / rect.width)
      }
    }
    updateScale()
    const observer = new ResizeObserver(updateScale)
    observer.observe(svg)
    return () => observer.disconnect()
  }, [naturalSize.width, naturalSize.height, expanded])

  function toImagePoint(clientX: number, clientY: number): Point | null {
    const svg = svgRef.current
    if (!svg) return null
    const rect = svg.getBoundingClientRect()
    if (rect.width === 0 || rect.height === 0) return null
    const x = clamp(((clientX - rect.left) / rect.width) * naturalSize.width, 0, naturalSize.width)
    const y = clamp(((clientY - rect.top) / rect.height) * naturalSize.height, 0, naturalSize.height)
    return [Math.round(x * 10) / 10, Math.round(y * 10) / 10]
  }

  function findNearbyPoint(pt: Point, hitRadiusScreenPx = 15): number | null {
    const threshold = hitRadiusScreenPx * pxPerScreenPx
    let bestIndex: number | null = null
    let bestDist = threshold
    for (let i = 0; i < points.length; i++) {
      const dx = points[i][0] - pt[0]
      const dy = points[i][1] - pt[1]
      const dist = Math.hypot(dx, dy)
      if (dist <= bestDist) {
        bestDist = dist
        bestIndex = i
      }
    }
    return bestIndex
  }

  function handlePointerDown(event: PointerEvent<SVGSVGElement>) {
    if (event.button !== 0) return
    const pt = toImagePoint(event.clientX, event.clientY)
    if (!pt) return

    const hit = findNearbyPoint(pt)

    // After selecting 3 points, clicking the origin point shouldn't create a 3-corner triangle
    if (points.length === 3 && hit === 0) {
      setHint('Pick the 4th corner to complete the whiteboard region.')
      return
    }

    // Drag an existing corner handle
    if (hit !== null) {
      event.currentTarget.setPointerCapture(event.pointerId)
      setDraggingIndex(hit)
      setHoveredIndex(hit)
      setHint('')
      return
    }

    // Place a new corner (maximum 4 corners)
    if (points.length < 4) {
      const nextPoints = [...points, pt]
      onPointsChange(nextPoints)
      setHint('')
    }
  }

  function handlePointerMove(event: PointerEvent<SVGSVGElement>) {
    const pt = toImagePoint(event.clientX, event.clientY)
    if (!pt) return
    setCursor(pt)

    if (draggingIndex !== null) {
      const next = points.map((p, idx) => (idx === draggingIndex ? pt : p))
      onPointsChange(next)
      return
    }

    setHoveredIndex(findNearbyPoint(pt))
  }

  function handlePointerUp(event: PointerEvent<SVGSVGElement>) {
    if (draggingIndex !== null) {
      if (event.currentTarget.hasPointerCapture(event.pointerId)) {
        event.currentTarget.releasePointerCapture(event.pointerId)
      }
      setDraggingIndex(null)
    }
  }

  function handlePointerLeave() {
    setCursor(null)
    if (draggingIndex === null) {
      setHoveredIndex(null)
    }
  }

  const isClosed = points.length === 4
  const isValidQuad = isConvexQuad(points)
  const originBright = points.length >= 3 && (hoveredIndex === 0 || draggingIndex === 0)

  const rBase = 7.5 * pxPerScreenPx
  const rHover = 10 * pxPerScreenPx
  const rOriginGlow = 16.5 * pxPerScreenPx
  const strokeW = 2.5 * pxPerScreenPx
  const outerStrokeW = 5 * pxPerScreenPx
  const dashPattern = `${7 * pxPerScreenPx} ${5 * pxPerScreenPx}`

  const polygonPointsAttr = points.map(([x, y]) => `${x},${y}`).join(' ')
  const outerRectPath = `M 0 0 H ${naturalSize.width} V ${naturalSize.height} H 0 Z`
  const quadHolePath = isClosed
    ? `M ${points[0][0]} ${points[0][1]} L ${points[1][0]} ${points[1][1]} L ${points[2][0]} ${points[2][1]} L ${points[3][0]} ${points[3][1]} Z`
    : ''

  const statusText =
    points.length === 0
      ? 'Optional: click 4 corners on the whiteboard, or Convert using the full image.'
      : points.length < 4
        ? `Select corner ${points.length + 1} of 4 (click on the image).`
        : isValidQuad
          ? '4 corners selected. Drag any corner to fine-tune before converting.'
          : 'Corners overlap or form a concave shape. Drag a corner so the 4 edges do not cross.'

  return (
    <div className="overflow-hidden rounded-2xl border-2 border-[#080808] bg-white">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-[#080808] bg-[#f4f7ff] px-3 py-2 text-xs sm:px-4">
        <div className="flex items-center gap-2">
          <span
            className={`inline-flex items-center rounded-full border-2 border-[#080808] px-2.5 py-0.5 font-extrabold ${
              isClosed && isValidQuad
                ? 'bg-[#d4ff2b] text-[#080808]'
                : isClosed && !isValidQuad
                  ? 'bg-red-100 text-red-800'
                  : 'bg-white text-[#2059d8]'
            }`}
          >
            {points.length}/4 corners
          </span>
          <span className="font-medium text-neutral-700">{hint || statusText}</span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {points.length > 0 && (
            <>
              <button
                type="button"
                onClick={() => {
                  onPointsChange(points.slice(0, -1))
                  setHint('')
                }}
                className="brand-secondary px-3 py-1 text-xs font-bold"
              >
                Undo
              </button>
              <button
                type="button"
                onClick={() => {
                  onPointsChange([])
                  setHint('')
                }}
                className="brand-secondary px-3 py-1 text-xs font-bold"
              >
                Reset
              </button>
            </>
          )}
          {onToggleExpand && (
            <button
              type="button"
              onClick={onToggleExpand}
              className="brand-secondary px-3 py-1 text-xs font-bold text-[#2059d8]"
            >
              {expanded ? 'Done' : 'Expand'}
            </button>
          )}
        </div>
      </div>

      <div className="grid place-items-center bg-[#f4f7ff] p-3 sm:p-4">
        <div className="relative inline-block max-w-full select-none overflow-hidden rounded-xl border-2 border-[#080808] bg-white">
          <img
            src={imageUrl}
            alt={`Select 4 board corners on ${imageName}`}
            draggable={false}
            className={`block max-w-full ${expanded ? 'max-h-[70svh]' : 'max-h-[46svh]'}`}
          />
          <svg
            ref={svgRef}
            viewBox={`0 0 ${naturalSize.width} ${naturalSize.height}`}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            onPointerLeave={handlePointerLeave}
            className={`absolute inset-0 h-full w-full touch-none ${
              draggingIndex !== null
                ? 'cursor-grabbing'
                : hoveredIndex !== null
                  ? 'cursor-grab'
                  : points.length < 4
                    ? 'cursor-crosshair'
                    : 'cursor-default'
            }`}
            aria-label="4-corner whiteboard polygon editor"
          >
            {/* Subtle dimmed area outside the selected 4-corner quad */}
            {isClosed && (
              <path
                d={`${outerRectPath} ${quadHolePath}`}
                fillRule="evenodd"
                fill="rgba(8, 8, 8, 0.34)"
              />
            )}

            {/* Filled quad or open polyline */}
            {isClosed ? (
              <>
                <polygon
                  points={polygonPointsAttr}
                  fill={isValidQuad ? 'rgba(32, 89, 216, 0.14)' : 'rgba(220, 38, 38, 0.16)'}
                  stroke="#ffffff"
                  strokeWidth={outerStrokeW}
                  strokeLinejoin="round"
                />
                <polygon
                  points={polygonPointsAttr}
                  fill="none"
                  stroke={isValidQuad ? '#2059d8' : '#dc2626'}
                  strokeWidth={strokeW}
                  strokeLinejoin="round"
                />
              </>
            ) : (
              points.length >= 2 && (
                <>
                  <polyline
                    points={polygonPointsAttr}
                    fill="none"
                    stroke="#ffffff"
                    strokeWidth={outerStrokeW}
                    strokeLinejoin="round"
                    strokeLinecap="round"
                  />
                  <polyline
                    points={polygonPointsAttr}
                    fill="none"
                    stroke="#2059d8"
                    strokeWidth={strokeW}
                    strokeLinejoin="round"
                    strokeLinecap="round"
                  />
                </>
              )
            )}

            {/* Live dashed preview edges while placing corners */}
            {!isClosed && points.length > 0 && cursor && (
              <>
                <line
                  x1={points[points.length - 1][0]}
                  y1={points[points.length - 1][1]}
                  x2={cursor[0]}
                  y2={cursor[1]}
                  stroke="#2059d8"
                  strokeWidth={strokeW * 0.9}
                  strokeDasharray={dashPattern}
                />
                {points.length === 3 && (
                  <line
                    x1={cursor[0]}
                    y1={cursor[1]}
                    x2={points[0][0]}
                    y2={points[0][1]}
                    stroke={originBright ? '#d4ff2b' : '#2059d8'}
                    strokeOpacity={originBright ? 0.95 : 0.65}
                    strokeWidth={strokeW * 0.9}
                    strokeDasharray={dashPattern}
                  />
                )}
              </>
            )}

            {/* Corner circular handles */}
            {points.map(([x, y], index) => {
              const isOrigin = index === 0
              const isHovered = hoveredIndex === index || draggingIndex === index
              const showOriginBrightGlow = isOrigin && originBright

              const radius = showOriginBrightGlow
                ? rHover * 1.12
                : isHovered
                  ? rHover
                  : rBase

              const fillColor = showOriginBrightGlow
                ? '#f4ff7a'
                : isOrigin
                  ? '#d4ff2b'
                  : isHovered
                    ? '#e0ff68'
                    : '#2059d8'

              const ringStroke = showOriginBrightGlow
                ? '#2059d8'
                : '#080808'

              return (
                <g key={index}>
                  {showOriginBrightGlow && (
                    <>
                      <circle
                        cx={x}
                        cy={y}
                        r={rOriginGlow * 1.25}
                        fill="rgba(212, 255, 43, 0.35)"
                      />
                      <circle
                        cx={x}
                        cy={y}
                        r={rOriginGlow}
                        fill="rgba(241, 255, 182, 0.7)"
                        stroke="#d4ff2b"
                        strokeWidth={strokeW * 0.85}
                      />
                    </>
                  )}
                  <circle
                    cx={x}
                    cy={y}
                    r={radius}
                    fill={fillColor}
                    stroke={ringStroke}
                    strokeWidth={strokeW}
                  />
                  <circle
                    cx={x}
                    cy={y}
                    r={radius * 0.34}
                    fill={isOrigin || isHovered ? '#080808' : '#ffffff'}
                  />
                </g>
              )
            })}
          </svg>
        </div>
      </div>
    </div>
  )
}

export default PolygonSelector
