import { useMemo, useRef, useState } from 'react'

import type { SvgAgentSettings } from '../agents/createSvgChatAgent'
import { Button } from '../ui/button'
import { Input } from '../ui/input'
import { Label } from '../ui/label'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '../ui/sheet'
import { SvgChat } from './SvgChat'
import { SvgList } from './SvgList'
import { SvgPreview } from './SvgPreview'
import { TopBar } from './TopBar'
import { useSvgStore, type SvgDocumentRecord } from './svgStore'

export const APP_TITLE = 'Cog SVG Editor'
const AGENT_SETTINGS_KEY = 'cog-svg-editor.agent-settings.v1'

type SheetView = 'new' | 'paste' | 'settings' | 'dashboard' | null

export function App() {
  const store = useSvgStore()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [error, setError] = useState<string | null>(null)
  const [activeSheet, setActiveSheet] = useState<SheetView>(null)
  const [newName, setNewName] = useState('Untitled SVG')
  const [pastedSvg, setPastedSvg] = useState('')
  const [settingsDraft, setSettingsDraft] = useState<SvgAgentSettings>(() => loadAgentSettings())
  const [agentSettings, setAgentSettings] = useState<SvgAgentSettings>(() => loadAgentSettings())

  const attempt = (action: () => void) => {
    try {
      action()
      setError(null)
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : String(caught))
    }
  }

  const openSheet = (sheet: SheetView) => {
    if (sheet === 'settings') setSettingsDraft(agentSettings)
    if (sheet === 'new') setNewName('Untitled SVG')
    if (sheet === 'paste') setPastedSvg('')
    setActiveSheet(sheet)
  }

  const createDocument = () => {
    attempt(() => store.addDocument(newName))
    setActiveSheet(null)
  }

  const importText = () => {
    attempt(() => store.addDocument('Imported SVG', pastedSvg))
    setActiveSheet(null)
  }

  const importFile = async (file: File) => {
    try {
      const text = await file.text()
      store.addDocument(file.name.replace(/\.svg$/i, ''), text)
      setError(null)
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : String(caught))
    }
  }

  const renameDocument = (document: SvgDocumentRecord, name: string) => {
    attempt(() => store.renameDocument(document.id, name))
  }

  const deleteDocument = (document: SvgDocumentRecord) => {
    if (window.confirm(`Delete "${document.name}"?`)) store.deleteDocument(document.id)
  }

  const downloadDocument = (document: SvgDocumentRecord) => {
    const blob = new Blob([document.svgText], { type: 'image/svg+xml' })
    const url = URL.createObjectURL(blob)
    const link = window.document.createElement('a')
    link.href = url
    link.download = `${safeFilename(document.name)}.svg`
    link.click()
    URL.revokeObjectURL(url)
  }

  const saveSettings = () => {
    const next = {
      baseUrl: settingsDraft.baseUrl.trim() || '/ai',
      apiKey: settingsDraft.apiKey?.trim() || undefined,
    }
    localStorage.setItem(AGENT_SETTINGS_KEY, JSON.stringify(next))
    setAgentSettings(next)
    setActiveSheet(null)
  }

  const dashboardStats = useMemo(() => buildDashboardStats(store.documents), [store.documents])

  return (
    <main className="workspace-shell">
      <TopBar
        hasSelection={Boolean(store.selectedDocument)}
        onNew={() => openSheet('new')}
        onImportText={() => openSheet('paste')}
        onImportFile={() => fileInputRef.current?.click()}
        onSettings={() => openSheet('settings')}
        onDashboard={() => openSheet('dashboard')}
      />
      <input
        ref={fileInputRef}
        className="visually-hidden"
        type="file"
        accept=".svg,image/svg+xml"
        onChange={(event) => {
          const file = event.target.files?.[0]
          if (file) void importFile(file)
          event.target.value = ''
        }}
      />
      {error && <div className="error-banner" role="alert"><strong>Could not open SVG.</strong><span>{error}</span><Button variant="ghost" size="sm" onClick={() => setError(null)}>Dismiss</Button></div>}
      <div className="workspace-grid">
        <SvgList
          documents={store.documents}
          selectedId={store.selectedDocument?.id ?? null}
          onSelect={store.selectDocument}
          onRename={renameDocument}
          onDownload={downloadDocument}
          onDelete={deleteDocument}
        />
        <SvgPreview document={store.selectedDocument} />
        <SvgChat
          document={store.selectedDocument}
          settings={agentSettings}
          onCommitSvg={store.updateSvg}
          onOpenSettings={() => openSheet('settings')}
        />
      </div>

      <Sheet open={activeSheet === 'new'} onOpenChange={(open) => setActiveSheet(open ? 'new' : null)}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle>New SVG</SheetTitle>
            <SheetDescription>Create a blank canvas in the current workspace.</SheetDescription>
          </SheetHeader>
          <form className="sheet-form" onSubmit={(event) => { event.preventDefault(); createDocument() }}>
            <Label htmlFor="new-svg-name">Name</Label>
            <Input id="new-svg-name" value={newName} onChange={(event) => setNewName(event.target.value)} autoFocus />
            <Button type="submit">Create</Button>
          </form>
        </SheetContent>
      </Sheet>

      <Sheet open={activeSheet === 'paste'} onOpenChange={(open) => setActiveSheet(open ? 'paste' : null)}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle>Paste SVG</SheetTitle>
            <SheetDescription>Import raw SVG markup into a new canvas.</SheetDescription>
          </SheetHeader>
          <form className="sheet-form" onSubmit={(event) => { event.preventDefault(); importText() }}>
            <Label htmlFor="paste-svg-source">SVG source</Label>
            <textarea id="paste-svg-source" className="ui-textarea code-textarea" value={pastedSvg} onChange={(event) => setPastedSvg(event.target.value)} autoFocus />
            <Button type="submit" disabled={!pastedSvg.trim()}>Import</Button>
          </form>
        </SheetContent>
      </Sheet>

      <Sheet open={activeSheet === 'settings'} onOpenChange={(open) => setActiveSheet(open ? 'settings' : null)}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle>BYOK settings</SheetTitle>
            <SheetDescription>Your OpenRouter key is stored only in this browser profile and sent with each relay request.</SheetDescription>
          </SheetHeader>
          <form className="sheet-form" onSubmit={(event) => { event.preventDefault(); saveSettings() }}>
            <Label htmlFor="agent-base-url">Relay URL</Label>
            <Input id="agent-base-url" value={settingsDraft.baseUrl} onChange={(event) => setSettingsDraft((current) => ({ ...current, baseUrl: event.target.value }))} />
            <Label htmlFor="agent-api-key">OpenRouter API key</Label>
            <Input id="agent-api-key" type="password" value={settingsDraft.apiKey ?? ''} onChange={(event) => setSettingsDraft((current) => ({ ...current, apiKey: event.target.value }))} placeholder="sk-or-..." />
            <Button type="submit">Save settings</Button>
          </form>
        </SheetContent>
      </Sheet>

      <Sheet open={activeSheet === 'dashboard'} onOpenChange={(open) => setActiveSheet(open ? 'dashboard' : null)}>
        <SheetContent className="dashboard-sheet">
          <SheetHeader>
            <SheetTitle>Workspace dashboard</SheetTitle>
            <SheetDescription>Current local SVG workspace summary.</SheetDescription>
          </SheetHeader>
          <div className="dashboard-grid">
            <MetricCard label="Canvases" value={String(dashboardStats.count)} />
            <MetricCard label="Total source" value={`${dashboardStats.totalKb} KB`} />
            <MetricCard label="Latest update" value={dashboardStats.latestLabel} />
          </div>
          <div className="dashboard-list">
            {store.documents.map((document) => (
              <div className="dashboard-row" key={document.id}>
                <span>{document.name}</span>
                <small>{new Date(document.updatedAt).toLocaleString()}</small>
              </div>
            ))}
          </div>
        </SheetContent>
      </Sheet>
    </main>
  )
}

