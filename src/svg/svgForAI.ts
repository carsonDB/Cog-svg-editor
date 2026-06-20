import {
  createSvgDocument,
  createSvgElement,
  getAddressableElements,
  getObjectType,
  serializeSvgDocument,
} from './svgDocument'
import type {
  SvgAppearance,
  SvgAppearanceUpdate,
  SvgDocumentSummary,
  SvgGeometry,
  SvgGeometryUpdate,
  SvgObject,
  SvgObjectFilter,
  SvgObjectSummary,
  SvgPlacement,
  SvgShapeInput,
  SvgTextInput,
  SvgTextUpdate,
  SvgTransformUpdate,
} from './svgTypes'

const GEOMETRY_FIELDS: Record<string, string[]> = {
  rect: ['x', 'y', 'width', 'height', 'rx', 'ry'],
  circle: ['cx', 'cy', 'r'],
  ellipse: ['cx', 'cy', 'rx', 'ry'],
  line: ['x1', 'y1', 'x2', 'y2'],
  path: ['d'],
  text: ['x', 'y'],
  group: [],
}

const NUMERIC_GEOMETRY = new Set(['x', 'y', 'width', 'height', 'rx', 'ry', 'cx', 'cy', 'r', 'x1', 'y1', 'x2', 'y2'])

export class SvgForAI {
  private svgText: string

  constructor(svgText: string) {
    this.svgText = serializeSvgDocument(createSvgDocument(svgText))
  }

  getDocument(): SvgDocumentSummary {
    const document = createSvgDocument(this.svgText)
    const root = document.documentElement
    return {
      width: optionalNumber(root.getAttribute('width')),
      height: optionalNumber(root.getAttribute('height')),
      viewBox: root.getAttribute('viewBox'),
      objectCount: getAddressableElements(document).length,
    }
  }

  listObjects(filter: SvgObjectFilter = {}): SvgObjectSummary[] {
    const document = createSvgDocument(this.svgText)
    return getAddressableElements(document)
      .map((element) => this.toObjectSummary(element))
      .filter((object) => !filter.types || filter.types.includes(object.type))
      .filter((object) => filter.parentId === undefined || object.parentId === filter.parentId)
  }

  getObject(id: string): SvgObject | null {
    const document = createSvgDocument(this.svgText)
    const element = findObject(document, id)
    return element ? this.toObject(element) : null
  }

  createShape(input: SvgShapeInput): SvgObject {
    validateShapeGeometry(input.type, input.geometry)
    return this.mutate('createShape', (document) => {
      const element = createSvgElement(document, input.type)
      element.setAttribute('id', uniqueId(document, input.id || input.type))
      applyGeometry(element, input.geometry)
      applyAppearance(element, input.appearance ?? {})
      resolveParent(document, input.parentId).appendChild(element)
      return this.toObject(element)
    })
  }

  createText(input: SvgTextInput): SvgObject {
    if (!Number.isFinite(input.x) || !Number.isFinite(input.y)) throw new Error('createText: x and y must be finite numbers.')
    if (!input.content.trim()) throw new Error('createText: content must not be empty.')
    return this.mutate('createText', (document) => {
      const element = createSvgElement(document, 'text')
      element.setAttribute('id', uniqueId(document, input.id || 'text'))
      element.setAttribute('x', String(input.x))
      element.setAttribute('y', String(input.y))
      element.textContent = input.content
      applyAppearance(element, input.appearance ?? {})
      setOptionalAttribute(element, 'font-size', input.fontSize)
      setOptionalAttribute(element, 'font-family', input.fontFamily)
      setOptionalAttribute(element, 'font-weight', input.fontWeight)
      setOptionalAttribute(element, 'text-anchor', input.textAnchor)
      resolveParent(document, input.parentId).appendChild(element)
      return this.toObject(element)
    })
  }

  duplicateObject(id: string): SvgObject {
    return this.mutate('duplicateObject', (document) => {
      const source = requireObject(document, id, 'duplicateObject')
      const clone = source.cloneNode(true) as Element
      clone.setAttribute('id', uniqueId(document, `${id}-copy`))
      source.parentElement?.insertBefore(clone, source.nextSibling)
      return this.toObject(clone)
    })
  }

  removeObjects(ids: string[]): void {
    if (!ids.length) return
    this.mutate('removeObjects', (document) => {
      const elements = ids.map((id) => requireObject(document, id, 'removeObjects'))
      elements.forEach((element) => element.remove())
    })
  }

