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

export function createSvgChatAgent(args: {
  settings: SvgAgentSettings
  getSelectedDocument: () => SvgDocumentRecord | null
  commitSvg: (documentId: string, svgText: string) => void
}) {
  const cog = createCogCore({
    llm: {
      provider: new OpenRouterProvider(),
      transport: {
        baseUrl: args.settings.baseUrl,
        apiKey: args.settings.apiKey,
      },
      roles: {
        chat: { provider: 'openrouter', model: 'openai/gpt-5.4-mini' },
        execute: { provider: 'openrouter', model: 'google/gemini-3-flash-preview' },
        text: { provider: 'openrouter', model: 'openai/gpt-5.4-mini' },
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
    systemPrompt: SVG_CHAT_SYSTEM_PROMPT,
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
      return {
        forUser: workerResult.summary,
        forAI: {
          documentId: selected.id,
          documentName: selected.name,
          changed: mode === 'write' && workerResult.changed,
          summary,
        },
        written: mode === 'write' && workerResult.changed
          ? [{ operation: 'edit' as const, name: selected.name }]
          : undefined,
      }
    },
  })

  return chatAgent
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
