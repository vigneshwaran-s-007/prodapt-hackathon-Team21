import { useState } from 'react'
import { CreditCard, Loader2, ShieldCheck } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { money } from '@/lib/format'

const PAYMENT_MODE = import.meta.env.VITE_PAYMENT_MODE || 'mock'

type PaymentFormProps = {
  clientSecret: string
  amount: number
  onSuccess: (providerRef: string) => void
  onError?: (err: Error) => void
}

export function PaymentForm({ clientSecret, amount, onSuccess, onError }: PaymentFormProps) {
  const [processing, setProcessing] = useState(false)
  const isMock = PAYMENT_MODE !== 'stripe' || String(clientSecret).startsWith('mock_')

  const handlePay = async () => {
    if (processing) return
    setProcessing(true)
    try {
      if (isMock) {
        // Simulate payment processing delay
        await new Promise((r) => setTimeout(r, 800))
        const ref = String(clientSecret).replace('mock_cs_', 'mock_pi_')
        onSuccess(ref)
      } else {
        // Real Stripe — would use @stripe/stripe-js here
        onError?.(new Error('Real Stripe not configured on this build. Set VITE_PAYMENT_MODE=mock.'))
      }
    } catch (err: any) {
      onError?.(err)
    } finally {
      setProcessing(false)
    }
  }

  return (
    <div className="space-y-3 rounded-xl border border-border bg-card/60 p-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <CreditCard className="h-4 w-4 text-primary" />
          <span className="text-sm font-semibold">Payment</span>
        </div>
        <span className="rounded-full bg-primary/15 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wider text-primary">
          {isMock ? '🧪 Mock' : '💳 Stripe'}
        </span>
      </div>

      {isMock && (
        <p className="text-xs text-muted-foreground">
          Mock mode — no real charge will be made.
        </p>
      )}

      <div className="flex items-center justify-between rounded-lg bg-muted/40 px-3 py-2">
        <span className="text-sm text-muted-foreground">Amount</span>
        <span className="font-mono text-lg font-bold text-accent">{money(amount)}</span>
      </div>

      <Button
        variant="emerald"
        size="lg"
        onClick={handlePay}
        disabled={processing}
        className="w-full"
      >
        {processing ? (
          <><Loader2 className="h-4 w-4 animate-spin" /> Processing…</>
        ) : (
          <><ShieldCheck className="h-4 w-4" /> Pay {money(amount)}{isMock ? ' (mock)' : ''}</>
        )}
      </Button>

      <div className="flex items-center justify-center gap-1.5 text-[10px] text-muted-foreground/60">
        <ShieldCheck className="h-3 w-3" />
        <span>Card data never touches our servers</span>
      </div>
    </div>
  )
}
