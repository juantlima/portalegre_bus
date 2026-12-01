import type { Line } from '../lib/types'

export function LineBadge({ line, size = 'md' }: { line: Line; size?: 'sm' | 'md' }) {
  return (
    <span
      className={`line-badge line-badge--${size}`}
      style={{ background: line.color, color: line.textColor }}
      title={`${line.name}: ${line.description}`}
    >
      {line.id}
    </span>
  )
}
