type TopBarProps = {
  hasSelection: boolean
  onNew: () => void
  onImportText: () => void
  onImportFile: () => void
  onRename: () => void
  onDownload: () => void
  onDelete: () => void
  onSettings: () => void
}

export function TopBar({ hasSelection, onNew, onImportText, onImportFile, onRename, onDownload, onDelete, onSettings }: TopBarProps) {
  return (
    <header className="topbar">
      <div className="brand">
        <span className="brand-mark" aria-hidden="true">C</span>
        <div><strong>Cog SVG Editor</strong><span>Semantic SVG workspace</span></div>
      </div>
      <nav className="topbar-actions" aria-label="Document actions">
        <button className="primary" onClick={onNew}>New</button>
        <button onClick={onImportFile}>Import file</button>
        <button onClick={onImportText}>Paste SVG</button>
        <button disabled={!hasSelection} onClick={onRename}>Rename</button>
        <button disabled={!hasSelection} onClick={onDownload}>Download</button>
        <button className="danger" disabled={!hasSelection} onClick={onDelete}>Delete</button>
        <button onClick={onSettings}>Settings / About</button>
      </nav>
    </header>
  )
}
