import { create } from 'zustand'
import { tokens, logout } from '@/lib/api'

export type SeatPosition = 'Aisle' | 'Center' | 'No preference'
export type BudgetTier = 'Saver' | 'Standard' | 'Premium'

type BookingState = {
  // auth (JWT lives in localStorage via the api layer; this mirrors it for UI)
  isAuthed: boolean
  setAuthed: (v: boolean) => void
  signOut: () => void

  // whether the user has completed onboarding (i.e. has server-side preferences)
  onboarded: boolean
  setOnboarded: (v: boolean) => void

  // seat selection for the active show — tracked by numeric seat id
  activeShowId: number | null
  selectedSeatIds: number[]
  setActiveShow: (showId: number) => void
  toggleSeat: (seatId: number) => void
  clearSeats: () => void
}

export const useBookingStore = create<BookingState>((set, get) => ({
  isAuthed: tokens.isAuthed,
  setAuthed: (v) => set({ isAuthed: v }),
  signOut: () => {
    logout()
    set({ isAuthed: false, onboarded: false, activeShowId: null, selectedSeatIds: [] })
  },

  onboarded: false,
  setOnboarded: (v) => set({ onboarded: v }),

  activeShowId: null,
  selectedSeatIds: [],
  setActiveShow: (showId) => {
    if (get().activeShowId !== showId) {
      set({ activeShowId: showId, selectedSeatIds: [] })
    }
  },
  toggleSeat: (seatId) =>
    set((s) => ({
      selectedSeatIds: s.selectedSeatIds.includes(seatId)
        ? s.selectedSeatIds.filter((x) => x !== seatId)
        : [...s.selectedSeatIds, seatId],
    })),
  clearSeats: () => set({ selectedSeatIds: [] }),
}))
