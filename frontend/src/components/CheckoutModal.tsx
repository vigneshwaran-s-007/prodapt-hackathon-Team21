import { X, Check, MapPin, Clock, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { PaymentSlot } from '@/components/slots'
import { money } from '@/lib/format'

type CheckoutModalProps = {
  open: boolean
  onClose: () => void
  onConfirm: () => void
  confirming?: boolean
  error?: string | null
  movieTitle: string
  theatre: string
  when: string
  seatLabels: string[]
  total: number
}

export function CheckoutModal({
  open,
  onClose,
  onConfirm,
  confirming,
  error,
  movieTitle,
  theatre,
  when,
  seatLabels,
  total,
}: CheckoutModalProps) {
  if (!open) return null

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center p-0 sm:items-center sm:p-4">
      {/* Backdrop */}
      <button
        aria-label="Close checkout"
        onClick={onClose}
        className="absolute inset-0 bg-black/70 backdrop-blur-sm"
      />

      {/* Panel */}
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Confirm booking"
        className="glass relative w-full max-w-md rounded-t-2xl border border-border p-6 shadow-2xl sm:rounded-2xl"
      >
        <div className="flex items-start justify-between">
          <div>
            <h2 className="text-xl font-bold tracking-tight">Confirm your booking</h2>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Review the details before payment.
            </p>
          </div>
          <button
            onClick={onClose}
            className="grid h-9 w-9 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-muted"
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Summary */}
        <div className="mt-5 rounded-xl border border-border bg-card/60 p-3">
          <p className="truncate font-semibold">{movieTitle}</p>
          <p className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
            <Clock className="h-3 w-3" /> {when}
          </p>
          <p className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
            <MapPin className="h-3 w-3" /> {theatre}
          </p>
          <div className="mt-2 flex flex-wrap gap-1">
            {seatLabels.map((s) => (
              <span
                key={s}
                className="rounded-md bg-accent/15 px-1.5 py-0.5 font-mono text-xs font-semibold text-accent"
              >
                {s}
              </span>
            ))}
          </div>
        </div>

        {/* Price rows */}
        <div className="mt-4 space-y-2 text-sm">
          <div className="flex justify-between text-muted-foreground">
            <span>{seatLabels.length} seat(s)</span>
            <span className="font-mono">{money(total)}</span>
          </div>
          <div className="flex justify-between border-t border-border pt-2 text-base font-bold">
            <span>Total</span>
            <span className="font-mono text-accent">{money(total)}</span>
          </div>
        </div>

        {/* Teammate integration: Payment */}
        <div className="mt-4">
          <PaymentSlot />
        </div>

        {error && <p className="mt-3 text-center text-xs text-destructive">{error}</p>}

        <Button
          variant="emerald"
          size="lg"
          onClick={onConfirm}
          disabled={confirming}
          className="mt-4 w-full"
        >
          {confirming ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" /> Processing…
            </>
          ) : (
            <>
              <Check className="h-4 w-4" /> Pay {money(total)} &amp; confirm
            </>
          )}
        </Button>
      </div>
    </div>
  )
}
