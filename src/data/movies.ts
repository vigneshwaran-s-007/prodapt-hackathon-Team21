export type Movie = {
  id: string
  title: string
  poster: string
  backdrop: string
  rating: number
  year: number
  runtime: string
  genres: string[]
  synopsis: string
  aiReason?: string
}

export type Showtime = {
  id: string
  movieId: string
  time: string
  date: string
  format: '2D' | '3D' | 'IMAX' | 'Dolby'
  hall: string
  priceTier: 'Standard' | 'Premium' | 'Recliner'
  basePrice: number
}

export type Booking = {
  id: string
  movieTitle: string
  poster: string
  date: string
  time: string
  hall: string
  seats: string[]
  total: number
  qr: string
  status: 'Upcoming' | 'Watched'
}

export const MOVIES: Movie[] = [
  {
    id: 'neon-drift',
    title: 'Neon Drift',
    poster: '/posters/neon-drift.png',
    backdrop: '/posters/neon-drift.png',
    rating: 8.7,
    year: 2025,
    runtime: '2h 14m',
    genres: ['Sci-Fi', 'Action'],
    synopsis:
      'In a rain-soaked megacity, a rogue courier discovers a memory chip that could topple the corporate dynasties ruling the skyline. A high-octane chase through neon streets ensues.',
    aiReason: 'Because you love high-energy Sci-Fi',
  },
  {
    id: 'silent-orbit',
    title: 'Silent Orbit',
    poster: '/posters/silent-orbit.png',
    backdrop: '/posters/silent-orbit.png',
    rating: 9.1,
    year: 2025,
    runtime: '2h 32m',
    genres: ['Sci-Fi', 'Drama'],
    synopsis:
      'Stranded aboard a decaying space station, two astronauts confront isolation and a signal that may not be human. A meditative descent into the unknown.',
    aiReason: 'Matches your taste for cerebral Drama',
  },
  {
    id: 'crimson-vow',
    title: 'Crimson Vow',
    poster: '/posters/crimson-vow.png',
    backdrop: '/posters/crimson-vow.png',
    rating: 7.9,
    year: 2024,
    runtime: '1h 58m',
    genres: ['Thriller', 'Romance'],
    synopsis:
      'A whirlwind marriage unravels when secrets surface on a remote island estate. Passion and paranoia collide in this stylish neo-noir thriller.',
    aiReason: 'Trending with viewers like you',
  },
  {
    id: 'paper-lanterns',
    title: 'Paper Lanterns',
    poster: '/posters/paper-lanterns.png',
    backdrop: '/posters/paper-lanterns.png',
    rating: 8.4,
    year: 2025,
    runtime: '1h 47m',
    genres: ['Animation', 'Family'],
    synopsis:
      'A young girl and a mischievous spirit journey across a floating festival world to return light to her fading village. A hand-drawn tribute to wonder.',
  },
  {
    id: 'iron-verdict',
    title: 'Iron Verdict',
    poster: '/posters/iron-verdict.png',
    backdrop: '/posters/iron-verdict.png',
    rating: 8.0,
    year: 2024,
    runtime: '2h 21m',
    genres: ['Action', 'Crime'],
    synopsis:
      'A retired judge is pulled back into the underworld when the city that betrayed her needs one last impossible verdict. Grit, grief, and gunfire.',
  },
  {
    id: 'wild-frequencies',
    title: 'Wild Frequencies',
    poster: '/posters/wild-frequencies.png',
    backdrop: '/posters/wild-frequencies.png',
    rating: 7.5,
    year: 2025,
    runtime: '1h 39m',
    genres: ['Comedy', 'Music'],
    synopsis:
      'Three washed-up radio DJs hijack the airwaves to save their beloved station, sparking an unlikely city-wide movement. Loud, warm, and hilarious.',
  },
  {
    id: 'the-glasshouse',
    title: 'The Glasshouse',
    poster: '/posters/the-glasshouse.png',
    backdrop: '/posters/the-glasshouse.png',
    rating: 8.8,
    year: 2025,
    runtime: '2h 05m',
    genres: ['Mystery', 'Thriller'],
    synopsis:
      'An architect designs the perfect transparent home, only for its walls to reveal a murder no one will admit happened. A taut, glassy puzzle-box.',
  },
  {
    id: 'aurora-run',
    title: 'Aurora Run',
    poster: '/posters/aurora-run.png',
    backdrop: '/posters/aurora-run.png',
    rating: 8.2,
    year: 2024,
    runtime: '1h 52m',
    genres: ['Adventure', 'Drama'],
    synopsis:
      'A dog-sledder races across the frozen north to deliver medicine before the last light of winter fades. A breathtaking survival adventure.',
  },
]

