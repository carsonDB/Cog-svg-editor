import { CodeAgent } from 'cog-core/codeAgent'
import type { SubAgentHelper } from 'cog-core/agent'
import type { CogCore } from 'cog-core/setup'
import { WorkerAgent } from 'cog-core/workerAgent'
import type { ToolState } from 'cog-core/chatTypes'
import { z } from 'zod'

import svgApiSpec from '../generated/api-specs/svg.json'
import { normalizeSvg } from '../svg'
import type { SvgAgentPayload, SvgAgentResult } from '../svg/svg.api'
import { SVG_WORKER_SYSTEM_PROMPT } from './prompts'

export type SvgWorkerResult = {
  summary: string
  changed: boolean
  svgText: string
}

const createSvgSandboxWorker = () => new Worker(
  new URL('../sandbox/svg.worker.ts', import.meta.url),
  { type: 'module' },
)

export async function runSvgWorker(args: {
  cog: CogCore
  instruction: string
  svgText: string
  mode: 'read' | 'write'
  subAgent: SubAgentHelper
  setToolState: (state?: ToolState | null) => void
}): Promise<SvgWorkerResult> {
  let candidate: SvgAgentResult | undefined

  const worker = args.subAgent(WorkerAgent, {
    cog: args.cog,
    persistence: false,
    systemPrompt: SVG_WORKER_SYSTEM_PROMPT,
  })

  worker.addTool({
    name: 'run_svg_code',
    description: 'Delegate one semantic SVG inspection or edit to CodeAgent and the isolated SVG sandbox.',
    parameters: z.object({
      instruction: z.string().min(1),
    }).strict(),
    callback: async ({ instruction }, { subAgent, setToolState }) => {
      setToolState({ forUser: args.mode === 'write' ? 'Editing SVG in the sandbox…' : 'Inspecting SVG in the sandbox…', path: ['svg', 'code'] })
      const codeAgent = subAgent(CodeAgent, {
        persistence: false,
        api: {
          entryPoint: 'svg',
          sandbox: createSvgSandboxWorker,
          apiSpec: svgApiSpec,
        },
      })
      const execution = await codeAgent.getCodeExecutionResult({
        instruction,
        context: [
          `Requested mode: ${args.mode}.`,
          'Use only the semantic global named svg.',
          args.mode === 'read'
            ? 'Inspect the document without changing it.'
            : 'Make the requested change, then leave the complete result in the svg API instance.',
        ].join('\n'),
        payload: {
          svgText: args.svgText,
          mode: args.mode,
        } satisfies SvgAgentPayload,
        mode: args.mode,
      })
      candidate = parseSvgAgentResult(execution.result.toJSONResult)
      return {
        forUser: candidate.changed ? 'SVG candidate validated.' : 'SVG inspection completed.',
        forAI: {
          changed: candidate.changed,
          document: candidate.document,
          logs: execution.result.logs,
        },
      }
    },
  })

  worker.onReturn({
    parameters: z.object({
      summary: z.string().min(1),
      changed: z.boolean(),
    }).strict(),
    callback: (response) => ({
      accepted: Boolean(candidate) && response.changed === candidate?.changed,
      forUser: candidate ? response.summary : 'Run the SVG code tool before returning.',
      forAI: candidate
        ? { ...response, validated: true }
        : { error: 'missing_svg_execution', message: 'run_svg_code was not called.' },
    }),
  })

  args.setToolState({ forUser: 'Delegating to the SVG worker…', path: ['svg'] })
  const result = await worker.sendInstruction(args.instruction, {
    context: `The selected SVG has ${new DOMParser().parseFromString(args.svgText, 'image/svg+xml').getElementsByTagName('*').length - 1} descendant elements.`,
  })
  if (!candidate) throw new Error('SVG worker returned without a sandbox result.')
  const response = z.object({ summary: z.string().min(1), changed: z.boolean() }).parse(result.response)
  return {
    summary: response.summary,
    changed: candidate.changed,
    svgText: candidate.svgText,
  }
}

export function parseSvgAgentResult(value: unknown): SvgAgentResult {
  const parsed = z.object({
    svgText: z.string().min(1),
    document: z.object({
      width: z.number().nullable(),
      height: z.number().nullable(),
      viewBox: z.string().nullable(),
      objectCount: z.number().int().nonnegative(),
    }).strict(),
    changed: z.boolean(),
  }).strict().parse(value)
  return {
    ...parsed,
    svgText: normalizeSvg(parsed.svgText),
  }
}
