import type { CSSProperties, HTMLAttributes } from 'react'

/** Shimmer block; use for loading placeholders. */
export function Skel({
  className = '',
  style,
  ...rest
}: HTMLAttributes<HTMLDivElement> & { style?: CSSProperties }) {
  return <div className={`tl-skeleton ${className}`.trim()} style={style} aria-hidden {...rest} />
}
