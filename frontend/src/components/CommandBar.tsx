import { useState, useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { Sparkles, Loader2, ArrowRight, Command } from 'lucide-react'
import { aiIntent, type AiIntentResponse } from '@/lib/api'
import { useBookingStore } from '@/store/useBookingStore'
import { cn } from '@/lib/utils'

export function CommandBar({ compact }: { compact?: boolean }) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState<AiIntentResponse | null>(null)
  const [error, setError] = useState<string | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const navigate = useNavigate()
  const toggleSeat = useBookingStore((s) => s.toggleSeat)
  const clearSeats = useBookingStore((s) => s.clearSeats)
  const setActiveShow = useBookingStore((s) => s.setActiveShow)

  // Ctrl+K to toggle
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault()
        setOpen((v) => !v)
      }
      if (e.key === 'Escape') setOpen(false)
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [])

  useEffect(() => {
    if (open) setTimeout(() => inputRef.current?.focus(), 50)
  }, [open])

  // One-tap starters shown before the user has asked anything, so the bar is
  // never a blank prompt. Clicking one fires it immediately.
  const QUICK_ASKS = [
    'Cheapest Friday evening show',
    'Show me sci-fi movies',
    '2 recliner seats tonight',
    'Theatres near me',
  ]

  const handleSubmit = async (override?: string) => {
    const q = (override ?? query).trim()
    if (!q || loading) return
    if (override) setQuery(override)
    setLoading(true)
    setResult(null)
    setError(null)
    try {
      const res = await aiIntent(q)
      setResult(res)
      if (res.directive) handleDirective(res.directive)
    } catch (e: any) {
      setError(e.message || 'AI request failed')
    } finally {
      setLoading(false)
    }
  }

  const handleDirective = (d: AiIntentResponse['directive']) => {
    if (!d) return
    switch (d.action) {
      case 'navigate_to_seatmap':
        if (d.showId) {
          clearSeats()
          setActiveShow(d.showId)
          if (d.suggestedSeatIds) {
            d.suggestedSeatIds.forEach((id) => toggleSeat(id))
          }
          navigate(`/seat-map/${d.showId}`)
        }
        setOpen(false)
        break
      case 'filter_showcase':
        navigate(`/showcase?genre=${d.genre || ''}`)
        setOpen(false)
        break
      case 'suggest_theatre':
        navigate('/showcase?openTheatreMap=true')
        setOpen(false)
        break
    }
  }

  // Compact trigger for navbar
  if (compact && !open) {
    return (
      <button
        onClick={() => setOpen(true)}
        className="flex w-full max-w-md items-center gap-2 rounded-xl border border-border bg-muted/40 px-3 py-2 text-sm text-muted-foreground transition-all hover:border-primary/40 hover:bg-muted/60"
      >
        <Sparkles className="h-4 w-4 text-primary" />
        <span className="flex-1 text-left">Ask CineAI anything…</span>
        <kbd className="hidden rounded-md border border-border bg-card px-1.5 py-0.5 font-mono text-[10px] sm:inline-block">
          Ctrl K
        </kbd>
      </button>
    )
  }

  if (!open) return null

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-[15vh] p-4"
      onClick={() => setOpen(false)}
    >
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" />
      <div
        className="glass relative w-full max-w-lg rounded-2xl border border-primary/30 shadow-2xl glow-violet"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Input */}
        <div className="flex items-center gap-3 border-b border-border px-4 py-3">
          <Sparkles className="h-5 w-5 shrink-0 text-primary" />
          <input
            ref={inputRef}
            type="text"
            placeholder='Ask CineAI… e.g. "2 aisle seats for cheapest Friday show"'
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleSubmit()}
            className="flex-1 bg-transparent text-sm text-foreground placeholder:text-muted-foreground/60 outline-none"
          />
          {loading ? (
            <Loader2 className="h-4 w-4 animate-spin text-primary" />
          ) : (
            <button
              onClick={() => handleSubmit()}
              disabled={!query.trim()}
              className="grid h-7 w-7 place-items-center rounded-lg bg-primary/20 text-primary transition-colors hover:bg-primary/30 disabled:opacity-40"
            >
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        {/* Quick starters — only while nothing has been asked yet */}
        {!result && !error && !loading && (
          <div className="px-4 py-3">
            <p className="mb-2 text-[10px] font-medium uppercase tracking-wider text-muted-foreground/60">
              Try asking
            </p>
            <div className="flex flex-wrap gap-2">
              {QUICK_ASKS.map((q) => (
                <button
                  key={q}
                  onClick={() => handleSubmit(q)}
                  className="rounded-full border border-border bg-muted/40 px-3 py-1.5 text-xs text-muted-foreground transition-colors hover:border-primary/40 hover:bg-primary/10 hover:text-primary"
                >
                  {q}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Result */}
        {(result || error) && (
          <div className="px-4 py-3">
            {error ? (
              <p className="text-sm text-destructive">{error}</p>
            ) : result ? (
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <span className="rounded-full bg-accent/15 px-2 py-0.5 text-xs font-medium text-accent">
                    {result.intent}
                  </span>
                  {result.directive?.action && (
                    <span className="rounded-full bg-primary/15 px-2 py-0.5 text-xs font-medium text-primary">
                      → {result.directive.action.replace(/_/g, ' ')}
                    </span>
                  )}
                </div>
                {result.directive?.message && (
                  <p className="text-sm text-muted-foreground">{result.directive.message}</p>
                )}
              </div>
            ) : null}
          </div>
        )}

        {/* Footer hint */}
        <div className="flex items-center justify-between border-t border-border px-4 py-2 text-[10px] text-muted-foreground/60">
          <span>Powered by CineAI</span>
          <span>ESC to close</span>
        </div>
      </div>
    </div>
  )
}
