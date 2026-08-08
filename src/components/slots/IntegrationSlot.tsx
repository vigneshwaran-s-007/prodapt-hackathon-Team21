import * as React from 'react'
import { cn } from '@/lib/utils'
import { Puzzle } from 'lucide-react'

type IntegrationSlotProps = {
  name: string
  owner: string
  description: string
  icon?: React.ReactNode
  className?: string
  compact?: boolean
}

/**
 * Placeholder for a teammate's component. Intentionally styled with a dashed
 * neon border so it is obvious this is an integration hand-off point.
 */
export function IntegrationSlot({
  name,
  owner,
  description,
  icon,
  className,
  compact,
}: IntegrationSlotProps) {
  return (
    <div
      role="region"
      aria-label={`Integration slot: ${name}`}
      className={cn(
        'relative rounded-xl border-2 border-dashed border-primary/50 bg-primary/5',
        'flex items-center gap-3 text-left',
        compact ? 'px-3 py-2' : 'p-4',
        className,
      )}
    >
      <span
        className={cn(
          'grid place-items-center rounded-lg bg-primary/15 text-primary shrink-0',
          compact ? 'h-8 w-8' : 'h-10 w-10',
        )}
      >
        {icon ?? <Puzzle className="h-4 w-4" />}
      </span>
      <div className="min-w-0">
        <div className="flex items-center gap-2">
          <p
            className={cn(
              'font-semibold truncate',
              compact ? 'text-xs' : 'text-sm',
            )}
          >
            {name}
          </p>
          <span className="rounded-full bg-primary/20 px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide text-primary">
            slot
          </span>
        </div>
        {!compact && (
          <p className="mt-0.5 text-xs text-muted-foreground">{description}</p>
        )}
        <p
          className={cn(
            'text-muted-foreground/70',
            compact ? 'text-[10px]' : 'mt-0.5 text-[11px]',
          )}
        >
          Owned by <span className="text-primary/80">{owner}</span>
        </p>
      </div>
    </div>
  )
}
