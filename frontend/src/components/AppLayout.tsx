import { Outlet, Navigate } from 'react-router-dom'
import { Navbar } from '@/components/Navbar'
import { useBookingStore } from '@/store/useBookingStore'

export function AppLayout() {
  const isAuthed = useBookingStore((s) => s.isAuthed)

  if (!isAuthed) {
    return <Navigate to="/login" replace />
  }

  return (
    <div className="relative min-h-full">
      {/* ambient background glow */}
      <div
        aria-hidden
        className="pointer-events-none fixed inset-0 -z-10 overflow-hidden"
      >
        <div className="absolute -top-40 left-1/4 h-96 w-96 rounded-full bg-primary/20 blur-[120px]" />
        <div className="absolute bottom-0 right-10 h-80 w-80 rounded-full bg-accent/15 blur-[120px]" />
      </div>
      <Navbar />
      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8">
        <Outlet />
      </main>
    </div>
  )
}
