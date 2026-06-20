import { useRef, useState } from 'react'

import type { SvgAgentSettings } from '../agents/createSvgChatAgent'
import { SvgChat } from './SvgChat'
import { SvgList } from './SvgList'
import { SvgPreview } from './SvgPreview'
import { TopBar } from './TopBar'
import { useSvgStore } from './svgStore'

export const APP_TITLE = 'Cog SVG Editor'
const AGENT_SETTINGS_KEY = 'cog-svg-editor.agent-settings.v1'

export function App() {
  const store = useSvgStore()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [error, setError] = useState<string | null>(null)
  const [agentSettings, setAgentSettings] = useState<SvgAgentSettings>(() => loadAgentSettings())

  const attempt = (action: () => void) => {
    try {
      action()
      setError(null)
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : String(caught))
    }
  }

  const createDocument = () => {
    const name = window.prompt('Name the new SVG', 'Untitled SVG')
    if (name !== null) attempt(() => store.addDocument(name))
  }

  const importText = () => {
    const svgText = window.prompt('Paste SVG source')
    if (svgText) attempt(() => store.addDocument('Imported SVG', svgText))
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

  const renameDocument = () => {
    if (!store.selectedDocument) return
    const name = window.prompt('Rename SVG', store.selectedDocument.name)
    if (name !== null) store.renameDocument(store.selectedDocument.id, name)
  }

  const deleteDocument = () => {
    if (!store.selectedDocument) return
    if (window.confirm(`Delete “${store.selectedDocument.name}”?`)) store.deleteDocument(store.selectedDocument.id)
  }

  const downloadDocument = () => {
    if (!store.selectedDocument) return
    const blob = new Blob([store.selectedDocument.svgText], { type: 'image/svg+xml' })
    const url = URL.createObjectURL(blob)
    const link = window.document.createElement('a')
    link.href = url
    link.download = `${safeFilename(store.selectedDocument.name)}.svg`
    link.click()
    URL.revokeObjectURL(url)
  }

  const editSettings = () => {
    const baseUrl = window.prompt('CogCore AI relay URL. Use /ai for a same-origin relay.', agentSettings.baseUrl)
    if (baseUrl === null) return
    const apiKey = window.prompt('Optional API key. It is stored only in this browser profile.', agentSettings.apiKey ?? '')
    if (apiKey === null) return
    const next = { baseUrl: baseUrl.trim() || '/ai', apiKey: apiKey.trim() || undefined }
    localStorage.setItem(AGENT_SETTINGS_KEY, JSON.stringify(next))
    setAgentSettings(next)
  }

  return (
    <main className="workspace-shell">
      <TopBar
        hasSelection={Boolean(store.selectedDocument)}
        onNew={createDocument}
        onImportText={importText}
        onImportFile={() => fileInputRef.current?.click()}
        onRename={renameDocument}
        onDownload={downloadDocument}
        onDelete={deleteDocument}
        onSettings={editSettings}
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
      {error && <div className="error-banner" role="alert"><strong>Could not open SVG.</strong><span>{error}</span><button onClick={() => setError(null)}>Dismiss</button></div>}
      <div className="workspace-grid">
        <SvgList documents={store.documents} selectedId={store.selectedDocument?.id ?? null} onSelect={store.selectDocument} />
        <SvgPreview document={store.selectedDocument} />
        <SvgChat document={store.selectedDocument} settings={agentSettings} onCommitSvg={store.updateSvg} />
      </div>
    </main>
  )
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
