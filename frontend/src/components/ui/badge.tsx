import * as React from 'react'
import { cn } from '@/lib/utils'

type BadgeProps = React.HTMLAttributes<HTMLSpanElement> & {
  tone?: 'default' | 'violet' | 'emerald' | 'muted'
}

export function Badge({
  className,
  tone = 'default',
  ...props
}: BadgeProps) {
  const tones: Record<string, string> = {
    default: 'bg-muted text-foreground border-border',
    violet:
      'bg-primary/15 text-primary border-primary/30',
    emerald:
      'bg-accent/15 text-accent border-accent/30',
    muted: 'bg-muted text-muted-foreground border-border',
  }
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium',
        tones[tone],
        className,
      )}
      {...props}
    />
  )
}
