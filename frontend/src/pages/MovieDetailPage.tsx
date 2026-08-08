import { useEffect, useState } from 'react'
import { useParams, Link, Navigate } from 'react-router-dom'
import { ArrowLeft, Star, Clock, Ticket, MapPin, Loader2 } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { TheatreMapSlot } from '@/components/slots'
import { getMovie, type MovieDetail } from '@/lib/api'
import { fmtDateTime, money } from '@/lib/format'

export function MovieDetailPage() {
  const { id } = useParams()
  const [movie, setMovie] = useState<MovieDetail | null>(null)
  const [loading, setLoading] = useState(true)
  const [notFound, setNotFound] = useState(false)

  useEffect(() => {
    let alive = true
    ;(async () => {
      try {
        const m = await getMovie(id!)
        if (alive) setMovie(m)
      } catch {
        if (alive) setNotFound(true)
      } finally {
        if (alive) setLoading(false)
      }
    })()
    return () => {
      alive = false
    }
  }, [id])

  if (loading) {
    return (
      <div className="grid h-64 place-items-center text-muted-foreground">
        <Loader2 className="h-6 w-6 animate-spin" />
      </div>
    )
  }
  if (notFound || !movie) return <Navigate to="/showcase" replace />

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
            src={movie.poster_url || '/placeholder.svg'}
            alt={`${movie.title} poster`}
            onError={(e) => {
              ;(e.currentTarget as HTMLImageElement).src = '/placeholder.svg'
            }}
            className="aspect-[2/3] w-full object-cover"
          />
        </div>

        <div>
          <div className="flex flex-wrap gap-2">
            <Badge tone="violet" className="capitalize">
              {movie.genre}
            </Badge>
            <Badge tone="muted">{movie.language}</Badge>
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
              <Clock className="h-4 w-4" /> {movie.runtime} min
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
          <Ticket className="h-5 w-5 text-primary" /> Showtimes
        </h2>
        {movie.shows.length === 0 ? (
          <p className="text-sm text-muted-foreground">No showtimes scheduled yet.</p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {movie.shows.map((s) => {
              const { date, time } = fmtDateTime(s.start_time)
              return (
                <Link
                  key={s.id}
                  to={`/seat-map/${s.id}`}
                  className="group flex items-center justify-between rounded-xl border border-border bg-card p-4 transition-all hover:-translate-y-0.5 hover:border-accent/40 hover:glow-emerald"
                >
                  <div>
                    <p className="text-lg font-bold">{time}</p>
                    <p className="mt-0.5 flex items-center gap-1.5 text-xs text-muted-foreground">
                      <MapPin className="h-3 w-3" /> {s.theatre}
                    </p>
                    <p className="mt-0.5 text-xs text-muted-foreground">{date}</p>
                  </div>
                  <span className="font-mono text-sm text-accent">{money(s.base_price)}</span>
                </Link>
              )
            })}
          </div>
        )}
      </section>

      {/* Teammate integration: Theatre map */}
      <section>
        <h2 className="mb-3 text-sm font-semibold text-muted-foreground">Getting there</h2>
        <TheatreMapSlot />
      </section>
    </div>
  )
}
