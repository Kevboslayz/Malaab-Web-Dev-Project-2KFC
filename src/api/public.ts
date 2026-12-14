// Kevin's public read client. It only calls read endpoints owned by this
// slice; authenticated calls belong to Keven's client in src/api/client.ts.
export type ApiVenue = {
  _id: string
  name: string
  area: string
  sport: string
  maxPlayers: number
  surface?: string
  floodlights?: boolean
  pricePerHour?: number
}

export type ApiGameSignup = {
  _id: string
  status: 'confirmed' | 'waitlisted'
  signedUpAt: string
  position?: number | null
  queuePosition?: number | null
  playerId?: string | { _id: string; name?: string }
  player?: { _id: string; name: string }
  playerName?: string
}

export type ApiGame = {
  _id: string
  venueId: string | Pick<ApiVenue, '_id' | 'name' | 'area' | 'sport'>
  organiserId: string | { _id: string; name?: string }
  venue: ApiVenue | null
  organiser?: { _id: string; name: string } | null
  sport: string
  level: string
  startsAt: string
  durationMinutes: number
  playersNeeded: number
  costPerPlayer: number
  notes: string
  status: string
  confirmed: number
  waiting: number
  spotsLeft: number
  confirmedRoster?: ApiGameSignup[]
  waitlist?: ApiGameSignup[]
}

export type ApiGameInput = {
  venueId: string
  level: 'Casual' | 'Competitive'
  startsAt: string
  durationMinutes: number
  playersNeeded: number
  costPerPlayer: number
  notes: string
}

export type GameFilters = {
  q?: string
  sport?: string
  level?: string
  when?: string
  venueId?: string
}

const base = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, '') || ''

// Until the API is configured (Phase 1 deployment), the pages keep using the
// shared mock context. Switching VITE_API_URL on in Vercel flips them to real
// data with no code change.
export const hasApi = Boolean(base)

export class ApiError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

async function getJson<T>(path: string): Promise<T> {
  const response = await fetch(`${base}/api${path}`, {
    headers: { Accept: 'application/json' },
  })
  const body = await response.json().catch(() => ({}))
  if (!response.ok) {
    throw new ApiError(response.status, body?.message || `Request failed (${response.status})`)
  }
  return body as T
}

// The filter bar shows labels; the API expects lowercase keys. Both forms
// are accepted so Home can pass 'next7' directly.
const WHEN_PARAM: Record<string, string> = {
  'Next 7 days': 'next7',
  Next7: 'next7',
  next7: 'next7',
  Tonight: 'tonight',
  tonight: 'tonight',
  Weekend: 'weekend',
  weekend: 'weekend',
}

export function fetchGames(filters: GameFilters = {}) {
  const params = new URLSearchParams()
  Object.entries(filters).forEach(([key, value]) => {
    if (!value) return
    if (key === 'when') {
      const mapped = WHEN_PARAM[value]
      if (mapped) params.set('when', mapped)
      return
    }
    if (value !== 'Any') params.set(key, value)
  })
  const query = params.toString()
  return getJson<ApiGame[]>(`/games${query ? `?${query}` : ''}`)
}

export function fetchGame(id: string) {
  return getJson<ApiGame>(`/games/${encodeURIComponent(id)}`)
}

export function fetchVenues() {
  return getJson<ApiVenue[]>(`/venues`)
}

export function fetchVenue(id: string) {
  return getJson<ApiVenue>(`/venues/${encodeURIComponent(id)}`)
}
