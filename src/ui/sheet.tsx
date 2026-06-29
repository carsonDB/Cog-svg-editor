import { createContext, useContext, useEffect, type HTMLAttributes, type ReactNode } from 'react'

type SheetContextValue = {
  open: boolean
  onOpenChange: (open: boolean) => void
}

const SheetContext = createContext<SheetContextValue | null>(null)

export function Sheet({ open, onOpenChange, children }: SheetContextValue & { children: ReactNode }) {
  useEffect(() => {
    if (!open) return undefined
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onOpenChange(false)
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [open, onOpenChange])

  return <SheetContext.Provider value={{ open, onOpenChange }}>{children}</SheetContext.Provider>
}

export function SheetContent({ className, children, ...props }: HTMLAttributes<HTMLDivElement>) {
  const context = useSheetContext()
  if (!context.open) return null
  return (
    <div className="ui-sheet-root" role="presentation">
      <button className="ui-sheet-overlay" aria-label="Close sheet" onClick={() => context.onOpenChange(false)} />
      <section className={['ui-sheet-content', className].filter(Boolean).join(' ')} role="dialog" aria-modal="true" {...props}>
        <button className="ui-sheet-close" aria-label="Close sheet" onClick={() => context.onOpenChange(false)}>x</button>
        {children}
      </section>
    </div>
  )
}

export function SheetHeader({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={['ui-sheet-header', className].filter(Boolean).join(' ')} {...props} />
}

export function SheetTitle({ className, ...props }: HTMLAttributes<HTMLHeadingElement>) {
  return <h2 className={['ui-sheet-title', className].filter(Boolean).join(' ')} {...props} />
}

export function SheetDescription({ className, ...props }: HTMLAttributes<HTMLParagraphElement>) {
  return <p className={['ui-sheet-description', className].filter(Boolean).join(' ')} {...props} />
}

function useSheetContext() {
  const context = useContext(SheetContext)
  if (!context) throw new Error('Sheet components must be rendered inside Sheet.')
  return context
}
