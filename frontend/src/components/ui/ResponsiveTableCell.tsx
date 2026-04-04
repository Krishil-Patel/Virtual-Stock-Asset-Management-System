import type { ReactNode, TdHTMLAttributes } from 'react'

/** Mobile card layout reads `data-label` from CSS (`::before`). */
export function ResponsiveTableCell({
  label,
  children,
  className,
  ...rest
}: { label: string; children: ReactNode } & TdHTMLAttributes<HTMLTableCellElement>) {
  return (
    <td data-label={label} className={className} {...rest}>
      {children}
    </td>
  )
}