  updateGeometry(id: string, geometry: SvgGeometryUpdate): SvgObject {
    return this.mutate('updateGeometry', (document) => {
      const element = requireObject(document, id, 'updateGeometry')
      const type = getObjectType(element)
      if (!type) throw new Error(`updateGeometry: unsupported object ${id}.`)
      validateGeometryFields(type, geometry)
      applyGeometry(element, geometry)
      return this.toObject(element)
    })
  }

  updateAppearance(id: string, appearance: SvgAppearanceUpdate): SvgObject {
    validateAppearance(appearance)
    return this.mutate('updateAppearance', (document) => {
      const element = requireObject(document, id, 'updateAppearance')
      applyAppearance(element, appearance)
      return this.toObject(element)
    })
  }

  updateText(id: string, text: SvgTextUpdate): SvgObject {
    return this.mutate('updateText', (document) => {
      const element = requireObject(document, id, 'updateText')
      if (getObjectType(element) !== 'text') throw new Error(`updateText: object ${id} is not text.`)
      if (text.content !== undefined) element.textContent = text.content
      setOptionalAttribute(element, 'font-size', text.fontSize)
      setOptionalAttribute(element, 'font-family', text.fontFamily)
      setOptionalAttribute(element, 'font-weight', text.fontWeight)
      setOptionalAttribute(element, 'text-anchor', text.textAnchor)
      return this.toObject(element)
    })
  }

  updateTransform(id: string, transform: SvgTransformUpdate): SvgObject {
    if (typeof transform.value !== 'string') throw new Error(`updateTransform: object ${id} requires a string transform.`)
    return this.mutate('updateTransform', (document) => {
      const element = requireObject(document, id, 'updateTransform')
      setOptionalAttribute(element, 'transform', transform.value)
      return this.toObject(element)
    })
  }

  arrange(id: string, placement: SvgPlacement): void {
    this.mutate('arrange', (document) => {
      const element = requireObject(document, id, 'arrange')
      const parent = element.parentElement
      if (!parent) throw new Error(`arrange: object ${id} has no parent.`)
      if (placement === 'front') parent.appendChild(element)
      else if (placement === 'back') parent.insertBefore(element, parent.firstChild)
      else if ('beforeId' in placement) parent.insertBefore(element, requireSibling(document, placement.beforeId, parent, 'arrange'))
      else {
        const sibling = requireSibling(document, placement.afterId, parent, 'arrange')
        parent.insertBefore(element, sibling.nextSibling)
      }
    })
  }

  exportSvg(): string {
    return this.svgText
  }

  private mutate<T>(operation: string, callback: (document: XMLDocument) => T): T {
    const document = createSvgDocument(this.svgText)
    try {
      const result = callback(document)
      this.svgText = serializeSvgDocument(document)
      return result
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      throw new Error(message.startsWith(`${operation}:`) ? message : `${operation}: ${message}`)
    }
  }

  private toObjectSummary(element: Element): SvgObjectSummary {
    const type = getObjectType(element)
    if (!type) throw new Error(`Unsupported SVG object <${element.localName}>.`)
    return {
      id: element.id,
      type,
      parentId: element.parentElement && getObjectType(element.parentElement) === 'group' ? element.parentElement.id : null,
      name: element.getAttribute('aria-label') || element.id,
    }
  }

  private toObject(element: Element): SvgObject {
    const summary = this.toObjectSummary(element)
    const object: SvgObject = {
      ...summary,
      geometry: readGeometry(element, summary.type),
      appearance: readEffectiveAppearance(element),
      transform: { value: element.getAttribute('transform') || '' },
    }
    if (summary.type === 'text') {
      object.text = {
        content: element.textContent || '',
        fontFamily: effectiveValue(element, 'font-family', 'sans-serif'),
        fontSize: numberValue(effectiveValue(element, 'font-size', '16'), 16),
        fontWeight: effectiveValue(element, 'font-weight', 'normal'),
        textAnchor: effectiveValue(element, 'text-anchor', 'start'),
      }
    }
    return object
  }
}

function findObject(document: XMLDocument, id: string): Element | null {
  return getAddressableElements(document).find((element) => element.getAttribute('id') === id) ?? null
}

function requireObject(document: XMLDocument, id: string, operation: string): Element {
  const element = findObject(document, id)
  if (!element) throw new Error(`${operation}: object ${id} was not found.`)
  return element
}

function resolveParent(document: XMLDocument, parentId: string | null | undefined): Element {
  if (!parentId) return document.documentElement
  const parent = requireObject(document, parentId, 'resolveParent')
  if (getObjectType(parent) !== 'group') throw new Error(`resolveParent: object ${parentId} is not a group.`)
  return parent
}

function requireSibling(document: XMLDocument, id: string, parent: Element, operation: string): Element {
  const sibling = requireObject(document, id, operation)
  if (sibling.parentElement !== parent) throw new Error(`${operation}: object ${id} is not in the same group.`)
  return sibling
}

