import type { ChatMessage } from 'cog-core/chatTypes'
import { useEffect, useMemo, useRef, useState } from 'react'

import { createSvgChatAgent, type SvgAgentSettings } from '../agents/createSvgChatAgent'
import { SvgForAI } from '../svg'
import type { SvgDocumentRecord } from './svgStore'

type SvgChatProps = {
  document: SvgDocumentRecord | null
  settings: SvgAgentSettings
  onCommitSvg: (documentId: string, svgText: string) => void
}

export function SvgChat({ document, settings, onCommitSvg }: SvgChatProps) {
  const selectedRef = useRef(document)
  const commitRef = useRef(onCommitSvg)
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [instruction, setInstruction] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [, setRevision] = useState(0)

  selectedRef.current = document
  commitRef.current = onCommitSvg

  const agent = useMemo(() => createSvgChatAgent({
    settings,
    getSelectedDocument: () => selectedRef.current,
    commitSvg: (documentId, svgText) => commitRef.current(documentId, svgText),
  }), [settings.baseUrl, settings.apiKey])

  useEffect(() => {
    setMessages([...agent.messages])
    const refresh = () => {
      setMessages([...agent.messages])
      setRevision((value) => value + 1)
    }
    const offUpdate = agent.onUpdate(refresh)
    const offStream = agent.onStream(refresh)
    return () => {
      offUpdate()
      offStream()
      agent.stop()
    }
  }, [agent])

  const busy = agent.state.status !== 'idle'

  const send = async () => {
    const nextInstruction = instruction.trim()
    if (!nextInstruction || !document || busy) return
    setInstruction('')
    setError(null)
    try {
      const summary = new SvgForAI(document.svgText).getDocument()
      await agent.sendUserMessage(nextInstruction, {
        context: [
          `Selected SVG: ${document.name} (${document.id})`,
          `Document summary: ${JSON.stringify(summary)}`,
          'The selected document may only be changed through work_with_selected_svg.',
        ].join('\n'),
      })
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : String(caught))
    }
  }

  return (
    <aside className="panel chat-panel">
      <div className="panel-heading">
        <div><span className="kicker">CogCore</span><h2>Agent chat</h2></div>
        <span className={`status-dot ${busy ? 'running' : ''}`}>{busy ? 'Working' : 'Ready'}</span>
      </div>
      <div className="chat-body" aria-live="polite">
        {messages.length === 0 && (
          <div className="assistant-message">
            <span className="avatar">C</span>
            <p>{document
              ? `“${document.name}” is ready. Try “Make the circle blue and add a title.”`
              : 'Select a document to start an SVG editing session.'}</p>
          </div>
        )}
        {messages.map((message, index) => <ChatMessageView key={`${message.role}-${index}`} message={message} />)}
        {agent.state.streamText && <div className="chat-message assistant pending">{agent.state.streamText}</div>}
        {agent.state.toolState?.forUser && <div className="chat-progress">{agent.state.toolState.forUser}</div>}
        {error && <div className="chat-error" role="alert">{error}</div>}
      </div>
      <form className="chat-composer" onSubmit={(event) => { event.preventDefault(); void send() }}>
        <textarea
          value={instruction}
          disabled={!document || busy}
          placeholder={document ? 'Ask CogCore to inspect or edit this SVG…' : 'Select an SVG first'}
          rows={3}
          onChange={(event) => setInstruction(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && !event.shiftKey) {
              event.preventDefault()
              void send()
            }
          }}
        />
        {busy
          ? <button type="button" onClick={() => agent.stop()}>Stop</button>
          : <button type="submit" disabled={!document || !instruction.trim()}>Send</button>}
      </form>
    </aside>
  )
}

function ChatMessageView({ message }: { message: ChatMessage }) {
  if (message.role === 'user') return <div className="chat-message user">{message.instruction}</div>
  if (message.role === 'assistant') {
    if (!message.content.trim()) return null
    return <div className="chat-message assistant">{message.content}</div>
  }
  return <div className="chat-message tool">{message.forUser}</div>
}
