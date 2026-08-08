import { useEffect, useState } from 'react'
import { MapPin, Navigation, Loader2 } from 'lucide-react'
import { getNearbyTheatres } from '@/lib/api'

const DEMO_LATLNG = import.meta.env.VITE_DEMO_LATLNG || '13.0827,80.2707'

type Theatre = {
  id: number
  name: string
  lat: number
  lng: number
  distance_km: number
}

type TheatreMapProps = {
  onSelect?: (theatre: Theatre) => void
}

export function TheatreMap({ onSelect }: TheatreMapProps) {
  const [theatres, setTheatres] = useState<Theatre[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let alive = true
    ;(async () => {
      try {
        let lat: number, lng: number
        try {
          const pos = await new Promise<GeolocationPosition>((resolve, reject) =>
            navigator.geolocation.getCurrentPosition(resolve, reject, { timeout: 3000 })
          )
          lat = pos.coords.latitude
          lng = pos.coords.longitude
        } catch {
          const parts = DEMO_LATLNG.split(',').map(Number)
          lat = parts[0]
          lng = parts[1]
        }
        const data = await getNearbyTheatres(lat, lng)
        if (alive) setTheatres(data)
      } catch (e: any) {
        if (alive) setError(e.message || 'Could not load theatres')
      } finally {
        if (alive) setLoading(false)
      }
    })()
    return () => { alive = false }
  }, [])

  if (loading) {
    return (
      <div className="flex items-center gap-2 rounded-xl border border-border bg-card/60 p-6 text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" />
        <span className="text-sm">Finding theatres near you…</span>
      </div>
    )
  }

  if (error) {
    return (
      <div className="rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">
        ⚠️ {error}
      </div>
    )
  }

  return (
    <div className="space-y-2 rounded-xl border border-border bg-card/60 p-4">
      <div className="flex items-center gap-2 mb-3">
        <MapPin className="h-4 w-4 text-primary" />
        <h3 className="text-sm font-semibold">Nearby Theatres</h3>
        <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] text-muted-foreground">
          {theatres.length} found
        </span>
      </div>
      <div className="space-y-1.5">
        {theatres.map((theatre) => (
          <button
            key={theatre.id}
            onClick={() => onSelect?.(theatre)}
            className="flex w-full items-center justify-between rounded-lg border border-border bg-muted/30 px-3 py-2.5 text-left transition-all hover:border-accent/40 hover:bg-accent/5"
          >
            <div className="min-w-0">
              <p className="truncate text-sm font-medium">{theatre.name}</p>
              <p className="text-xs text-muted-foreground">
                {theatre.lat.toFixed(4)}, {theatre.lng.toFixed(4)}
              </p>
            </div>
            <div className="flex items-center gap-1.5 shrink-0 ml-3">
              <Navigation className="h-3 w-3 text-accent" />
              <span className="font-mono text-xs font-semibold text-accent">
                {theatre.distance_km?.toFixed(1)} km
              </span>
            </div>
          </button>
        ))}
      </div>
    </div>
  )
}
