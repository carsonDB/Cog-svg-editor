import { AgentIndex } from 'cog-core/sandbox'

import { SvgForAI } from './svgForAI'
import type { SvgDocumentSummary } from './svgTypes'

export type SvgAgentPayload = {
  svgText: string
  mode: 'read' | 'write'
}

export type SvgAgentGlobals = {
  svg: SvgForAI
}

export type SvgAgentResult = {
  svgText: string
  document: SvgDocumentSummary
  changed: boolean
}

/**
 * Sandbox entry point for the semantic SVG API.
 *
 * Generated code receives only the `svg` global. The browser DOM, XML parser,
 * and host React state remain outside the generated-code surface.
 */
export default class SvgAgentIndex extends AgentIndex<
  SvgAgentPayload,
  SvgAgentGlobals,
  SvgAgentResult
> {
  private svg?: SvgForAI
  private readonly originalSvgText: string

  constructor(payload: SvgAgentPayload) {
    if (!payload || typeof payload.svgText !== 'string') {
      throw new Error('SvgAgentIndex: svgText is required.')
    }
    if (payload.mode !== 'read' && payload.mode !== 'write') {
      throw new Error('SvgAgentIndex: mode must be "read" or "write".')
    }
    super(payload)
    this.originalSvgText = new SvgForAI(payload.svgText).exportSvg()
  }

  buildAPI(): SvgAgentGlobals {
    this.svg = new SvgForAI(this.originalSvgText)
    return { svg: this.svg }
  }

  toJSON(): SvgAgentResult {
    if (!this.svg) throw new Error('SvgAgentIndex.toJSON: buildAPI() must run first.')
    const candidate = this.svg.exportSvg()
    const svgText = this.payload.mode === 'read' ? this.originalSvgText : candidate
    return {
      svgText,
      document: new SvgForAI(svgText).getDocument(),
      changed: svgText !== this.originalSvgText,
    }
  }
}
