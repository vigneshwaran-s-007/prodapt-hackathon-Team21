import { NavLink, Link, useNavigate } from 'react-router-dom'
import { Clapperboard, LayoutGrid, Ticket, LogOut } from 'lucide-react'
import { cn } from '@/lib/utils'
import { CommandBarSlot } from '@/components/slots'
import { useBookingStore } from '@/store/useBookingStore'

const links = [
  { to: '/showcase', label: 'Showcase', icon: LayoutGrid },
  { to: '/history', label: 'My Tickets', icon: Ticket },
]

export function Navbar() {
  const navigate = useNavigate()
  const signOut = useBookingStore((s) => s.signOut)

  return (
    <header className="sticky top-0 z-40 border-b border-border glass">
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-4 px-4 sm:px-6">
        <Link to="/showcase" className="flex items-center gap-2 shrink-0">
          <span className="grid h-9 w-9 place-items-center rounded-lg bg-primary text-primary-foreground glow-violet">
            <Clapperboard className="h-5 w-5" />
          </span>
          <span className="hidden text-lg font-extrabold tracking-tight sm:block">
            Cine<span className="text-gradient">AI</span>
          </span>
        </Link>

        {/* Global AI command bar integration slot */}
        <div className="flex flex-1 justify-center px-2">
          <CommandBarSlot compact />
        </div>

        <nav className="flex items-center gap-1 shrink-0">
          {links.map((l) => (
            <NavLink
              key={l.to}
              to={l.to}
              className={({ isActive }) =>
                cn(
                  'flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                  isActive
                    ? 'bg-muted text-foreground'
                    : 'text-muted-foreground hover:text-foreground hover:bg-muted/60',
                )
              }
            >
              <l.icon className="h-4 w-4" />
              <span className="hidden md:block">{l.label}</span>
            </NavLink>
          ))}
          <button
            onClick={() => {
              signOut()
              navigate('/login')
            }}
            className="ml-1 grid h-10 w-10 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-muted/60 hover:text-foreground"
            aria-label="Sign out"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </nav>
      </div>
    </header>
  )
}
