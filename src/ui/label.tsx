import type { LabelHTMLAttributes } from 'react'

export function Label({ className, ...props }: LabelHTMLAttributes<HTMLLabelElement>) {
  return <label className={['ui-label', className].filter(Boolean).join(' ')} {...props} />
}
