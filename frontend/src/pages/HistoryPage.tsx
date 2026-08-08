import { useEffect, useState } from 'react'
import { QrCode, Calendar, Clock, Armchair, Loader2, Ticket } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { getBookings, type BookingHistory } from '@/lib/api'
import { fmtDateTime, seatLabel } from '@/lib/format'

function BoardingPass({ booking }: { booking: BookingHistory }) {
  const confirmed = booking.status === 'confirmed'
  const { date, time } = fmtDateTime(booking.showtime)
  return (
    <div
      className={[
        'flex overflow-hidden rounded-2xl border bg-card',
        confirmed ? 'border-accent/30 glow-emerald' : 'border-border',
      ].join(' ')}
    >
      {/* Left stub */}
      <div className="relative grid w-24 shrink-0 place-items-center bg-gradient-to-br from-primary/20 to-accent/10 sm:w-32">
        <Ticket className="h-10 w-10 text-primary/70" />
      </div>

      {/* Perforation */}
      <div className="relative flex flex-col items-center justify-evenly border-l-2 border-dashed border-border/60">
        <span className="absolute -top-2 h-4 w-4 -translate-y-1/2 rounded-full bg-background" />
        <span className="absolute -bottom-2 h-4 w-4 translate-y-1/2 rounded-full bg-background" />
      </div>

      {/* Details */}
      <div className="flex min-w-0 flex-1 flex-col justify-between p-4">
        <div>
          <div className="flex items-start justify-between gap-2">
            <h3 className="truncate text-lg font-bold tracking-tight">{booking.movie}</h3>
            <Badge tone={confirmed ? 'emerald' : 'muted'} className="capitalize">
              {booking.status}
            </Badge>
          </div>
          <div className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1.5">
              <Calendar className="h-3.5 w-3.5" /> {date}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5" /> {time}
            </span>
            <span className="col-span-2 inline-flex items-center gap-1.5">
              <Armchair className="h-3.5 w-3.5" />
              {booking.seats.map(seatLabel).join(', ') || '—'}
            </span>
          </div>
        </div>

        <div className="mt-3 flex items-end justify-between">
          <div>
            <p className="text-[10px] uppercase tracking-wide text-muted-foreground/70">Booking ID</p>
            <p className="font-mono text-sm">CINEAI-{booking.id}</p>
          </div>
          <div className="grid h-12 w-12 place-items-center rounded-md border border-border bg-muted/40 text-muted-foreground">
            <QrCode className="h-8 w-8" />
          </div>
        </div>
      </div>
    </div>
  )
}

export function HistoryPage() {
  const [bookings, setBookings] = useState<BookingHistory[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let alive = true
    ;(async () => {
      try {
        const rows = await getBookings()
        if (alive) setBookings(rows)
      } catch {
        if (alive) setError('Could not load your tickets.')
      } finally {
        if (alive) setLoading(false)
      }
    })()
    return () => {
      alive = false
    }
  }, [])

  const confirmed = bookings.filter((b) => b.status === 'confirmed')
  const other = bookings.filter((b) => b.status !== 'confirmed')

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">My Tickets</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Your digital boarding passes, all in one place.
        </p>
      </div>

      {loading ? (
        <div className="grid h-40 place-items-center text-muted-foreground">
          <Loader2 className="h-6 w-6 animate-spin" />
        </div>
      ) : error ? (
        <p className="text-sm text-destructive">{error}</p>
      ) : bookings.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          No tickets yet — book a show from the showcase.
        </p>
      ) : (
        <>
          {confirmed.length > 0 && (
            <section className="space-y-4">
              <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                Confirmed
              </h2>
              <div className="grid gap-4 lg:grid-cols-2">
                {confirmed.map((b) => (
                  <BoardingPass key={b.id} booking={b} />
                ))}
              </div>
            </section>
          )}
          {other.length > 0 && (
            <section className="space-y-4">
              <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                Other
              </h2>
              <div className="grid gap-4 lg:grid-cols-2">
                {other.map((b) => (
                  <BoardingPass key={b.id} booking={b} />
                ))}
              </div>
            </section>
          )}
        </>
      )}
    </div>
  )
}