export const ALL_GENRES = [
  'Sci-Fi',
  'Action',
  'Drama',
  'Thriller',
  'Romance',
  'Comedy',
  'Animation',
  'Mystery',
  'Adventure',
  'Crime',
  'Horror',
  'Music',
]

const TIMES = ['11:20 AM', '2:45 PM', '5:30 PM', '8:15 PM', '10:50 PM']
const FORMATS: Showtime['format'][] = ['2D', '3D', 'IMAX', 'Dolby']
const TIERS: { tier: Showtime['priceTier']; price: number }[] = [
  { tier: 'Standard', price: 12 },
  { tier: 'Premium', price: 18 },
  { tier: 'Recliner', price: 26 },
]

export function getShowtimes(movieId: string): Showtime[] {
  return TIMES.map((time, i) => {
    const t = TIERS[i % TIERS.length]
    return {
      id: `${movieId}-show-${i}`,
      movieId,
      time,
      date: 'Today',
      format: FORMATS[i % FORMATS.length],
      hall: `Hall ${String.fromCharCode(65 + (i % 4))}`,
      priceTier: t.tier,
      basePrice: t.price,
    }
  })
}

export function getMovie(id: string): Movie | undefined {
  return MOVIES.find((m) => m.id === id)
}

export function getShow(showId: string): Showtime | undefined {
  const movieId = showId.split('-show-')[0]
  return getShowtimes(movieId).find((s) => s.id === showId)
}

export const MOCK_BOOKINGS: Booking[] = [
  {
    id: 'bk-1042',
    movieTitle: 'The Glasshouse',
    poster: '/posters/the-glasshouse.png',
    date: 'Jul 28, 2026',
    time: '8:15 PM',
    hall: 'Hall A · IMAX',
    seats: ['F5', 'F6'],
    total: 52,
    qr: 'CINEAI-1042',
    status: 'Upcoming',
  },
  {
    id: 'bk-0987',
    movieTitle: 'Silent Orbit',
    poster: '/posters/silent-orbit.png',
    date: 'Jun 14, 2026',
    time: '5:30 PM',
    hall: 'Hall C · Dolby',
    seats: ['D4', 'D5', 'D6'],
    total: 78,
    qr: 'CINEAI-0987',
    status: 'Watched',
  },
  {
    id: 'bk-0855',
    movieTitle: 'Neon Drift',
    poster: '/posters/neon-drift.png',
    date: 'May 02, 2026',
    time: '10:50 PM',
    hall: 'Hall B · 3D',
    seats: ['H8'],
    total: 26,
    qr: 'CINEAI-0855',
    status: 'Watched',
  },
]

/** Deterministically decide which seats are already booked for a given show. */
export function getBookedSeats(showId: string): Set<string> {
  const seed = showId.split('').reduce((a, c) => a + c.charCodeAt(0), 0)
  const rows = 8
  const cols = 10
  const booked = new Set<string>()
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if ((r * 7 + c * 13 + seed) % 6 === 0) {
        booked.add(`${String.fromCharCode(65 + r)}${c + 1}`)
      }
    }
  }
  return booked
}
