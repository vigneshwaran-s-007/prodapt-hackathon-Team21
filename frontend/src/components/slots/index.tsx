import { IntegrationSlot } from './IntegrationSlot'
import { Sparkles, MapPin, Bot, CreditCard } from 'lucide-react'

export function CommandBarSlot({ compact }: { compact?: boolean }) {
  return (
    <IntegrationSlot
      name="CommandBarSlot"
      owner="AI Team"
      description="Global AI command bar / chat launcher."
      icon={<Sparkles className="h-4 w-4" />}
      compact={compact}
      className={compact ? 'w-full max-w-md' : undefined}
    />
  )
}

export function TheatreMapSlot() {
  return (
    <IntegrationSlot
      name="TheatreMapSlot"
      owner="Maps Team"
      description="Interactive theatre location & directions map."
      icon={<MapPin className="h-4 w-4" />}
      className="min-h-40 items-start"
    />
  )
}

export function AssistantSeatSlot() {
  return (
    <IntegrationSlot
      name="AssistantSeatSlot"
      owner="AI Team"
      description="AI seat assistant — suggests best seats for your group."
      icon={<Bot className="h-4 w-4" />}
    />
  )
}

export function PaymentSlot() {
  return (
    <IntegrationSlot
      name="PaymentSlot"
      owner="Payments Team"
      description="Secure payment & wallet checkout module."
      icon={<CreditCard className="h-4 w-4" />}
    />
  )
}
