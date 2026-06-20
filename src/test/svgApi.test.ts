import { describe, expect, it } from 'vitest'

import svgApiSpec from '../generated/api-specs/svg.json'
import SvgAgentIndex from '../svg/svg.api'

const SOURCE = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 120"><circle id="circle" cx="60" cy="60" r="30" fill="orange"/></svg>'

describe('SVG sandbox API entry', () => {
  it('supports one read and one atomic write payload', () => {
    const readIndex = new SvgAgentIndex({ svgText: SOURCE, mode: 'read' })
    const readApi = readIndex.buildAPI()
    expect(readApi.svg.getObject('circle')?.appearance.fill).toBe('orange')
    readApi.svg.updateAppearance('circle', { fill: 'red' })
    expect(readIndex.toJSON()).toMatchObject({ changed: false })

    const writeIndex = new SvgAgentIndex({ svgText: SOURCE, mode: 'write' })
    const writeApi = writeIndex.buildAPI()
    writeApi.svg.updateAppearance('circle', { fill: '#2563eb' })
    writeApi.svg.createText({ id: 'title', x: 100, y: 22, content: 'Blue circle', textAnchor: 'middle' })
    const result = writeIndex.toJSON()

    expect(result.changed).toBe(true)
    expect(result.svgText).toContain('fill="#2563eb"')
    expect(result.svgText).toContain('id="title"')
  })

  it('keeps raw DOM and XML mechanics out of the generated contract', () => {
    const generated = JSON.stringify(svgApiSpec)
    for (const forbidden of ['DOMParser', 'XMLDocument', 'querySelector', 'getAttribute', 'setAttribute']) {
      expect(generated).not.toContain(forbidden)
    }
    expect(generated).toContain('updateAppearance')
    expect(generated).toContain('createText')
  })
})
