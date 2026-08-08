import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Sparkles,
  ArmchairIcon,
  Check,
  ChevronRight,
  Wallet,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { ALL_GENRES } from '@/data/movies'
import { savePreferences } from '@/lib/api'
import {
  useBookingStore,
  type SeatPosition,
  type BudgetTier,
} from '@/store/useBookingStore'

// UI options -> backend schema enums.
const SEAT_SIDE: Record<SeatPosition, 'aisle' | 'center'> = {
  Aisle: 'aisle',
  Center: 'center',
  'No preference': 'center',
}
const BUDGET: Record<BudgetTier, 'regular' | 'premium' | 'recliner'> = {
  Saver: 'regular',
  Standard: 'premium',
  Premium: 'recliner',
}

const SEAT_OPTIONS: { value: SeatPosition; label: string; hint: string }[] = [
  { value: 'Aisle', label: 'Aisle', hint: 'Easy in & out' },
  { value: 'Center', label: 'Center', hint: 'Best view in the house' },
  { value: 'No preference', label: 'Surprise me', hint: 'Let AI decide' },
]

const BUDGET_OPTIONS: {
  value: BudgetTier
  label: string
  price: string
  hint: string
}[] = [
  { value: 'Saver', label: 'Saver', price: '$', hint: 'Standard seating' },
  { value: 'Standard', label: 'Standard', price: '$$', hint: 'Premium halls' },
  { value: 'Premium', label: 'Premium', price: '$$$', hint: 'Recliners & IMAX' },
]

export function OnboardingPage() {
  const navigate = useNavigate()
  const setOnboarded = useBookingStore((s) => s.setOnboarded)

  const [genres, setGenres] = useState<string[]>([])
  const [seat, setSeat] = useState<SeatPosition | null>(null)
  const [budget, setBudget] = useState<BudgetTier | null>(null)
  const [saving, setSaving] = useState(false)

  const toggleGenre = (g: string) =>
    setGenres((prev) =>
      prev.includes(g) ? prev.filter((x) => x !== g) : [...prev, g],
    )

  const canFinish = genres.length > 0 && seat && budget

  const finish = async () => {
    if (saving) return
    setSaving(true)
    try {
      // Persist to the backend only if the survey was actually filled in;
      // "Skip for now" still enters the app (preferences stay unset -> 404).
      if (canFinish) {
        await savePreferences({
          genres,
          languages: [],
          seat_position: 'middle',
          seat_side: SEAT_SIDE[seat as SeatPosition],
          budget_tier: BUDGET[budget as BudgetTier],
        })
        setOnboarded(true)
      }
      navigate('/showcase')
    } catch {
      setSaving(false)
    }
  }

  return (
    <div className="relative flex min-h-screen items-center justify-center p-4">
      <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute left-1/2 top-0 h-96 w-96 -translate-x-1/2 rounded-full bg-primary/20 blur-[130px]" />
        <div className="absolute bottom-10 right-1/4 h-72 w-72 rounded-full bg-accent/15 blur-[120px]" />
      </div>

      {/* Modal-style survey card */}
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Personalize your experience"
        className="glass relative w-full max-w-2xl rounded-2xl border border-border p-6 shadow-2xl sm:p-8"
      >
        <div className="flex items-center gap-2">
          <span className="grid h-9 w-9 place-items-center rounded-lg bg-primary/15 text-primary">
            <Sparkles className="h-4 w-4" />
          </span>
          <span className="text-xs font-medium uppercase tracking-widest text-primary/80">
            Personalize
          </span>
        </div>

        <h1 className="mt-4 text-balance text-3xl font-extrabold tracking-tight">
          Let&apos;s tune your feed
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Three quick questions so our AI can pick the perfect movies for you.
        </p>

        {/* Genres */}
        <section className="mt-8">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-semibold">Favorite genres</h2>
            <span className="text-xs text-muted-foreground">
              {genres.length} selected
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            {ALL_GENRES.map((g) => {
              const active = genres.includes(g)
              return (
                <button
                  key={g}
                  type="button"
                  onClick={() => toggleGenre(g)}
                  className={cn(
                    'inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-sm font-medium transition-all',
                    active
                      ? 'border-primary/40 bg-primary/15 text-primary glow-violet'
                      : 'border-border bg-muted/40 text-muted-foreground hover:border-primary/30 hover:text-foreground',
                  )}
                >
                  {active && <Check className="h-3.5 w-3.5" />}
                  {g}
                </button>
              )
            })}
          </div>
        </section>

        {/* Seat position */}
        <section className="mt-8">
          <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold">
            <ArmchairIcon className="h-4 w-4 text-muted-foreground" />
            Seat position
          </h2>
          <div className="grid gap-3 sm:grid-cols-3">
            {SEAT_OPTIONS.map((o) => {
              const active = seat === o.value
              return (
                <button
                  key={o.value}
                  type="button"
                  onClick={() => setSeat(o.value)}
                  className={cn(
                    'rounded-xl border p-4 text-left transition-all',
                    active
                      ? 'border-accent/40 bg-accent/10 glow-emerald'
                      : 'border-border bg-muted/30 hover:border-accent/30',
                  )}
                >
                  <p className="text-sm font-semibold">{o.label}</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {o.hint}
                  </p>
                </button>
              )
            })}
          </div>
        </section>

        {/* Budget */}
        <section className="mt-8">
          <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold">
            <Wallet className="h-4 w-4 text-muted-foreground" />
            Budget tier
          </h2>
          <div className="grid gap-3 sm:grid-cols-3">
            {BUDGET_OPTIONS.map((o) => {
              const active = budget === o.value
              return (
                <button
                  key={o.value}
                  type="button"
                  onClick={() => setBudget(o.value)}
                  className={cn(
                    'flex items-center justify-between rounded-xl border p-4 text-left transition-all',
                    active
                      ? 'border-primary/40 bg-primary/10 glow-violet'
                      : 'border-border bg-muted/30 hover:border-primary/30',
                  )}
                >
                  <div>
                    <p className="text-sm font-semibold">{o.label}</p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {o.hint}
                    </p>
                  </div>
                  <span
                    className={cn(
                      'font-mono text-lg font-bold',
                      active ? 'text-primary' : 'text-muted-foreground/60',
                    )}
                  >
                    {o.price}
                  </span>
                </button>
              )
            })}
          </div>
        </section>

        <div className="mt-8 flex items-center justify-between gap-4">
          <button
            onClick={finish}
            className="text-sm text-muted-foreground transition-colors hover:text-foreground"
          >
            Skip for now
          </button>
          <Button onClick={finish} disabled={!canFinish || saving} size="lg">
            {saving ? 'Saving…' : 'Enter CineAI'}
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </div>
  )
}
