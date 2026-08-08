import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Sparkles, Star, Play, TrendingUp, Loader2 } from 'lucide-react'
import { MovieCard } from '@/components/MovieCard'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { getMovies, getPreferences, getRecommendations, type Movie, type Recommendation } from '@/lib/api'

export function ShowcasePage() {
  const [movies, setMovies] = useState<Movie[]>([])
  const [genres, setGenres] = useState<string[]>([])
  const [recs, setRecs] = useState<Recommendation[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let alive = true
    ;(async () => {
      try {
        const [ms, prefs, r] = await Promise.all([
          getMovies('now_showing'), 
          getPreferences(),
          getRecommendations().catch(() => [])
        ])
        if (!alive) return
        setMovies(ms)
        setGenres(prefs?.genres ?? [])
        setRecs(r)
      } catch {
        if (alive) setError('Could not load movies.')
      } finally {
        if (alive) setLoading(false)
      }
    })()
    return () => {
      alive = false
    }
  }, [])

  const firstGenre = genres[0]

  // "Recommendations": movies matching a preferred genre, else the top-rated few.
  // (Real AI recs are Person 3's /recommendations endpoint — swap in later.)
  const recommended = useMemo(() => {
    if (recs.length > 0) {
      return recs.map(r => {
        const m = movies.find(m => m.id === r.movie_id)
        return m ? { movie: m, reason: r.reason } : null
      }).filter(Boolean) as { movie: Movie; reason: string }[]
    }
    const wanted = new Set(genres.map((g) => g.toLowerCase()))
    const matches = movies.filter((m) => wanted.has((m.genre || '').toLowerCase()))
    const base = matches.length ? matches : [...movies].sort((a, b) => b.rating - a.rating)
    return base.slice(0, 6).map(m => ({ movie: m, reason: firstGenre ? `Because you like ${firstGenre}` : 'Top rated' }))
  }, [movies, genres, recs, firstGenre])

  const hero = movies[0]

  if (loading) {
    return (
      <div className="grid h-64 place-items-center text-muted-foreground">
        <Loader2 className="h-6 w-6 animate-spin" />
      </div>
    )
  }
  if (error) return <p className="text-sm text-destructive">{error}</p>

  return (
    <div className="space-y-10">
      {/* Hero */}
      {hero && (
        <section className="relative overflow-hidden rounded-2xl border border-border">
          <img
            src={hero.poster_url || '/placeholder.svg'}
            alt=""
            aria-hidden
            onError={(e) => {
              ;(e.currentTarget as HTMLImageElement).src = '/placeholder.svg'
            }}
            className="absolute inset-0 h-full w-full object-cover opacity-40"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-background via-background/80 to-background/30" />
          <div className="relative flex flex-col gap-4 p-6 sm:p-10 lg:max-w-xl">
            <Badge tone="emerald" className="w-fit">
              <Star className="h-3 w-3 fill-accent" /> Featured this week
            </Badge>
            <h1 className="text-balance text-4xl font-extrabold tracking-tight sm:text-5xl">
              {hero.title}
            </h1>
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Link to={`/movie/${hero.id}`}>
                <Button size="lg">
                  <Play className="h-4 w-4 fill-current" /> Book tickets
                </Button>
              </Link>
              <span className="text-sm capitalize text-muted-foreground">
                {hero.genre} · {hero.language}
              </span>
            </div>
          </div>
        </section>
      )}

      {/* Greeting */}
      <div className="flex items-end justify-between">
        <div>
          <p className="text-sm text-muted-foreground">Good evening</p>
          <h2 className="text-2xl font-bold capitalize tracking-tight">
            {firstGenre ? `More ${firstGenre} for you` : 'What are we watching?'}
          </h2>
        </div>
      </div>

      {/* Recommendations row */}
      <section>
        <div className="mb-4 flex items-center gap-2">
          <span className="grid h-8 w-8 place-items-center rounded-lg bg-primary/15 text-primary">
            <Sparkles className="h-4 w-4" />
          </span>
          <div>
            <h2 className="text-lg font-bold tracking-tight">
              AI Personalized Recommendations
            </h2>
            <p className="text-xs text-muted-foreground">Tuned to your taste profile</p>
          </div>
        </div>
        <div className="flex gap-4 overflow-x-auto pb-4 [scrollbar-width:thin]">
          {recommended.map(({ movie: m, reason }) => (
            <div key={m.id} className="w-40 shrink-0 sm:w-48">
              <MovieCard movie={m} reason={reason} />
            </div>
          ))}
        </div>
      </section>

      {/* Now showing grid */}
      <section>
        <div className="mb-4 flex items-center gap-2">
          <span className="grid h-8 w-8 place-items-center rounded-lg bg-accent/15 text-accent">
            <TrendingUp className="h-4 w-4" />
          </span>
          <h2 className="text-lg font-bold tracking-tight">Now Showing</h2>
        </div>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {movies.map((m) => (
            <MovieCard key={m.id} movie={m} />
          ))}
        </div>
      </section>
    </div>
  )
}
