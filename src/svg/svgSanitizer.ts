import type { SvgSanitizeResult } from './svgTypes'
import { DOMParser as LinkeDOMParser } from 'linkedom'

export const SVG_NAMESPACE = 'http://www.w3.org/2000/svg'

const ALLOWED_ELEMENTS = new Set([
  'svg',
  'g',
  'rect',
  'circle',
  'ellipse',
  'line',
  'path',
  'text',
  'title',
  'desc',
])

const URL_ATTRIBUTES = new Set(['href', 'xlink:href', 'src'])
const EXTERNAL_URL_PATTERN = /url\(\s*(['"]?)(?!#)[^)]+\1\s*\)/gi
const JAVASCRIPT_PATTERN = /^\s*javascript\s*:/i

export function parseSvgText(svgText: string): XMLDocument {
  if (!svgText.trim()) throw new Error('SVG source is empty.')

  const document = new RuntimeDOMParser().parseFromString(svgText, 'image/svg+xml') as XMLDocument
  const parserError = document.querySelector('parsererror')
  if (parserError) throw new Error(`Invalid SVG XML: ${parserError.textContent?.trim() || 'parse error'}`)

  const root = document.documentElement
  if (root.localName !== 'svg' || root.namespaceURI !== SVG_NAMESPACE) {
    throw new Error('The document root must be an SVG element in the SVG namespace.')
  }
  return document
}

export function sanitizeSvg(svgText: string): SvgSanitizeResult {
  const document = parseSvgText(svgText)
  const root = document.documentElement
  const warnings: string[] = []

  for (const element of Array.from(root.querySelectorAll('*'))) {
    if (!ALLOWED_ELEMENTS.has(element.localName)) {
      warnings.push(`Removed unsupported <${element.localName}> element.`)
      element.remove()
      continue
    }

    sanitizeAttributes(element, warnings)
  }
  sanitizeAttributes(root, warnings)

  return {
    svgText: serializeXml(root),
    warnings,
  }
}

export function serializeXml(node: Node): string {
  if (typeof XMLSerializer !== 'undefined') return new XMLSerializer().serializeToString(node)
  return String(node)
}

const RuntimeDOMParser = (typeof DOMParser !== 'undefined' ? DOMParser : LinkeDOMParser) as typeof DOMParser

function sanitizeAttributes(element: Element, warnings: string[]) {
  for (const attribute of Array.from(element.attributes)) {
    const name = attribute.name.toLowerCase()
    const value = attribute.value

    if (name.startsWith('on')) {
      warnings.push(`Removed event handler ${attribute.name}.`)
      element.removeAttribute(attribute.name)
      continue
    }

    if (JAVASCRIPT_PATTERN.test(value)) {
      warnings.push(`Removed unsafe ${attribute.name} URL.`)
      element.removeAttribute(attribute.name)
      continue
    }

    if (URL_ATTRIBUTES.has(name) && value && !value.trim().startsWith('#')) {
      warnings.push(`Removed external ${attribute.name} resource.`)
      element.removeAttribute(attribute.name)
      continue
    }

    if (value.includes('url(') && EXTERNAL_URL_PATTERN.test(value)) {
      warnings.push(`Removed external URL from ${attribute.name}.`)
      element.removeAttribute(attribute.name)
      EXTERNAL_URL_PATTERN.lastIndex = 0
    }
  }
}
