import { useLayoutEffect, useMemo, useRef, useState } from 'react'

import { Button } from '../ui/button'
import type { SvgDocumentRecord } from './svgStore'

type SvgPreviewProps = { document: SvgDocumentRecord | null }

const DEFAULT_CANVAS_SIZE = { width: 800, height: 600 }
const PREVIEW_PADDING_PX = 32

function parseSvgLength(value: string | null): number | undefined {
  if (!value) return undefined
  const match = value.trim().match(/^([\d.]+)/)
  if (!match) return undefined
  const parsed = Number(match[1])
  return Number.isFinite(parsed) && parsed > 0 ? parsed : undefined
}

function readSvgSize(markup: string) {
  if (!markup.trim()) return DEFAULT_CANVAS_SIZE
  try {
    const doc = new DOMParser().parseFromString(markup, 'image/svg+xml')
    const svg = doc.querySelector('svg')
    if (!svg) return DEFAULT_CANVAS_SIZE
    const viewBox = svg.getAttribute('viewBox')?.trim().split(/\s+/).map(Number)
    const viewBoxWidth = viewBox?.length === 4 && Number.isFinite(viewBox[2]) && viewBox[2] > 0 ? viewBox[2] : undefined
    const viewBoxHeight = viewBox?.length === 4 && Number.isFinite(viewBox[3]) && viewBox[3] > 0 ? viewBox[3] : undefined
    return {
      width: parseSvgLength(svg.getAttribute('width')) ?? viewBoxWidth ?? DEFAULT_CANVAS_SIZE.width,
      height: parseSvgLength(svg.getAttribute('height')) ?? viewBoxHeight ?? DEFAULT_CANVAS_SIZE.height,
    }
  } catch {
    return DEFAULT_CANVAS_SIZE
  }
}

export function SvgPreview({ document }: SvgPreviewProps) {
  const stageRef = useRef<HTMLDivElement | null>(null)
  const [zoom, setZoom] = useState(1)
  const [isFitZoom, setIsFitZoom] = useState(true)
  const [stageSize, setStageSize] = useState({ width: 0, height: 0 })
  const markup = useMemo(() => document?.svgText ?? '', [document])
  const canvasSize = useMemo(() => readSvgSize(markup), [markup])
  const fitZoom = useMemo(() => {
    const availableWidth = Math.max(1, stageSize.width - PREVIEW_PADDING_PX)
    const availableHeight = Math.max(1, stageSize.height - PREVIEW_PADDING_PX)
    return Math.min(1, availableWidth / canvasSize.width, availableHeight / canvasSize.height)
  }, [canvasSize.height, canvasSize.width, stageSize.height, stageSize.width])
  const effectiveZoom = isFitZoom ? fitZoom : zoom
  const previewWidth = Math.max(1, Math.round(canvasSize.width * effectiveZoom))
  const previewHeight = Math.max(1, Math.round(canvasSize.height * effectiveZoom))

  useLayoutEffect(() => {
    const node = stageRef.current
    if (!node) return
    const updateSize = () => {
      const rect = node.getBoundingClientRect()
      setStageSize({ width: rect.width, height: rect.height })
    }
    updateSize()
    const observer = new ResizeObserver(updateSize)
    observer.observe(node)
    return () => observer.disconnect()
  }, [])

  useLayoutEffect(() => {
    setIsFitZoom(true)
  }, [document?.id])

  function changeZoom(nextZoom: number) {
    setIsFitZoom(false)
    setZoom(Math.min(3, Math.max(0.25, nextZoom)))
  }

  return (
    <section className="panel preview-panel">
      <div className="panel-heading preview-heading">
        <div><span className="kicker">Canvas</span><h2>{document?.name ?? 'No document selected'}</h2></div>
        <div className="zoom-controls" aria-label="Preview zoom">
          <Button size="icon" variant="outline" onClick={() => changeZoom(effectiveZoom - 0.25)} disabled={!document} aria-label="Zoom out">-</Button>
          <Button variant="outline" onClick={() => setIsFitZoom(true)} disabled={!document}>{isFitZoom ? 'Fit' : `${Math.round(effectiveZoom * 100)}%`}</Button>
          <Button size="icon" variant="outline" onClick={() => changeZoom(effectiveZoom + 0.25)} disabled={!document} aria-label="Zoom in">+</Button>
        </div>
      </div>
      <div className="preview-stage" ref={stageRef}>
        {document ? (
          <div
            className="svg-preview"
            style={{ width: previewWidth, height: previewHeight }}
            dangerouslySetInnerHTML={{ __html: markup }}
          />
        ) : (
          <div className="preview-empty"><span aria-hidden="true">SVG</span><p>Select an SVG from the library.</p></div>
        )}
      </div>
    </section>
  )
}