function MetricCard({ label, value }: { label: string; value: string }) {
  return <div className="metric-card"><span>{label}</span><strong>{value}</strong></div>
}

function loadAgentSettings(): SvgAgentSettings {
  const fallback: SvgAgentSettings = {
    baseUrl: import.meta.env.VITE_AI_URL || '/ai',
    apiKey: import.meta.env.VITE_AI_API_KEY || undefined,
  }
  try {
    const stored = JSON.parse(localStorage.getItem(AGENT_SETTINGS_KEY) || 'null') as Partial<SvgAgentSettings> | null
    if (!stored || typeof stored.baseUrl !== 'string' || !stored.baseUrl.trim()) return fallback
    return {
      baseUrl: stored.baseUrl.trim(),
      apiKey: typeof stored.apiKey === 'string' && stored.apiKey.trim() ? stored.apiKey.trim() : undefined,
    }
  } catch {
    return fallback
  }
}

function safeFilename(value: string): string {
  return value.trim().replace(/[^A-Za-z0-9._-]+/g, '-') || 'drawing'
}

function buildDashboardStats(documents: SvgDocumentRecord[]) {
  const latest = documents.reduce<SvgDocumentRecord | null>((current, document) => {
    if (!current || document.updatedAt > current.updatedAt) return document
    return current
  }, null)
  return {
    count: documents.length,
    totalKb: Math.max(1, Math.round(documents.reduce((total, document) => total + document.svgText.length, 0) / 1024)),
    latestLabel: latest ? new Date(latest.updatedAt).toLocaleDateString() : 'None',
  }
}
