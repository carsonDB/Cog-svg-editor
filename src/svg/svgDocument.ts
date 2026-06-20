import { parseSvgText, sanitizeSvg, SVG_NAMESPACE } from './svgSanitizer'
import type { SvgObjectType } from './svgTypes'

export const ADDRESSABLE_TYPES = new Set<SvgObjectType>([
  'group',
  'rect',
  'circle',
  'ellipse',
  'line',
  'path',
  'text',
])

const ELEMENT_TO_TYPE: Record<string, SvgObjectType | undefined> = {
  g: 'group',
  rect: 'rect',
  circle: 'circle',
  ellipse: 'ellipse',
  line: 'line',
  path: 'path',
  text: 'text',
}

export function normalizeSvg(svgText: string): string {
  const sanitized = sanitizeSvg(svgText)
  const document = parseSvgText(sanitized.svgText)
  ensureStableIds(document)
  return new XMLSerializer().serializeToString(document.documentElement)
}

export function createSvgDocument(svgText: string): XMLDocument {
  return parseSvgText(normalizeSvg(svgText))
}

export function ensureStableIds(document: XMLDocument) {
  const used = new Set<string>()
  let next = 1

  for (const element of getAddressableElements(document)) {
    const current = element.getAttribute('id')?.trim()
    if (current && !used.has(current)) {
      used.add(current)
      continue
    }

    const base = getObjectType(element) ?? 'object'
    let candidate = `${base}-${next++}`
    while (used.has(candidate)) candidate = `${base}-${next++}`
    element.setAttribute('id', candidate)
    used.add(candidate)
  }
}

export function getAddressableElements(document: XMLDocument): Element[] {
  return Array.from(document.documentElement.querySelectorAll('g, rect, circle, ellipse, line, path, text'))
}

export function getObjectType(element: Element): SvgObjectType | null {
  return ELEMENT_TO_TYPE[element.localName] ?? null
}

export function createSvgElement(document: XMLDocument, type: SvgObjectType): Element {
  const tagName = type === 'group' ? 'g' : type
  return document.createElementNS(SVG_NAMESPACE, tagName)
}

export function serializeSvgDocument(document: XMLDocument): string {
  ensureStableIds(document)
  return sanitizeSvg(new XMLSerializer().serializeToString(document.documentElement)).svgText
}

export function createBlankSvg(): string {
  return normalizeSvg(
    '<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600" viewBox="0 0 800 600"></svg>',
  )
}