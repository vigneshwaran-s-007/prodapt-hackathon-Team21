import { useParams, Link, Navigate } from 'react-router-dom'
import { ArrowLeft, Star, Clock, Calendar, Ticket } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'
import { getMovie, getShowtimes, type Showtime } from '@/data/movies'
import { TheatreMapSlot } from '@/components/slots'

const formatTone: Record<Showtime['format'], string> = {
  '2D': 'border-border text-muted-foreground',
  '3D': 'border-primary/30 text-primary',
  IMAX: 'border-accent/30 text-accent',
  Dolby: 'border-primary/30 text-primary',
}

export function MovieDetailPage() {
  const { id } = useParams()
  const movie = id ? getMovie(id) : undefined

  if (!movie) return <Navigate to="/showcase" replace />

  const showtimes = getShowtimes(movie.id)

  return (
    <div className="space-y-8">
      <Link
        to="/showcase"
        className="inline-flex items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" /> Back to showcase
      </Link>

      {/* Header */}
      <div className="grid gap-6 md:grid-cols-[220px_1fr]">
        <div className="overflow-hidden rounded-xl border border-border">
          <img
            src={movie.poster || '/placeholder.svg'}
            alt={`${movie.title} poster`}
            className="aspect-[2/3] w-full object-cover"
          />
        </div>

        <div>
          <div className="flex flex-wrap gap-2">
            {movie.genres.map((g) => (
              <Badge key={g} tone="violet">
                {g}
              </Badge>
            ))}
          </div>
          <h1 className="mt-3 text-balance text-4xl font-extrabold tracking-tight">
            {movie.title}
          </h1>
          <div className="mt-3 flex flex-wrap items-center gap-4 text-sm text-muted-foreground">
            <span className="inline-flex items-center gap-1.5 font-semibold text-foreground">
              <Star className="h-4 w-4 fill-accent text-accent" />
              {movie.rating.toFixed(1)}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Clock className="h-4 w-4" /> {movie.runtime}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Calendar className="h-4 w-4" /> {movie.year}
            </span>
          </div>
          <p className="mt-5 max-w-2xl text-pretty leading-relaxed text-muted-foreground">
            {movie.synopsis}
          </p>
        </div>
      </div>

      {/* Showtimes */}
      <section>
        <h2 className="mb-4 flex items-center gap-2 text-lg font-bold tracking-tight">
          <Ticket className="h-5 w-5 text-primary" /> Showtimes · Today
        </h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {showtimes.map((s) => (
            <Link
              key={s.id}
              to={`/seat-map/${s.id}`}
              className="group flex items-center justify-between rounded-xl border border-border bg-card p-4 transition-all hover:-translate-y-0.5 hover:border-accent/40 hover:glow-emerald"
            >
              <div>
                <p className="text-lg font-bold">{s.time}</p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {s.hall} · {s.priceTier}
                </p>
              </div>
              <div className="flex flex-col items-end gap-1.5">
                <span
                  className={cn(
                    'rounded-md border px-2 py-0.5 text-xs font-semibold',
                    formatTone[s.format],
                  )}
                >
                  {s.format}
                </span>
                <span className="font-mono text-sm text-accent">
                  ${s.basePrice}
                </span>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Teammate integration: Theatre map */}
      <section>
        <h2 className="mb-3 text-sm font-semibold text-muted-foreground">
          Getting there
        </h2>
        <TheatreMapSlot />
      </section>
    </div>
  )
}
