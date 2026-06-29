import { Button } from '../ui/button'

type TopBarProps = {
  hasSelection: boolean
  onNew: () => void
  onImportText: () => void
  onImportFile: () => void
  onSettings: () => void
  onDashboard: () => void
}

export function TopBar({ hasSelection, onNew, onImportText, onImportFile, onSettings, onDashboard }: TopBarProps) {
  return (
    <header className="topbar">
      <div className="brand">
        <img className="brand-mark" src="/icon.png" alt="" aria-hidden="true" />
        <div><strong>Cog SVG Editor</strong><span>Semantic SVG workspace</span></div>
      </div>
      <nav className="topbar-actions" aria-label="Document actions">
        <Button onClick={onNew}>New</Button>
        <Button variant="outline" onClick={onImportFile}>Import file</Button>
        <Button variant="outline" onClick={onImportText}>Paste SVG</Button>
        <Button variant="ghost" onClick={onDashboard}>Dashboard</Button>
        <Button variant="secondary" onClick={onSettings}>{hasSelection ? 'Settings' : 'Set API key'}</Button>
      </nav>
    </header>
  )
}
