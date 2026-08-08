import { CommandBar } from '@/components/CommandBar'
import { AssistantSeatButton } from '@/components/AssistantSeatButton'
import { PaymentForm } from '@/components/PaymentForm'
import { TheatreMap } from '@/components/TheatreMap'

export function CommandBarSlot({ compact }: { compact?: boolean }) {
  return <CommandBar compact={compact} />
}

export function TheatreMapSlot() {
  return <TheatreMap />
}

export function AssistantSeatSlot() {
  return <AssistantSeatButton />
}

export function PaymentSlot({
  clientSecret,
  amount,
  onSuccess,
  onError,
}: {
  clientSecret?: string
  amount?: number
  onSuccess?: (ref: string) => void
  onError?: (err: Error) => void
}) {
  if (!clientSecret || !amount || !onSuccess) {
    // No payment context yet — show nothing
    return null
  }
  return (
    <PaymentForm
      clientSecret={clientSecret}
      amount={amount}
      onSuccess={onSuccess}
      onError={onError}
    />
  )
}
