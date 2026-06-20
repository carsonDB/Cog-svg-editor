import { useMemo, useState } from 'react'

import type { SvgDocumentRecord } from './svgStore'

type SvgPreviewProps = { document: SvgDocumentRecord | null }

export function SvgPreview({ document }: SvgPreviewProps) {
  const [zoom, setZoom] = useState(1)
  const markup = useMemo(() => document?.svgText ?? '', [document])

  return (
    <section className="panel preview-panel">
      <div className="panel-heading preview-heading">
        <div><span className="kicker">Canvas</span><h2>{document?.name ?? 'No document selected'}</h2></div>
        <div className="zoom-controls" aria-label="Preview zoom">
          <button onClick={() => setZoom((value) => Math.max(0.25, value - 0.25))} disabled={!document}>−</button>
          <button onClick={() => setZoom(1)} disabled={!document}>{Math.round(zoom * 100)}%</button>
          <button onClick={() => setZoom((value) => Math.min(3, value + 0.25))} disabled={!document}>+</button>
        </div>
      </div>
      <div className="preview-stage">
        {document ? (
          <div className="svg-preview" style={{ transform: `scale(${zoom})` }} dangerouslySetInnerHTML={{ __html: markup }} />
        ) : (
          <div className="preview-empty"><span aria-hidden="true">◇</span><p>Select an SVG from the library.</p></div>
        )}
      </div>
    </section>
  )
}