// src/lib/format.ts — small display helpers.

// Backend DATETIME arrives as "YYYY-MM-DD HH:MM:SS" (naive local time).
export function fmtDateTime(s: string) {
  const d = new Date(s.replace(' ', 'T'))
  if (Number.isNaN(d.getTime())) return { date: s, time: '' }
  return {
    date: d.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' }),
    time: d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }),
  }
}

export const money = (n: number) => `₹${Number(n).toFixed(0)}`

export const seatLabel = (s: { row: string; number: number }) => `${s.row}${s.number}`
