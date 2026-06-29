import { ChatAgent } from 'cog-core/chatAgent'
import { OpenRouterProvider } from 'cog-core/llm'
import { createCogCore } from 'cog-core/setup'
import { z } from 'zod'

import type { SvgDocumentRecord } from '../app/svgStore'
import { SvgForAI } from '../svg'
import { SVG_CHAT_SYSTEM_PROMPT } from './prompts'
import { runSvgWorker } from './createSvgWorker'

export type SvgAgentSettings = {
  baseUrl: string
  apiKey?: string
}

type SvgChatSnapshot = {
  selectedDocument: SvgDocumentRecord | null
  snapshotImage?: string
}

export function createSvgChatAgent(args: {
  settings: SvgAgentSettings
  getSelectedDocument: () => SvgDocumentRecord | null
  commitSvg: (documentId: string, svgText: string) => void
}) {
  const getSnapshot = (): SvgChatSnapshot => {
    const selected = args.getSelectedDocument()
    return {
      selectedDocument: selected ? { ...selected } : null,
      snapshotImage: selected ? svgToDataUrl(selected.svgText) : undefined,
    }
  }

  const cog = createCogCore({
    llm: {
      provider: new OpenRouterProvider(),
      transport: {
        baseUrl: args.settings.baseUrl,
        apiKey: args.settings.apiKey,
      },
      roles: {
        chat: { provider: 'openrouter', model: 'openai/gpt-5.4-mini' },
        worker: { provider: 'openrouter', model: 'google/gemini-3-flash-preview' },
        code: { provider: 'openrouter', model: 'deepseek/deepseek-v4-pro' },
        text: { provider: 'openrouter', model: 'openai/gpt-5.4-nano' },
      },
    },
    apiSpecs: {
      svg: async () => await import('../generated/api-specs/svg.json'),
    },
  })

  const chatAgent = new ChatAgent({
    cog,
    namespace: 'cog-svg-editor',
    persistence: true,
    media: true,
    debug: true,
    systemPrompt: SVG_CHAT_SYSTEM_PROMPT,
    versionControl: {
      getSnapshot,
      restoreSnapshot: (snapshot) => {
        const parsed = parseSvgChatSnapshot(snapshot)
        if (!parsed.selectedDocument) return
        args.commitSvg(parsed.selectedDocument.id, parsed.selectedDocument.svgText)
      },
    },
  })

  chatAgent.addTool({
    name: 'get_selected_svg_snapshot',
    description: 'Load the selected SVG semantic summary, raw SVG size, and a current SVG image snapshot without invoking CodeAgent.',
    parameters: z.object({}).strict(),
    callback: async () => {
      const selected = args.getSelectedDocument()
      if (!selected) {
        return {
          forUser: 'No SVG is selected.',
          forAI: { selectedDocument: null },
        }
      }
      const summary = new SvgForAI(selected.svgText).getDocument()
      return {
        forUser: `Snapshot loaded for "${selected.name}".`,
        forAI: {
          selectedDocument: {
            id: selected.id,
            name: selected.name,
            updatedAt: selected.updatedAt,
            bytes: selected.svgText.length,
            summary,
          },
        },
        assets: [{
          name: `${selected.name || 'selected-svg'}-snapshot.svg`,
          mimeType: 'image/svg+xml',
          kind: 'image' as const,
          url: svgToDataUrl(selected.svgText),
        }],
      }
    },
  })

  chatAgent.addTool({
    name: 'work_with_selected_svg',
    description: 'Inspect or edit the selected SVG through a focused WorkerAgent and semantic CodeAgent sandbox.',
    parameters: z.object({
      instruction: z.string().min(1),
      mode: z.enum(['read', 'write']),
    }).strict(),
    callback: async ({ instruction, mode }, { subAgent, setToolState }) => {
      const selected = args.getSelectedDocument()
      if (!selected) {
        return {
          forUser: 'No SVG is selected.',
          forAI: { error: 'no_selected_svg' },
        }
      }

      const sourceText = selected.svgText
      const workerResult = await runSvgWorker({
        cog,
        instruction,
        mode,
        svgText: sourceText,
        subAgent,
        setToolState,
      })

      commitSvgCandidate({
        original: selected,
        current: args.getSelectedDocument(),
        candidateSvgText: workerResult.svgText,
        shouldCommit: mode === 'write' && workerResult.changed,
        commitSvg: args.commitSvg,
      })
      const summary = new SvgForAI(workerResult.svgText).getDocument()
      const snapshotSvgText = mode === 'write' && workerResult.changed ? workerResult.svgText : sourceText
      return {
        forUser: workerResult.summary,
        forAI: {
          documentId: selected.id,
          documentName: selected.name,
          changed: mode === 'write' && workerResult.changed,
          summary,
        },
        assets: [{
          name: `${selected.name || 'selected-svg'}-snapshot.svg`,
          mimeType: 'image/svg+xml',
          kind: 'image' as const,
          url: svgToDataUrl(snapshotSvgText),
        }],
        written: mode === 'write' && workerResult.changed
          ? [{ operation: 'edit' as const, name: selected.name }]
          : undefined,
      }
    },
  })

  return chatAgent
}

function parseSvgChatSnapshot(value: unknown): SvgChatSnapshot {
  return z.object({
    selectedDocument: z.object({
      id: z.string(),
      name: z.string(),
      svgText: z.string(),
      updatedAt: z.number(),
    }).nullable(),
    snapshotImage: z.string().optional(),
  }).strict().parse(value)
}

function svgToDataUrl(svgText: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgText)}`
}

export function commitSvgCandidate(args: {
  original: SvgDocumentRecord
  current: SvgDocumentRecord | null
  candidateSvgText: string
  shouldCommit: boolean
  commitSvg: (documentId: string, svgText: string) => void
}): boolean {
  if (!args.current || args.current.id !== args.original.id || args.current.svgText !== args.original.svgText) {
    throw new Error('The selected SVG changed while the agent was working. The candidate was not committed.')
  }
  if (!args.shouldCommit) return false
  const validated = new SvgForAI(args.candidateSvgText).exportSvg()
  args.commitSvg(args.original.id, validated)
  return true
}
