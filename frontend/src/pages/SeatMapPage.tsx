import { useEffect, useMemo, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { ArrowLeft, CheckCircle2, Loader2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { AssistantSeatSlot } from '@/components/slots'
import { CheckoutModal } from '@/components/CheckoutModal'
import { useBookingStore } from '@/store/useBookingStore'
import {
  getShow,
  getSeats,
  holdSeats,
  releaseSeats,
  createBooking,
  confirmPayment,
  ApiError,
  type Seat,
  type ShowContext,
} from '@/lib/api'
import { fmtDateTime, money, seatLabel } from '@/lib/format'

export function SeatMapPage() {
  const { showId } = useParams()
  const sid = Number(showId)
  const navigate = useNavigate()

  const selectedSeatIds = useBookingStore((s) => s.selectedSeatIds)
  const toggleSeat = useBookingStore((s) => s.toggleSeat)
  const clearSeats = useBookingStore((s) => s.clearSeats)
  const setActiveShow = useBookingStore((s) => s.setActiveShow)

  const [show, setShow] = useState<ShowContext | null>(null)
  const [seats, setSeats] = useState<Seat[]>([])
  const [loading, setLoading] = useState(true)
  const [checkoutOpen, setCheckoutOpen] = useState(false)
  const [holding, setHolding] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const [confirmed, setConfirmed] = useState(false)
  const [bookingMeta, setBookingMeta] = useState<{ bookingId: number; clientSecret: string } | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (sid) setActiveShow(sid)
  }, [sid, setActiveShow])

  const loadSeats = async () => setSeats(await getSeats(sid))

  useEffect(() => {
    let alive = true
    ;(async () => {
      try {
        const [s, seatRows] = await Promise.all([getShow(sid), getSeats(sid)])
        if (!alive) return
        setShow(s)
        setSeats(seatRows)
      } catch {
        if (alive) setError('Could not load this show.')
      } finally {
        if (alive) setLoading(false)
      }
    })()
    return () => {
      alive = false
    }
  }, [sid])

  const seatById = useMemo(() => new Map(seats.map((s) => [s.id, s])), [seats])
  const rows = useMemo(() => {
    const byRow = new Map<string, Seat[]>()
    for (const s of seats) {
      if (!byRow.has(s.row)) byRow.set(s.row, [])
      byRow.get(s.row)!.push(s)
    }
    for (const list of byRow.values()) list.sort((a, b) => a.number - b.number)
    return [...byRow.entries()].sort(([a], [b]) => a.localeCompare(b))
  }, [seats])

  const selectedSeats = selectedSeatIds.map((id) => seatById.get(id)).filter(Boolean) as Seat[]
  const total = selectedSeats.reduce((sum, s) => sum + s.price, 0)
  const when = show ? (() => { const f = fmtDateTime(show.start_time); return `${f.date} · ${f.time}` })() : ''

  // Checkout = hold the seats first (Redis), then open the payment modal.
  const startCheckout = async () => {
    if (holding) return
    setHolding(true)
    setError(null)
    try {
      await holdSeats(sid, selectedSeatIds)
      const booking = await createBooking(sid, selectedSeatIds)
      setBookingMeta({ bookingId: booking.bookingId, clientSecret: booking.clientSecret })
      setCheckoutOpen(true)
    } catch (e) {
      if (e instanceof ApiError && Array.isArray(e.extra.takenSeatIds)) {
        const taken = (e.extra.takenSeatIds as number[])
          .map((id) => seatById.get(id))
          .filter(Boolean)
          .map((s) => seatLabel(s as Seat))
        setError(`Just taken: ${taken.join(', ')}. Pick different seats.`)
      } else {
        setError('Could not hold those seats.')
      }
      await loadSeats()
    } finally {
      setHolding(false)
    }
  }

  // Confirm = create booking (pending) -> confirm payment (mock) -> done.
  const confirmBooking = async (providerRef?: string) => {
    if (!bookingMeta) return
    setConfirming(true)
    setError(null)
    try {
      await confirmPayment(bookingMeta.bookingId, providerRef)
      setConfirmed(true)
      setCheckoutOpen(false)
      clearSeats()
      setTimeout(() => navigate('/history'), 1400)
    } catch (e) {
      setConfirming(false)
      setError(e instanceof ApiError ? e.message : 'Payment failed. Please try again.')
      await loadSeats()
    }
  }

  const closeCheckout = async () => {
    setCheckoutOpen(false)
    // release the holds we grabbed if the user backed out
    try { await releaseSeats(sid, selectedSeatIds) } catch { /* noop */ }
  }

  if (loading) {
    return (
      <div className="grid h-64 place-items-center text-muted-foreground">
        <Loader2 className="h-6 w-6 animate-spin" />
      </div>
    )
  }

  return (
    <div className="space-y-6 pb-40">
      <button
        onClick={() => navigate(-1)}
        className="inline-flex items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" /> Back
      </button>

      {/* Teammate integration: AI seat assistant */}
      <AssistantSeatSlot />

      <div className="text-center">
        <h1 className="text-2xl font-bold tracking-tight">Select your seats</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {show?.movie} · {when} · {show?.theatre}
        </p>
      </div>

      {/* Screen */}
      <div className="mx-auto max-w-2xl">
        <div className="mx-auto h-2 w-3/4 rounded-full bg-gradient-to-r from-transparent via-primary to-transparent glow-violet" />
        <p className="mt-2 text-center text-xs uppercase tracking-[0.3em] text-muted-foreground">
          Screen
        </p>
      </div>

      {/* Seat grid */}
      <div className="mx-auto w-fit max-w-full overflow-x-auto">
        <div className="flex flex-col gap-2">
          {rows.map(([row, rowSeats]) => (
            <div key={row} className="flex items-center gap-2">
              <span className="w-4 text-center text-xs font-medium text-muted-foreground">
                {row}
              </span>
              <div className="flex gap-2">
                {rowSeats.map((seat) => {
                  const unavailable = seat.status === 'booked' || seat.status === 'held'
                  const isSelected = selectedSeatIds.includes(seat.id)
                  return (
                    <button
                      key={seat.id}
                      type="button"
                      disabled={unavailable}
                      onClick={() => toggleSeat(seat.id)}
                      title={`${seatLabel(seat)} · ${seat.seat_type} · ${money(seat.price)}`}
                      aria-label={`Seat ${seatLabel(seat)}${unavailable ? ', unavailable' : isSelected ? ', selected' : ''}`}
                      aria-pressed={isSelected}
                      className={cn(
                        'h-7 w-7 rounded-md border text-[10px] font-medium transition-all sm:h-8 sm:w-8',
                        unavailable &&
                          'cursor-not-allowed border-destructive/40 bg-destructive/25 text-destructive-foreground/40',
                        isSelected &&
                          'border-accent bg-accent text-accent-foreground glow-emerald scale-105',
                        !unavailable &&
                          !isSelected &&
                          'border-border bg-muted/50 text-muted-foreground hover:border-accent/50 hover:text-foreground',
                      )}
                    >
                      {seat.number}
                    </button>
                  )
                })}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Legend */}
      <div className="flex flex-wrap items-center justify-center gap-5 text-xs text-muted-foreground">
        <span className="flex items-center gap-2">
          <span className="h-4 w-4 rounded border border-border bg-muted/50" /> Available
        </span>
        <span className="flex items-center gap-2">
          <span className="h-4 w-4 rounded border border-accent bg-accent" /> Selected
        </span>
        <span className="flex items-center gap-2">
          <span className="h-4 w-4 rounded border border-destructive/40 bg-destructive/25" /> Taken
        </span>
      </div>

      {error && <p className="text-center text-sm text-destructive">{error}</p>}

      {/* Checkout summary footer */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-border glass">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <div className="min-w-0">
            <p className="text-xs text-muted-foreground">
              {selectedSeats.length
                ? `${selectedSeats.length} seat${selectedSeats.length > 1 ? 's' : ''} selected`
                : 'No seats selected'}
            </p>
            <p className="truncate font-mono text-sm text-foreground">
              {selectedSeats.length ? selectedSeats.map(seatLabel).sort().join(', ') : '—'}
            </p>
          </div>
          <div className="flex items-center gap-4">
            <div className="text-right">
              <p className="text-xs text-muted-foreground">Total</p>
              <p className="font-mono text-xl font-bold text-accent">{money(total)}</p>
            </div>
            <Button size="lg" disabled={selectedSeats.length === 0 || holding} onClick={startCheckout}>
              {holding ? 'Holding…' : 'Checkout'}
            </Button>
          </div>
        </div>
      </div>

      <CheckoutModal
        open={checkoutOpen}
        onClose={closeCheckout}
        onConfirm={confirmBooking}
        confirming={confirming}
        error={error}
        movieTitle={show?.movie ?? ''}
        theatre={show?.theatre ?? ''}
        when={when}
        seatLabels={selectedSeats.map(seatLabel).sort()}
        total={total}
        clientSecret={bookingMeta?.clientSecret}
        bookingId={bookingMeta?.bookingId}
      />

      {/* Success toast */}
      {confirmed && (
        <div className="fixed inset-0 z-[60] grid place-items-center bg-black/70 backdrop-blur-sm">
          <div className="glass flex flex-col items-center gap-3 rounded-2xl border border-accent/40 p-8 glow-emerald">
            <CheckCircle2 className="h-14 w-14 text-accent" />
            <p className="text-lg font-bold">Booking confirmed!</p>
            <p className="text-sm text-muted-foreground">Redirecting to your tickets…</p>
          </div>
        </div>
      )}
    </div>
  )
}
