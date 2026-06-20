import type { SvgDocumentRecord } from './svgStore'

type SvgListProps = {
  documents: SvgDocumentRecord[]
  selectedId: string | null
  onSelect: (id: string) => void
}

export function SvgList({ documents, selectedId, onSelect }: SvgListProps) {
  return (
    <aside className="panel document-panel">
      <div className="panel-heading"><div><span className="kicker">Library</span><h2>SVG documents</h2></div><span className="count">{documents.length}</span></div>
      <div className="document-list">
        {documents.length ? documents.map((document) => (
          <button
            className={`document-card ${document.id === selectedId ? 'selected' : ''}`}
            key={document.id}
            onClick={() => onSelect(document.id)}
          >
            <span className="document-icon" aria-hidden="true">◇</span>
            <span><strong>{document.name}</strong><small>{new Date(document.updatedAt).toLocaleString()}</small></span>
          </button>
        )) : <p className="empty-copy">Create or import an SVG to begin.</p>}
      </div>
    </aside>
  )
}