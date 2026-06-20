import { useCallback, useEffect, useMemo, useState } from 'react'

import { createBlankSvg, normalizeSvg } from '../svg'

export type SvgDocumentRecord = {
  id: string
  name: string
  svgText: string
  updatedAt: number
}

type StoredWorkspace = {
  documents: SvgDocumentRecord[]
  selectedId: string | null
}

const STORAGE_KEY = 'cog-svg-editor.workspace.v1'

const EXAMPLE_SVG = normalizeSvg(`
<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600" viewBox="0 0 800 600">
  <rect id="background" width="800" height="600" fill="#f8fafc" />
  <g id="shapes" fill="#6366f1" stroke="#312e81" stroke-width="4">
    <rect id="rectangle" x="90" y="120" width="220" height="160" rx="24" />
    <circle id="circle" cx="500" cy="200" r="90" fill="#f59e0b" />
    <path id="wave" d="M 120 410 C 250 310, 390 510, 560 390" fill="none" stroke="#10b981" stroke-width="18" />
  </g>
  <text id="caption" x="400" y="540" text-anchor="middle" font-size="38" font-family="sans-serif" fill="#172033">Cog SVG Editor</text>
</svg>`)

export function createInitialWorkspace(): StoredWorkspace {
  const example: SvgDocumentRecord = {
    id: createId(),
    name: 'Shapes example',
    svgText: EXAMPLE_SVG,
    updatedAt: Date.now(),
  }
  return { documents: [example], selectedId: example.id }
}

export function loadWorkspace(storage: Pick<Storage, 'getItem'> = localStorage): StoredWorkspace {
  try {
    const raw = storage.getItem(STORAGE_KEY)
    if (!raw) return createInitialWorkspace()
    const candidate = JSON.parse(raw) as Partial<StoredWorkspace>
    const documents = Array.isArray(candidate.documents)
      ? candidate.documents.flatMap((document) => {
          try {
            if (!document || typeof document.id !== 'string' || typeof document.name !== 'string' || typeof document.svgText !== 'string') return []
            return [{
              id: document.id,
              name: document.name,
              svgText: normalizeSvg(document.svgText),
              updatedAt: typeof document.updatedAt === 'number' ? document.updatedAt : Date.now(),
            }]
          } catch {
            return []
          }
        })
      : []
    if (!documents.length) return createInitialWorkspace()
    const selectedId = documents.some((document) => document.id === candidate.selectedId)
      ? candidate.selectedId as string
      : documents[0].id
    return { documents, selectedId }
  } catch {
    return createInitialWorkspace()
  }
}

export function useSvgStore() {
  const [workspace, setWorkspace] = useState<StoredWorkspace>(() => loadWorkspace())

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(workspace))
  }, [workspace])

  const selectedDocument = useMemo(
    () => workspace.documents.find((document) => document.id === workspace.selectedId) ?? null,
    [workspace],
  )

  const selectDocument = useCallback((id: string) => {
    setWorkspace((current) => current.documents.some((document) => document.id === id) ? { ...current, selectedId: id } : current)
  }, [])

  const addDocument = useCallback((name: string, svgText = createBlankSvg()) => {
    const document: SvgDocumentRecord = {
      id: createId(),
      name: cleanName(name),
      svgText: normalizeSvg(svgText),
      updatedAt: Date.now(),
    }
    setWorkspace((current) => ({ documents: [...current.documents, document], selectedId: document.id }))
    return document
  }, [])

  const renameDocument = useCallback((id: string, name: string) => {
    setWorkspace((current) => ({
      ...current,
      documents: current.documents.map((document) => document.id === id ? { ...document, name: cleanName(name), updatedAt: Date.now() } : document),
    }))
  }, [])

  const deleteDocument = useCallback((id: string) => {
    setWorkspace((current) => {
      const documents = current.documents.filter((document) => document.id !== id)
      const selectedId = current.selectedId === id ? documents[0]?.id ?? null : current.selectedId
      return { documents, selectedId }
    })
  }, [])

  const updateSvg = useCallback((id: string, svgText: string) => {
    const normalized = normalizeSvg(svgText)
    setWorkspace((current) => ({
      ...current,
      documents: current.documents.map((document) => document.id === id ? { ...document, svgText: normalized, updatedAt: Date.now() } : document),
    }))
  }, [])

  return {
    documents: workspace.documents,
    selectedDocument,
    selectDocument,
    addDocument,
    renameDocument,
    deleteDocument,
    updateSvg,
  }
}

function cleanName(name: string): string {
  return name.trim() || 'Untitled SVG'
}

function createId(): string {
  return globalThis.crypto?.randomUUID?.() ?? `svg-${Date.now()}-${Math.random().toString(16).slice(2)}`
}