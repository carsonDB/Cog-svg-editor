import { describe, expect, it } from 'vitest'
import { sanitizeSvg } from '../svg/svgSanitizer'

describe('sanitizeSvg', () => {
  it('removes active content and external resources while preserving local fragments', () => {
    const result = sanitizeSvg(`<svg xmlns="http://www.w3.org/2000/svg" onclick="alert(1)"><script>alert(1)</script><foreignObject><div>unsafe</div></foreignObject><rect id="safe" fill="url(#paint)"/><path id="bad" href="https://example.com/a.svg" style="fill:url(https://example.com/x.svg)"/></svg>`)
    expect(result.svgText).not.toContain('<script')
    expect(result.svgText).not.toContain('foreignObject')
    expect(result.svgText).not.toContain('onclick')
    expect(result.svgText).not.toContain('https://example.com')
    expect(result.svgText).toContain('url(#paint)')
    expect(result.warnings.length).toBeGreaterThan(0)
  })
  it('rejects non-SVG input', () => expect(() => sanitizeSvg('<html></html>')).toThrow('root must be an SVG'))
})