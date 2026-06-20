export type SvgObjectType = 'group' | 'rect' | 'circle' | 'ellipse' | 'line' | 'path' | 'text'

export type SvgGeometry = Record<string, number | string>

export type SvgAppearance = {
  fill: string
  stroke: string
  strokeWidth: number
  opacity: number
}

export type SvgTransform = {
  value: string
}

export type SvgObjectSummary = {
  id: string
  type: SvgObjectType
  parentId: string | null
  name: string
}

export type SvgObject = SvgObjectSummary & {
  geometry: SvgGeometry
  appearance: SvgAppearance
  transform: SvgTransform
  text?: {
    content: string
    fontFamily: string
    fontSize: number
    fontWeight: string
    textAnchor: string
  }
}

export type SvgDocumentSummary = {
  width: number | null
  height: number | null
  viewBox: string | null
  objectCount: number
}

export type SvgObjectFilter = {
  types?: SvgObjectType[]
  parentId?: string | null
}

export type SvgShapeInput = {
  type: Exclude<SvgObjectType, 'group' | 'text'>
  id?: string
  parentId?: string | null
  geometry: SvgGeometry
  appearance?: Partial<SvgAppearance>
}

export type SvgTextInput = {
  id?: string
  parentId?: string | null
  x: number
  y: number
  content: string
  appearance?: Partial<SvgAppearance>
  fontSize?: number
  fontFamily?: string
  fontWeight?: string
  textAnchor?: 'start' | 'middle' | 'end'
}

export type SvgGeometryUpdate = SvgGeometry
export type SvgAppearanceUpdate = Partial<SvgAppearance>
export type SvgTextUpdate = {
  content?: string
  fontSize?: number
  fontFamily?: string
  fontWeight?: string
  textAnchor?: 'start' | 'middle' | 'end'
}
export type SvgTransformUpdate = { value: string }
export type SvgPlacement = 'front' | 'back' | { beforeId: string } | { afterId: string }

export type SvgSanitizeResult = {
  svgText: string
  warnings: string[]
}