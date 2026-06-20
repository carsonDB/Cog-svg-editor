import { describe, expect, it, vi } from 'vitest'

import { commitSvgCandidate } from '../agents/createSvgChatAgent'
import type { SvgDocumentRecord } from '../app/svgStore'
import SvgAgentIndex from '../svg/svg.api'

const SOURCE = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 180"><circle id="circle" cx="150" cy="100" r="48" fill="orange"/></svg>'

describe('agent edit integration', () => {
  it('handles “make the circle blue and add a title” as one validated commit', () => {
    const sandboxEntry = new SvgAgentIndex({ svgText: SOURCE, mode: 'write' })
    const { svg } = sandboxEntry.buildAPI()
    svg.updateAppearance('circle', { fill: '#2563eb' })
    svg.createText({ id: 'title', x: 150, y: 30, content: 'Blue circle', textAnchor: 'middle', fontSize: 20 })
    const candidate = sandboxEntry.toJSON()

    const original: SvgDocumentRecord = { id: 'doc-1', name: 'Circle', svgText: SOURCE, updatedAt: 1 }
    const commitSvg = vi.fn()
    expect(commitSvgCandidate({
      original,
      current: original,
      candidateSvgText: candidate.svgText,
      shouldCommit: candidate.changed,
      commitSvg,
    })).toBe(true)
    expect(commitSvg).toHaveBeenCalledTimes(1)
    expect(commitSvg.mock.calls[0][1]).toContain('fill="#2563eb"')
    expect(commitSvg.mock.calls[0][1]).toContain('Blue circle')
  })

  it('rejects a stale candidate without changing host state', () => {
    const original: SvgDocumentRecord = { id: 'doc-1', name: 'Circle', svgText: SOURCE, updatedAt: 1 }
    const current = { ...original, svgText: SOURCE.replace('orange', 'green'), updatedAt: 2 }
    const commitSvg = vi.fn()

    expect(() => commitSvgCandidate({
      original,
      current,
      candidateSvgText: SOURCE.replace('orange', 'blue'),
      shouldCommit: true,
      commitSvg,
    })).toThrow('changed while the agent was working')
    expect(commitSvg).not.toHaveBeenCalled()
  })
})
