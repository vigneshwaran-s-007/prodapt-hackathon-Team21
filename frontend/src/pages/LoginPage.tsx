import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Clapperboard, Sparkles, Star, Ticket, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useBookingStore } from '@/store/useBookingStore'
import { getPreferences, tokens } from '@/lib/api'

function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden>
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.27-4.74 3.27-8.1Z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.65l-3.57-2.77c-.99.66-2.26 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23Z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.11a6.6 6.6 0 0 1 0-4.22V7.05H2.18a11 11 0 0 0 0 9.9l3.66-2.84Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 1.46 14.97.5 12 .5A11 11 0 0 0 2.18 7.05l3.66 2.84C6.71 6.68 9.14 4.75 12 4.75Z"
      />
    </svg>
  )
}

export function LoginPage() {
  const navigate = useNavigate()
  const setAuthed = useBookingStore((s) => s.setAuthed)
  const setOnboarded = useBookingStore((s) => s.setOnboarded)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleSignIn = () => {
    setLoading(true)
    setError(null)

    // Open popup to the proxy URL which will redirect to Google
    const popup = window.open('/api/auth/google', 'Google OAuth', 'width=500,height=600')
    if (!popup) {
      setError('Popup blocked! Please allow popups for this site.')
      setLoading(false)
      return
    }

    const pollTimer = window.setInterval(async () => {
      try {
        if (popup.closed) {
          window.clearInterval(pollTimer)
          if (!tokens.isAuthed) {
            setError('Login cancelled')
            setLoading(false)
          }
          return
        }

        // Try to access the popup's location and document.
        // This will throw a DOMException if the popup is currently cross-origin (e.g., on accounts.google.com)
        const popupUrl = popup.location.href
        if (popupUrl.includes('/api/auth/google/callback') || popupUrl.includes('/api/auth/google/failure')) {
          // Browsers like Brave often inject a JSON viewer UI, which breaks innerText.
          // We extract the raw JSON string by matching the curly braces.
          const rawText = popup.document.documentElement?.textContent || ''
          const match = rawText.match(/\{[\s\S]*"jwt"[\s\S]*"refreshToken"[\s\S]*\}/)
          const textToParse = match ? match[0] : (popup.document.body?.innerText || '')

          if (textToParse.includes('jwt')) {
            try {
              // The user might have a malformed boolean if copied weirdly, but JSON.parse expects strict JSON.
              // We'll clean it up just in case there's an anomalous missing quote on "isNewUser":true
              const cleanedText = textToParse.replace(/"isNewUser:true}/g, '"isNewUser":true}')
              const data = JSON.parse(cleanedText)
              
              if (data.error) {
                setError(data.error.message || 'OAuth Error')
              } else if (data.jwt) {
                tokens.set({ jwt: data.jwt, refreshToken: data.refreshToken })
                setAuthed(true)
                const prefs = await getPreferences()
                setOnboarded(Boolean(prefs))
                navigate(prefs ? '/showcase' : '/onboarding')
              }
            } catch (err) {
              console.error("Failed to parse:", textToParse)
              setError('Failed to parse OAuth response')
            }
            window.clearInterval(pollTimer)
            popup.close()
          }
        }
      } catch (e) {
        // Ignore cross-origin DOMException while on accounts.google.com
      }
    }, 500)
  }

  return (
    <div className="relative grid min-h-screen lg:grid-cols-2">
      {/* ambient glows */}
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
        <div className="absolute -top-32 -left-20 h-96 w-96 rounded-full bg-primary/25 blur-[130px]" />
        <div className="absolute bottom-0 left-1/3 h-80 w-80 rounded-full bg-accent/20 blur-[130px]" />
      </div>

      {/* Left / brand panel */}
      <aside className="relative hidden flex-col justify-between overflow-hidden border-r border-border p-12 lg:flex">
        <div className="flex items-center gap-2">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-primary text-primary-foreground glow-violet">
            <Clapperboard className="h-6 w-6" />
          </span>
          <span className="text-xl font-extrabold tracking-tight">
            Cine<span className="text-gradient">AI</span>
          </span>
        </div>

        <div className="max-w-md">
          <h1 className="text-balance text-5xl font-extrabold leading-tight tracking-tight">
            Your cinema,
            <br />
            <span className="text-gradient">curated by AI.</span>
          </h1>
          <p className="mt-4 text-pretty text-muted-foreground">
            Personalized recommendations, intelligent seat maps, and one-tap
            booking. The operating system for movie night.
          </p>

          <ul className="mt-8 space-y-3 text-sm">
            {[
              { icon: Sparkles, text: 'AI picks tuned to your taste' },
              { icon: Ticket, text: 'Frictionless seat & checkout flow' },
              { icon: Star, text: 'Digital boarding-pass tickets' },
            ].map((f) => (
              <li key={f.text} className="flex items-center gap-3">
                <span className="grid h-8 w-8 place-items-center rounded-lg bg-accent/15 text-accent">
                  <f.icon className="h-4 w-4" />
                </span>
                <span className="text-muted-foreground">{f.text}</span>
              </li>
            ))}
          </ul>
        </div>

        <p className="text-xs text-muted-foreground/70">
          {'© 2026 CineAI — a next-gen ticketing experience.'}
        </p>
      </aside>

      {/* Right / auth panel */}
      <div className="flex items-center justify-center p-6 sm:p-12">
        <div className="w-full max-w-sm">
          <div className="mb-8 flex items-center gap-2 lg:hidden">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-primary text-primary-foreground glow-violet">
              <Clapperboard className="h-6 w-6" />
            </span>
            <span className="text-xl font-extrabold tracking-tight">
              Cine<span className="text-gradient">AI</span>
            </span>
          </div>

          <div className="glass rounded-2xl border border-border p-8">
            <h2 className="text-2xl font-bold tracking-tight">Welcome back</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Sign in to continue to your dashboard.
            </p>

            <Button
              variant="glass"
              size="lg"
              onClick={handleSignIn}
              disabled={loading}
              className="mt-8 w-full bg-card/80 hover:bg-card"
            >
              {loading ? <Loader2 className="h-5 w-5 animate-spin" /> : <GoogleIcon />}
              {loading ? 'Signing in…' : 'Sign in with Google'}
            </Button>
            {error && <p className="mt-3 text-center text-xs text-destructive">{error}</p>}

            <div className="my-6 flex items-center gap-3 text-xs text-muted-foreground/70">
              <span className="h-px flex-1 bg-border" />
              secured by CineAI ID
              <span className="h-px flex-1 bg-border" />
            </div>

            <p className="text-center text-xs text-muted-foreground">
              By continuing you agree to our{' '}
              <span className="text-primary/80">Terms</span> and{' '}
              <span className="text-primary/80">Privacy Policy</span>.
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
