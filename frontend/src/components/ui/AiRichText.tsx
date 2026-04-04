import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import './AiRichText.css'

/**
 * Renders AI copy that often arrives as Markdown (**bold**, lists, headings).
 */
export function AiRichText({
  content,
  className = '',
  compact,
}: {
  content: string
  className?: string
  compact?: boolean
}) {
  const trimmed = content.trim()
  if (!trimmed) return null

  return (
    <div
      className={`tl-ai-md ${compact ? 'tl-ai-md--compact' : ''} ${className}`.trim()}
    >
      <ReactMarkdown remarkPlugins={[remarkGfm]}>{trimmed}</ReactMarkdown>
    </div>
  )
}
