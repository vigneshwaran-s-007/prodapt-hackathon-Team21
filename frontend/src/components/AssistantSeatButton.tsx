import { useState } from 'react'
import { Bot, Loader2, Sparkles } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { aiIntent } from '@/lib/api'
import { useBookingStore } from '@/store/useBookingStore'

export function AssistantSeatButton() {
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const activeShowId = useBookingStore((s) => s.activeShowId)
  const selectedSeatIds = useBookingStore((s) => s.selectedSeatIds)
  const toggleSeat = useBookingStore((s) => s.toggleSeat)
  const clearSeats = useBookingStore((s) => s.clearSeats)

  const handleSuggest = async () => {
    if (!activeShowId || loading) return
    setLoading(true)
    setMessage(null)
    try {
      // The backend resolver reads the show + seat count from
      // `context.seatSelectionContext` — sending a flat { showId } makes it
      // fall back to an arbitrary show and return zero seats.
      const count = selectedSeatIds.length || 2
      const res = await aiIntent(`suggest the best ${count} available seats`, {
        seatSelectionContext: { showId: activeShowId, count },
        currentPage: 'seatmap',
      })
      if (res.directive?.suggestedSeatIds?.length) {
        clearSeats()
        res.directive.suggestedSeatIds.forEach((id) => toggleSeat(id))
        setMessage(res.directive.message || `Selected ${res.directive.suggestedSeatIds.length} seats for you!`)
      } else {
        setMessage(res.directive?.message || 'No suggestions available right now.')
      }
    } catch {
      setMessage('Could not get AI suggestions.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="flex flex-col items-center gap-2 rounded-xl border border-primary/30 bg-primary/5 p-4">
      <div className="flex w-full items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="grid h-8 w-8 place-items-center rounded-lg bg-primary/15 text-primary">
            <Bot className="h-4 w-4" />
          </span>
          <div>
            <p className="text-sm font-semibold">AI Seat Assistant</p>
            <p className="text-xs text-muted-foreground">Let AI pick the best seats for you</p>
          </div>
        </div>
        <Button
          variant="primary"
          size="sm"
          onClick={handleSuggest}
          disabled={loading || !activeShowId}
        >
          {loading ? (
            <><Loader2 className="h-3.5 w-3.5 animate-spin" /> Thinking…</>
          ) : (
            <><Sparkles className="h-3.5 w-3.5" /> Suggest seats</>
          )}
        </Button>
      </div>
      {message && (
        <p className="w-full rounded-lg bg-accent/10 px-3 py-2 text-xs text-accent">
          {message}
        </p>
      )}
    </div>
  )
}
