import { CodeAgent } from 'cog-core/codeAgent'
import type { SubAgentHelper } from 'cog-core/agent'
import type { CogCore } from 'cog-core/setup'
import type { ToolState } from 'cog-core/chatTypes'
import { z } from 'zod'

import svgApiSpec from '../generated/api-specs/svg.json'
import { normalizeSvg } from '../svg'
import type { SvgAgentPayload, SvgAgentResult } from '../svg/svg.api'
import { SVG_CODE_SYSTEM_PROMPT } from './prompts'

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
  args.setToolState({ forUser: 'Delegating to the SVG code agent...', path: ['svg', 'code'] })
  const codeAgent = args.subAgent(CodeAgent, {
    cog: args.cog,
    persistence: false,
    debug: true,
    systemPrompt: SVG_CODE_SYSTEM_PROMPT,
    api: {
      entryPoint: 'svg',
      sandbox: createSvgSandboxWorker,
      apiSpec: svgApiSpec,
    },
  })

  const execution = await codeAgent.getCodeExecutionResult({
    instruction: args.instruction,
    context: [
      `Requested mode: ${args.mode}.`,
      'Use only the semantic global named svg.',
      args.mode === 'read'
        ? 'Inspect the document without changing it.'
        : 'Make the requested change, then leave the complete result in the svg API instance.',
      `The selected SVG has ${countSvgDescendants(args.svgText)} descendant elements.`,
    ].join('\n'),
    payload: {
      svgText: args.svgText,
      mode: args.mode,
    } satisfies SvgAgentPayload,
    mode: args.mode,
  })
  const candidate = parseSvgAgentResult(execution.result.toJSONResult)
  return {
    summary: execution.resultText || (candidate.changed ? 'SVG candidate validated.' : 'SVG inspection completed.'),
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

function countSvgDescendants(svgText: string): number {
  try {
    return new DOMParser().parseFromString(svgText, 'image/svg+xml').getElementsByTagName('*').length - 1
  } catch {
    return 0
  }
}
