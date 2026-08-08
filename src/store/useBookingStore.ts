import { create } from 'zustand'

export type SeatPosition = 'Aisle' | 'Center' | 'No preference'
export type BudgetTier = 'Saver' | 'Standard' | 'Premium'

type Prefs = {
  genres: string[]
  seatPosition: SeatPosition | null
  budget: BudgetTier | null
  onboarded: boolean
}

type BookingState = {
  // auth stub
  isAuthed: boolean
  signIn: () => void
  signOut: () => void

  // onboarding preferences (stubbed)
  prefs: Prefs
  setPrefs: (p: Partial<Prefs>) => void
  completeOnboarding: (p: Partial<Prefs>) => void

  // seat selection for the active show
  activeShowId: string | null
  selectedSeats: string[]
  setActiveShow: (showId: string) => void
  toggleSeat: (seat: string) => void
  clearSeats: () => void
}

export const useBookingStore = create<BookingState>((set, get) => ({
  isAuthed: false,
  signIn: () => set({ isAuthed: true }),
  signOut: () => set({ isAuthed: false }),

  prefs: {
    genres: [],
    seatPosition: null,
    budget: null,
    onboarded: false,
  },
  setPrefs: (p) => set((s) => ({ prefs: { ...s.prefs, ...p } })),
  completeOnboarding: (p) =>
    set((s) => ({ prefs: { ...s.prefs, ...p, onboarded: true } })),

  activeShowId: null,
  selectedSeats: [],
  setActiveShow: (showId) => {
    if (get().activeShowId !== showId) {
      set({ activeShowId: showId, selectedSeats: [] })
    }
  },
  toggleSeat: (seat) =>
    set((s) => ({
      selectedSeats: s.selectedSeats.includes(seat)
        ? s.selectedSeats.filter((x) => x !== seat)
        : [...s.selectedSeats, seat],
    })),
  clearSeats: () => set({ selectedSeats: [] }),
}))
