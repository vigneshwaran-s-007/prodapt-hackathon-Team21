import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { Sparkles, Star, Play, TrendingUp } from 'lucide-react'
import { MovieCard } from '@/components/MovieCard'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { MOVIES } from '@/data/movies'
import { useBookingStore } from '@/store/useBookingStore'

export function ShowcasePage() {
  const prefs = useBookingStore((s) => s.prefs)

  const recommended = useMemo(() => MOVIES.filter((m) => m.aiReason), [])
  const hero = MOVIES.find((m) => m.id === 'the-glasshouse') ?? MOVIES[0]

  const firstGenre = prefs.genres[0]

  return (
    <div className="space-y-10">
      {/* Hero */}
      <section className="relative overflow-hidden rounded-2xl border border-border">
        <img
          src={hero.backdrop || '/placeholder.svg'}
          alt=""
          aria-hidden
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
          <p className="text-pretty text-sm text-muted-foreground sm:text-base">
            {hero.synopsis}
          </p>
          <div className="flex flex-wrap items-center gap-3 pt-2">
            <Link to={`/movie/${hero.id}`}>
              <Button size="lg">
                <Play className="h-4 w-4 fill-current" /> Book tickets
              </Button>
            </Link>
            <span className="text-sm text-muted-foreground">
              {hero.runtime} · {hero.genres.join(', ')}
            </span>
          </div>
        </div>
      </section>

      {/* Greeting */}
      <div className="flex items-end justify-between">
        <div>
          <p className="text-sm text-muted-foreground">Good evening</p>
          <h2 className="text-2xl font-bold tracking-tight">
            {firstGenre
              ? `More ${firstGenre} for you`
              : 'What are we watching?'}
          </h2>
        </div>
      </div>

      {/* AI Recommendations row */}
      <section>
        <div className="mb-4 flex items-center gap-2">
          <span className="grid h-8 w-8 place-items-center rounded-lg bg-primary/15 text-primary">
            <Sparkles className="h-4 w-4" />
          </span>
          <div>
            <h2 className="text-lg font-bold tracking-tight">
              AI Personalized Recommendations
            </h2>
            <p className="text-xs text-muted-foreground">
              Tuned to your taste profile
            </p>
          </div>
        </div>
        <div className="flex gap-4 overflow-x-auto pb-4 [scrollbar-width:thin]">
          {recommended.map((m) => (
            <div key={m.id} className="w-40 shrink-0 sm:w-48">
              <MovieCard movie={m} showReason />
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
          {MOVIES.map((m) => (
            <MovieCard key={m.id} movie={m} />
          ))}
        </div>
      </section>
    </div>
  )
}
