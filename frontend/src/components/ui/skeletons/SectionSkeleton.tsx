import { Skel } from '@/components/ui/Skel'

export function SectionSkeleton({
  titleWidth = 180,
  rows = 4,
}: {
  titleWidth?: number
  rows?: number
}) {
  return (
    <>
      <Skel style={{ height: 16, width: titleWidth, marginBottom: 16, borderRadius: 6 }} />
      {Array.from({ length: rows }).map((_, i) => (
        <Skel key={i} style={{ height: 36, width: '100%', borderRadius: 8, marginBottom: i === rows - 1 ? 0 : 8 }} />
      ))}
    </>
  )
}
