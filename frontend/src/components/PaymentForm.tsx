import { useState } from 'react'
import { CreditCard, Loader2, ShieldCheck } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { money } from '@/lib/format'
import { loadStripe } from '@stripe/stripe-js'
import { Elements, PaymentElement, useStripe, useElements } from '@stripe/react-stripe-js'

const PAYMENT_MODE = import.meta.env.VITE_PAYMENT_MODE || 'mock'
const stripePromise = loadStripe(import.meta.env.VITE_STRIPE_PK || '')

type PaymentFormProps = {
  clientSecret: string
  amount: number
  onSuccess: (providerRef: string) => void
  onError?: (err: Error) => void
}

function CheckoutForm({ amount, onSuccess, onError, isMock, clientSecret }: any) {
  const stripe = useStripe()
  const elements = useElements()
  const [processing, setProcessing] = useState(false)

  const handlePay = async (e: React.FormEvent) => {
    e.preventDefault()
    if (processing) return
    setProcessing(true)
    
    try {
      if (isMock) {
        await new Promise((r) => setTimeout(r, 800))
        const ref = String(clientSecret).replace('mock_cs_', 'mock_pi_')
        onSuccess(ref)
      } else {
        if (!stripe || !elements) return

        const { error, paymentIntent } = await stripe.confirmPayment({
          elements,
          redirect: 'if_required',
        })
        
        if (error) {
          onError?.(new Error(error.message || 'Payment failed'))
        } else if (paymentIntent && paymentIntent.status === 'succeeded') {
          onSuccess(paymentIntent.id)
        }
      }
    } catch (err: any) {
      onError?.(err)
    } finally {
      setProcessing(false)
    }
  }

  return (
    <form onSubmit={handlePay} className="space-y-4">
      {!isMock && <PaymentElement />}
      <Button
        type="submit"
        variant="emerald"
        size="lg"
        disabled={processing || (!isMock && (!stripe || !elements))}
        className="w-full mt-2"
      >
        {processing ? (
          <><Loader2 className="h-4 w-4 animate-spin" /> Processing…</>
        ) : (
          <><ShieldCheck className="h-4 w-4" /> Pay {money(amount)}{isMock ? ' (mock)' : ''}</>
        )}
      </Button>
    </form>
  )
}

export function PaymentForm({ clientSecret, amount, onSuccess, onError }: PaymentFormProps) {
  const isMock = PAYMENT_MODE !== 'stripe' || String(clientSecret).startsWith('mock_')

  return (
    <div className="space-y-4 rounded-xl border border-border bg-card/60 p-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <CreditCard className="h-4 w-4 text-primary" />
          <span className="text-sm font-semibold">Payment</span>
        </div>
        <span className="rounded-full bg-primary/15 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wider text-primary">
          {isMock ? '🧪 Mock' : '💳 Stripe'}
        </span>
      </div>

      <div className="flex items-center justify-between rounded-lg bg-muted/40 px-3 py-2">
        <span className="text-sm text-muted-foreground">Amount</span>
        <span className="font-mono text-lg font-bold text-accent">{money(amount)}</span>
      </div>

      {isMock ? (
        <CheckoutForm amount={amount} onSuccess={onSuccess} onError={onError} isMock={true} clientSecret={clientSecret} />
      ) : (
        <Elements stripe={stripePromise} options={{ clientSecret, appearance: { theme: 'night' } }}>
          <CheckoutForm amount={amount} onSuccess={onSuccess} onError={onError} isMock={false} />
        </Elements>
      )}

      <div className="flex items-center justify-center gap-1.5 text-[10px] text-muted-foreground/60">
        <ShieldCheck className="h-3 w-3" />
        <span>Card data never touches our servers</span>
      </div>
    </div>
  )
}
