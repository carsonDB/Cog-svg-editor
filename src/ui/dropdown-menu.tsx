import { createContext, useContext, useEffect, useId, useRef, useState, type ButtonHTMLAttributes, type HTMLAttributes, type ReactNode } from 'react'

type DropdownContextValue = {
  open: boolean
  setOpen: (open: boolean) => void
  contentId: string
}

const DropdownContext = createContext<DropdownContextValue | null>(null)

export function DropdownMenu({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false)
  const contentId = useId()
  const rootRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return undefined
    const onPointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false)
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false)
    }
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open])

  return (
    <DropdownContext.Provider value={{ open, setOpen, contentId }}>
      <div className="ui-dropdown" ref={rootRef}>{children}</div>
    </DropdownContext.Provider>
  )
}

export function DropdownMenuTrigger({ className, onClick, ...props }: ButtonHTMLAttributes<HTMLButtonElement>) {
  const context = useDropdownContext()
  return (
    <button
      type="button"
      aria-haspopup="menu"
      aria-expanded={context.open}
      aria-controls={context.contentId}
      className={['ui-dropdown-trigger', className].filter(Boolean).join(' ')}
      onClick={(event) => {
        onClick?.(event)
        context.setOpen(!context.open)
      }}
      {...props}
    />
  )
}

export function DropdownMenuContent({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  const context = useDropdownContext()
  if (!context.open) return null
  return (
    <div
      id={context.contentId}
      role="menu"
      className={['ui-dropdown-content', className].filter(Boolean).join(' ')}
      {...props}
    />
  )
}

export function DropdownMenuItem({ className, onClick, ...props }: ButtonHTMLAttributes<HTMLButtonElement>) {
  const context = useDropdownContext()
  return (
    <button
      type="button"
      role="menuitem"
      className={['ui-dropdown-item', className].filter(Boolean).join(' ')}
      onClick={(event) => {
        onClick?.(event)
        context.setOpen(false)
      }}
      {...props}
    />
  )
}

export function DropdownMenuSeparator() {
  return <div className="ui-dropdown-separator" role="separator" />
}

function useDropdownContext() {
  const context = useContext(DropdownContext)
  if (!context) throw new Error('Dropdown menu components must be rendered inside DropdownMenu.')
  return context
}
