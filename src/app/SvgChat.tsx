import { Chatbox, type ChatboxMenuItem } from 'cog-core/chatbox'
import type { ChatStatus, ToolAIResult } from 'cog-core/chatTypes'
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'

import { createSvgChatAgent, type SvgAgentSettings } from '../agents/createSvgChatAgent'
import { Button } from '../ui/button'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '../ui/sheet'
import { SvgForAI } from '../svg'
import type { SvgDocumentRecord } from './svgStore'

type SvgChatProps = {
  document: SvgDocumentRecord | null
  settings: SvgAgentSettings
  onCommitSvg: (documentId: string, svgText: string) => void
  onOpenSettings: () => void
}

type UsageStats = {
  inputTokens: number
  outputTokens: number
  cached_tokens: number
  totalCost: number
}

export function SvgChat({ document, settings, onCommitSvg, onOpenSettings }: SvgChatProps) {
  const selectedRef = useRef(document)
  const commitRef = useRef(onCommitSvg)
  const [dashboardOpen, setDashboardOpen] = useState(false)

  selectedRef.current = document
  commitRef.current = onCommitSvg

  const hasKey = Boolean(settings.apiKey?.trim())
  const agent = useMemo(() => {
    if (!hasKey) return null
    return createSvgChatAgent({
      settings,
      getSelectedDocument: () => selectedRef.current,
      commitSvg: (documentId, svgText) => commitRef.current(documentId, svgText),
    })
  }, [hasKey, settings.baseUrl, settings.apiKey])

  useEffect(() => () => agent?.stop(), [agent])

  useSyncExternalStore(
    (onStoreChange) => {
      if (!agent) return () => undefined
      const offUpdate = agent.onUpdate(onStoreChange)
      const offStream = agent.onStream(onStoreChange)
      return () => {
        offStream()
        offUpdate()
      }
    },
    () => {
      if (!agent) return 'no-agent'
      return `${agent.messages?.length ?? 0}|${agent.state.status}|${agent.state.streamText.length}|${agent.state.toolState?.forUser ?? ''}`
    },
    () => 'server',
  )

  const status = useMemo<ChatStatus>(() => {
    if (!document) return { forUser: ['No SVG selected'], forAI: { selectedDocument: null } }
    let summary: ToolAIResult = null
    try {
      summary = new SvgForAI(document.svgText).getDocument() as ToolAIResult
    } catch (caught) {
      summary = { error: caught instanceof Error ? caught.message : String(caught) }
    }
    return {
      forUser: [document.name],
      forAI: {
        selectedDocument: {
          id: document.id,
          name: document.name,
          updatedAt: document.updatedAt,
          summary,
        },
        instruction: 'Use work_with_selected_svg for reading or editing the selected SVG.',
      },
    }
  }, [document])

  if (!hasKey || !agent) {
    return (
      <aside className="panel chat-panel setup-panel">
        <div className="panel-heading">
          <div><span className="kicker">CogCore</span><h2>Agent chat</h2></div>
        </div>
        <div className="setup-card">
          <img src="/icon.png" alt="" aria-hidden="true" />
          <h2>Connect your model provider.</h2>
          <p>Cog SVG Editor is BYOK. Add your OpenRouter key before starting an editing chat.</p>
          <Button onClick={onOpenSettings}>Set API key</Button>
        </div>
      </aside>
    )
  }

  const latestStats = sanitizeStats(agent.getLatestTurnStats?.())
  const sessionStats = sanitizeStats(agent.getAggregatedStats?.() ?? agent.getLatestTurnStats?.())
  const latestMs = typeof agent.getLatestTurnExecutionTimeMs === 'function' ? agent.getLatestTurnExecutionTimeMs() : 0

  const menuItems: ChatboxMenuItem[] = [
    { key: 'usage-dashboard', label: 'Usage dashboard', onSelect: () => setDashboardOpen(true), icon: <span aria-hidden="true">#</span> },
    { key: 'settings', label: 'Settings', onSelect: onOpenSettings, icon: <span aria-hidden="true">*</span> },
  ]

  return (
    <aside className="panel chat-panel">
      <div className="panel-heading">
        <div><span className="kicker">CogCore</span><h2>Agent chat</h2></div>
        <span className={`status-dot ${agent.state.status !== 'idle' ? 'running' : ''}`}>{agent.state.status === 'idle' ? 'Ready' : 'Working'}</span>
      </div>
      <div className="chatbox-shell">
        <Chatbox
          agent={agent}
          status={status}
          rows={3}
          placeholder={document ? 'Ask CogCore to inspect or edit this SVG' : 'Select an SVG first'}
          defaultMessage={document ? `${document.name} is ready. Try: make the circle blue and add a title.` : 'Select a document to start an SVG editing session.'}
          className="svg-cog-chatbox"
          menuItems={menuItems}
        />
      </div>
      <Sheet open={dashboardOpen} onOpenChange={setDashboardOpen}>
        <SheetContent className="dashboard-sheet">
          <SheetHeader>
            <SheetTitle>Usage dashboard</SheetTitle>
            <SheetDescription>Token, cost, and timing snapshot for this SVG chat session.</SheetDescription>
          </SheetHeader>
          <div className="dashboard-grid">
            <UsageCard label="Latest input" value={latestStats.inputTokens.toLocaleString()} />
            <UsageCard label="Latest output" value={latestStats.outputTokens.toLocaleString()} />
            <UsageCard label="Session cost" value={`$${sessionStats.totalCost.toFixed(4)}`} />
            <UsageCard label="Latest time" value={latestMs ? `${Math.round(latestMs / 100) / 10}s` : 'None'} />
          </div>
          <div className="usage-table">
            <UsageRow label="Session input tokens" value={sessionStats.inputTokens.toLocaleString()} />
            <UsageRow label="Session output tokens" value={sessionStats.outputTokens.toLocaleString()} />
            <UsageRow label="Cached tokens" value={sessionStats.cached_tokens.toLocaleString()} />
            <UsageRow label="Provider" value="OpenRouter BYOK" />
          </div>
        </SheetContent>
      </Sheet>
    </aside>
  )
}

function UsageCard({ label, value }: { label: string; value: string }) {
  return <div className="metric-card"><span>{label}</span><strong>{value}</strong></div>
}

function UsageRow({ label, value }: { label: string; value: string }) {
  return <div className="usage-row"><span>{label}</span><strong>{value}</strong></div>
}

function sanitizeStats(stats?: Partial<UsageStats> | null): UsageStats {
  const toNumber = (value: unknown) => {
    const next = Number(value)
    return Number.isFinite(next) && next > 0 ? next : 0
  }
  return {
    inputTokens: toNumber(stats?.inputTokens),
    outputTokens: toNumber(stats?.outputTokens),
    cached_tokens: toNumber(stats?.cached_tokens),
    totalCost: toNumber(stats?.totalCost),
  }
}
