import { useState } from 'react'

import { Button } from '../ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '../ui/dropdown-menu'
import { Input } from '../ui/input'
import { Label } from '../ui/label'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '../ui/sheet'
import type { SvgDocumentRecord } from './svgStore'

type SvgListProps = {
  documents: SvgDocumentRecord[]
  selectedId: string | null
  onSelect: (id: string) => void
  onRename: (document: SvgDocumentRecord, name: string) => void
  onDownload: (document: SvgDocumentRecord) => void
  onDelete: (document: SvgDocumentRecord) => void
}

export function SvgList({ documents, selectedId, onSelect, onRename, onDownload, onDelete }: SvgListProps) {
  const [renaming, setRenaming] = useState<SvgDocumentRecord | null>(null)
  const [renameDraft, setRenameDraft] = useState('')

  const openRename = (document: SvgDocumentRecord) => {
    setRenaming(document)
    setRenameDraft(document.name)
  }

  const commitRename = () => {
    if (!renaming) return
    onRename(renaming, renameDraft)
    setRenaming(null)
  }

  return (
    <aside className="panel document-panel">
      <div className="panel-heading"><div><span className="kicker">Library</span><h2>SVG documents</h2></div><span className="count">{documents.length}</span></div>
      <div className="document-list">
        {documents.length ? documents.map((document) => (
          <div className={`document-row ${document.id === selectedId ? 'selected' : ''}`} key={document.id}>
            <button className="document-card" onClick={() => onSelect(document.id)}>
              <span className="document-icon" aria-hidden="true">SVG</span>
              <span><strong>{document.name}</strong><small>{new Date(document.updatedAt).toLocaleString()}</small></span>
            </button>
            <DropdownMenu>
              <DropdownMenuTrigger className="document-more" aria-label={`More actions for ${document.name}`}>...</DropdownMenuTrigger>
              <DropdownMenuContent>
                <DropdownMenuItem onClick={() => openRename(document)}>Rename</DropdownMenuItem>
                <DropdownMenuItem onClick={() => onDownload(document)}>Download</DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem className="danger-item" onClick={() => onDelete(document)}>Delete</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        )) : <p className="empty-copy">Create or import an SVG to begin.</p>}
      </div>

      <Sheet open={Boolean(renaming)} onOpenChange={(open) => { if (!open) setRenaming(null) }}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle>Rename canvas</SheetTitle>
            <SheetDescription>Update the display name for this SVG.</SheetDescription>
          </SheetHeader>
          <form className="sheet-form" onSubmit={(event) => { event.preventDefault(); commitRename() }}>
            <Label htmlFor="rename-svg-name">Name</Label>
            <Input id="rename-svg-name" value={renameDraft} onChange={(event) => setRenameDraft(event.target.value)} autoFocus />
            <Button type="submit">Save name</Button>
          </form>
        </SheetContent>
      </Sheet>
    </aside>
  )
}
