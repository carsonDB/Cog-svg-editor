import { describe, expect, it } from 'vitest'
import { createInitialWorkspace, loadWorkspace } from '../app/svgStore'

describe('SVG workspace persistence', () => {
  it('creates a valid example workspace', () => {
    const workspace = createInitialWorkspace()
    expect(workspace.documents).toHaveLength(1)
    expect(workspace.documents[0].svgText).toContain('<svg')
    expect(workspace.selectedId).toBe(workspace.documents[0].id)
  })
  it('recovers safely from invalid local data', () => expect(loadWorkspace({ getItem: () => '{broken' }).documents).toHaveLength(1))
})