function uniqueId(document: XMLDocument, requested: string): string {
  const base = requested.trim().replace(/[^A-Za-z0-9_-]+/g, '-') || 'object'
  let id = base
  let suffix = 2
  while (findObject(document, id)) id = `${base}-${suffix++}`
  return id
}

function validateShapeGeometry(type: SvgShapeInput['type'], geometry: SvgGeometry) {
  validateGeometryFields(type, geometry)
  const required: Record<SvgShapeInput['type'], string[]> = {
    rect: ['width', 'height'],
    circle: ['r'],
    ellipse: ['rx', 'ry'],
    line: ['x1', 'y1', 'x2', 'y2'],
    path: ['d'],
  }
  for (const field of required[type]) {
    if (geometry[field] === undefined) throw new Error(`createShape: ${type} requires geometry.${field}.`)
  }
}

function validateGeometryFields(type: string, geometry: SvgGeometry) {
  const allowed = GEOMETRY_FIELDS[type] ?? []
  for (const [field, value] of Object.entries(geometry)) {
    if (!allowed.includes(field)) throw new Error(`updateGeometry: ${field} is not valid for ${type}.`)
    if (NUMERIC_GEOMETRY.has(field) && (typeof value !== 'number' || !Number.isFinite(value))) {
      throw new Error(`updateGeometry: ${field} must be a finite number.`)
    }
    if (field === 'd' && (typeof value !== 'string' || !value.trim())) throw new Error('updateGeometry: d must be path data.')
  }
}

function applyGeometry(element: Element, geometry: SvgGeometry) {
  for (const [field, value] of Object.entries(geometry)) element.setAttribute(field, String(value))
}

function validateAppearance(appearance: SvgAppearanceUpdate) {
  if (appearance.opacity !== undefined && (!Number.isFinite(appearance.opacity) || appearance.opacity < 0 || appearance.opacity > 1)) {
    throw new Error('updateAppearance: opacity must be between 0 and 1.')
  }
  if (appearance.strokeWidth !== undefined && (!Number.isFinite(appearance.strokeWidth) || appearance.strokeWidth < 0)) {
    throw new Error('updateAppearance: strokeWidth must be zero or greater.')
  }
}

function applyAppearance(element: Element, appearance: SvgAppearanceUpdate) {
  validateAppearance(appearance)
  setOptionalAttribute(element, 'fill', appearance.fill)
  setOptionalAttribute(element, 'stroke', appearance.stroke)
  setOptionalAttribute(element, 'stroke-width', appearance.strokeWidth)
  setOptionalAttribute(element, 'opacity', appearance.opacity)
}

function setOptionalAttribute(element: Element, name: string, value: string | number | undefined) {
  if (value !== undefined) element.setAttribute(name, String(value))
}

function readGeometry(element: Element, type: string): SvgGeometry {
  const geometry: SvgGeometry = {}
  for (const field of GEOMETRY_FIELDS[type] ?? []) {
    const value = element.getAttribute(field)
    if (value === null) continue
    geometry[field] = NUMERIC_GEOMETRY.has(field) ? numberValue(value, 0) : value
  }
  return geometry
}

function readEffectiveAppearance(element: Element): SvgAppearance {
  return {
    fill: effectiveValue(element, 'fill', 'black'),
    stroke: effectiveValue(element, 'stroke', 'none'),
    strokeWidth: numberValue(effectiveValue(element, 'stroke-width', '1'), 1),
    opacity: numberValue(effectiveValue(element, 'opacity', '1'), 1),
  }
}

function effectiveValue(element: Element, property: string, fallback: string): string {
  let current: Element | null = element
  while (current) {
    const style = parseStyle(current.getAttribute('style'))
    if (style[property]) return style[property]
    const attribute = current.getAttribute(property)
    if (attribute !== null && attribute !== '') return attribute
    current = current.parentElement
  }
  return fallback
}

function parseStyle(style: string | null): Record<string, string> {
  if (!style) return {}
  return Object.fromEntries(
    style
      .split(';')
      .map((entry) => entry.split(':', 2).map((part) => part.trim()))
      .filter((entry): entry is [string, string] => entry.length === 2 && Boolean(entry[0])),
  )
}

function optionalNumber(value: string | null): number | null {
  if (value === null) return null
  const parsed = Number.parseFloat(value)
  return Number.isFinite(parsed) ? parsed : null
}

function numberValue(value: string, fallback: number): number {
  const parsed = Number.parseFloat(value)
  return Number.isFinite(parsed) ? parsed : fallback
}