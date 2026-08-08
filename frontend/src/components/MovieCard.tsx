import { Link } from 'react-router-dom'
import { Star, Sparkles } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import type { Movie } from '@/lib/api'

export function MovieCard({
  movie,
  reason,
}: {
  movie: Movie
  reason?: string
}) {
  return (
    <Link
      to={`/movie/${movie.id}`}
      className="group relative block overflow-hidden rounded-xl border border-border bg-card transition-all hover:-translate-y-1 hover:border-primary/40 hover:glow-violet"
    >
      <div className="relative aspect-[2/3] overflow-hidden">
        <img
          src={movie.poster_url || '/placeholder.svg'}
          alt={`${movie.title} poster`}
          loading="lazy"
          onError={(e) => {
            ;(e.currentTarget as HTMLImageElement).src = '/placeholder.svg'
          }}
          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-card via-card/10 to-transparent" />

        <div className="absolute left-2 top-2 flex items-center gap-1 rounded-full bg-black/50 px-2 py-1 text-xs font-semibold backdrop-blur">
          <Star className="h-3 w-3 fill-accent text-accent" />
          {movie.rating.toFixed(1)}
        </div>

        {reason && (
          <div className="absolute bottom-2 left-2 right-2">
            <Badge tone="violet" className="max-w-full">
              <Sparkles className="h-3 w-3 shrink-0" />
              <span className="truncate">{reason}</span>
            </Badge>
          </div>
        )}
      </div>

      <div className="p-3">
        <h3 className="truncate text-sm font-semibold">{movie.title}</h3>
        <p className="mt-0.5 truncate text-xs capitalize text-muted-foreground">
          {movie.genre} · {movie.language}
        </p>
      </div>
    </Link>
  )
}
