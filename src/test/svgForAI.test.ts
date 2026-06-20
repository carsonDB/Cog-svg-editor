import { describe, expect, it } from 'vitest'
import { SvgForAI } from '../svg/svgForAI'

const SOURCE = `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300" viewBox="0 0 400 300"><g id="group" fill="#ff0000" opacity="0.8"><circle id="circle" cx="100" cy="100" r="40"/><rect x="180" y="60" width="80" height="80"/></g></svg>`

describe('SvgForAI', () => {
  it('returns stable IDs and effective inherited appearance', () => {
    const svg = new SvgForAI(SOURCE)
    const objects = svg.listObjects()
    expect(objects).toHaveLength(3)
    expect(objects[2].id).toMatch(/^rect-/)
    expect(svg.getObject('circle')).toMatchObject({ type:'circle', appearance:{ fill:'#ff0000', opacity:0.8 }, geometry:{ cx:100, cy:100, r:40 } })
  })
  it('creates and updates semantic objects', () => {
    const svg = new SvgForAI(SOURCE)
    const title = svg.createText({ x:200, y:30, content:'Hello', textAnchor:'middle' })
    svg.updateAppearance('circle', { fill:'#2563eb', stroke:'#172033', strokeWidth:3 })
    svg.updateTransform(title.id, { value:'rotate(-5 200 30)' })
    expect(svg.getObject('circle')?.appearance.fill).toBe('#2563eb')
    expect(svg.getObject(title.id)?.text?.content).toBe('Hello')
    expect(svg.exportSvg()).toContain('rotate(-5 200 30)')
  })
  it('does not partially commit failed edits', () => {
    const svg = new SvgForAI(SOURCE)
    const before = svg.exportSvg()
    expect(() => svg.updateAppearance('circle', { fill:'#000', opacity:2 })).toThrow('opacity')
    expect(svg.exportSvg()).toBe(before)
  })
  it('supports duplication, ordering, and removal', () => {
    const svg = new SvgForAI(SOURCE)
    const copy = svg.duplicateObject('circle')
    svg.arrange(copy.id, 'back')
    svg.removeObjects(['circle'])
    expect(svg.getObject('circle')).toBeNull()
    expect(svg.getObject(copy.id)).not.toBeNull()
  })
})