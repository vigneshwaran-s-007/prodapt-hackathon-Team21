import { useEffect, useMemo, useState } from 'react'
import { useParams, Link, Navigate, useNavigate } from 'react-router-dom'
import { ArrowLeft, CheckCircle2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { AssistantSeatSlot } from '@/components/slots'
import { CheckoutModal } from '@/components/CheckoutModal'
import { getShow, getMovie, getBookedSeats } from '@/data/movies'
import { useBookingStore } from '@/store/useBookingStore'

const ROWS = 8 // A - H
const COLS = 10
const BOOKING_FEE = 2

export function SeatMapPage() {
  const { showId } = useParams()
  const navigate = useNavigate()

  const show = showId ? getShow(showId) : undefined
  const movie = show ? getMovie(show.movieId) : undefined

  const setActiveShow = useBookingStore((s) => s.setActiveShow)
  const selectedSeats = useBookingStore((s) => s.selectedSeats)
  const toggleSeat = useBookingStore((s) => s.toggleSeat)
  const clearSeats = useBookingStore((s) => s.clearSeats)

  const [checkoutOpen, setCheckoutOpen] = useState(false)
  const [confirmed, setConfirmed] = useState(false)

  const bookedSeats = useMemo(
    () => (showId ? getBookedSeats(showId) : new Set<string>()),
    [showId],
  )

  useEffect(() => {
    if (showId) setActiveShow(showId)
  }, [showId, setActiveShow])

  if (!show || !movie) return <Navigate to="/showcase" replace />

  const subtotal = selectedSeats.length * show.basePrice
  const total = subtotal + (selectedSeats.length ? BOOKING_FEE : 0)

  const seatId = (r: number, c: number) =>
    `${String.fromCharCode(65 + r)}${c + 1}`

  const confirmBooking = () => {
    setConfirmed(true)
    setCheckoutOpen(false)
    setTimeout(() => {
      clearSeats()
      navigate('/history')
    }, 1400)
  }

  return (
    <div className="space-y-6 pb-40">
      <Link
        to={`/movie/${movie.id}`}
        className="inline-flex items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" /> Back to {movie.title}
      </Link>

      {/* Teammate integration: AI seat assistant */}
      <AssistantSeatSlot />

      <div className="text-center">
        <h1 className="text-2xl font-bold tracking-tight">Select your seats</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {movie.title} · {show.time} · {show.hall} · {show.format}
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
          {Array.from({ length: ROWS }).map((_, r) => (
            <div key={r} className="flex items-center gap-2">
              <span className="w-4 text-center text-xs font-medium text-muted-foreground">
                {String.fromCharCode(65 + r)}
              </span>
              <div className="flex gap-2">
                {Array.from({ length: COLS }).map((_, c) => {
                  const id = seatId(r, c)
                  const isBooked = bookedSeats.has(id)
                  const isSelected = selectedSeats.includes(id)
                  return (
                    <button
                      key={id}
                      type="button"
                      disabled={isBooked}
                      onClick={() => toggleSeat(id)}
                      aria-label={`Seat ${id}${
                        isBooked ? ', booked' : isSelected ? ', selected' : ''
                      }`}
                      aria-pressed={isSelected}
                      className={cn(
                        'h-7 w-7 rounded-md border text-[10px] font-medium transition-all sm:h-8 sm:w-8',
                        isBooked &&
                          'cursor-not-allowed border-destructive/40 bg-destructive/25 text-destructive-foreground/40',
                        isSelected &&
                          'border-accent bg-accent text-accent-foreground glow-emerald scale-105',
                        !isBooked &&
                          !isSelected &&
                          'border-border bg-muted/50 text-muted-foreground hover:border-accent/50 hover:text-foreground',
                      )}
                    >
                      {c + 1}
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
          <span className="h-4 w-4 rounded border border-border bg-muted/50" />
          Available
        </span>
        <span className="flex items-center gap-2">
          <span className="h-4 w-4 rounded border border-accent bg-accent" />
          Selected
        </span>
        <span className="flex items-center gap-2">
          <span className="h-4 w-4 rounded border border-destructive/40 bg-destructive/25" />
          Booked
        </span>
      </div>

      {/* Checkout summary footer */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-border glass">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <div className="min-w-0">
            <p className="text-xs text-muted-foreground">
              {selectedSeats.length
                ? `${selectedSeats.length} seat${
                    selectedSeats.length > 1 ? 's' : ''
                  } selected`
                : 'No seats selected'}
            </p>
            <div className="flex items-center gap-2">
              <p className="truncate font-mono text-sm text-foreground">
                {selectedSeats.length
                  ? [...selectedSeats].sort().join(', ')
                  : '—'}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-4">
            <div className="text-right">
              <p className="text-xs text-muted-foreground">Total</p>
              <p className="font-mono text-xl font-bold text-accent">
                ${total}
              </p>
            </div>
            <Button
              size="lg"
              disabled={selectedSeats.length === 0}
              onClick={() => setCheckoutOpen(true)}
            >
              Checkout
            </Button>
          </div>
        </div>
      </div>

      <CheckoutModal
        open={checkoutOpen}
        onClose={() => setCheckoutOpen(false)}
        onConfirm={confirmBooking}
        movie={movie}
        show={show}
        seats={[...selectedSeats].sort()}
        total={total}
      />

      {/* Success toast */}
      {confirmed && (
        <div className="fixed inset-0 z-[60] grid place-items-center bg-black/70 backdrop-blur-sm">
          <div className="glass flex flex-col items-center gap-3 rounded-2xl border border-accent/40 p-8 glow-emerald">
            <CheckCircle2 className="h-14 w-14 text-accent" />
            <p className="text-lg font-bold">Booking confirmed!</p>
            <p className="text-sm text-muted-foreground">
              Redirecting to your tickets…
            </p>
          </div>
        </div>
      )}
    </div>
  )
}
