import { QrCode, Calendar, Clock, MapPin, Armchair } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { MOCK_BOOKINGS, type Booking } from '@/data/movies'

function BoardingPass({ booking }: { booking: Booking }) {
  const upcoming = booking.status === 'Upcoming'
  return (
    <div
      className={cnPass(upcoming)}
    >
      {/* Poster / left stub */}
      <div className="relative w-28 shrink-0 overflow-hidden sm:w-36">
        <img
          src={booking.poster || '/placeholder.svg'}
          alt={`${booking.movieTitle} poster`}
          className="h-full w-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-transparent to-card" />
      </div>

      {/* Perforation */}
      <div className="relative flex flex-col items-center justify-evenly border-l-2 border-dashed border-border/60 px-0">
        <span className="absolute -top-2 h-4 w-4 -translate-y-1/2 rounded-full bg-background" />
        <span className="absolute -bottom-2 h-4 w-4 translate-y-1/2 rounded-full bg-background" />
      </div>

      {/* Details */}
      <div className="flex min-w-0 flex-1 flex-col justify-between p-4">
        <div>
          <div className="flex items-start justify-between gap-2">
            <h3 className="truncate text-lg font-bold tracking-tight">
              {booking.movieTitle}
            </h3>
            <Badge tone={upcoming ? 'emerald' : 'muted'}>
              {booking.status}
            </Badge>
          </div>
          <div className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1.5">
              <Calendar className="h-3.5 w-3.5" /> {booking.date}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5" /> {booking.time}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="h-3.5 w-3.5" /> {booking.hall}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Armchair className="h-3.5 w-3.5" /> {booking.seats.join(', ')}
            </span>
          </div>
        </div>

        <div className="mt-3 flex items-end justify-between">
          <div>
            <p className="text-[10px] uppercase tracking-wide text-muted-foreground/70">
              Booking ID
            </p>
            <p className="font-mono text-sm">{booking.id}</p>
          </div>
          <div className="flex items-center gap-3">
            <p className="font-mono text-lg font-bold text-accent">
              ${booking.total}
            </p>
            <div className="grid h-12 w-12 place-items-center rounded-md border border-border bg-muted/40 text-muted-foreground">
              <QrCode className="h-8 w-8" />
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

function cnPass(upcoming: boolean) {
  return [
    'flex overflow-hidden rounded-2xl border bg-card',
    upcoming ? 'border-accent/30 glow-emerald' : 'border-border',
  ].join(' ')
}

export function HistoryPage() {
  const upcoming = MOCK_BOOKINGS.filter((b) => b.status === 'Upcoming')
  const past = MOCK_BOOKINGS.filter((b) => b.status === 'Watched')

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">My Tickets</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Your digital boarding passes, all in one place.
        </p>
      </div>

      {upcoming.length > 0 && (
        <section className="space-y-4">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
            Upcoming
          </h2>
          <div className="grid gap-4 lg:grid-cols-2">
            {upcoming.map((b) => (
              <BoardingPass key={b.id} booking={b} />
            ))}
          </div>
        </section>
      )}

      <section className="space-y-4">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
          Past bookings
        </h2>
        <div className="grid gap-4 lg:grid-cols-2">
          {past.map((b) => (
            <BoardingPass key={b.id} booking={b} />
          ))}
        </div>
      </section>
    </div>
  )
}
