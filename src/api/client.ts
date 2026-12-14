// Keven's authenticated API client. Every request that needs a signed-in user
// goes through apiRequest(), which:
//   1. adds "Authorization: Bearer <token>" when we have a token,
//   2. turns any failure into an ApiError with the server's message,
//   3. on a 401 for a request that carried a token (expired, forged, account
//      deleted), forgets the token and tells AuthContext to sign out.
import { ApiError, fetchGame, type ApiGame, type ApiGameInput, type ApiGameSignup } from './public'

// Kevin's ApiError plus the per-field messages the server sends on a 400/409,
// e.g. { email: 'An account already uses this address' }.
export class RequestError extends ApiError {
  details?: Record<string, string>
}

const base = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, '') || ''

// ---- Token storage -------------------------------------------------------
// The token is kept in localStorage so a page reload keeps you signed in.
// (Phase 1 had no server and no tokens; this is the Phase 2 session.)
const TOKEN_KEY = 'malaab.token'

export function getToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY)
  } catch {
    return null
  }
}

export function setToken(token: string) {
  try {
    localStorage.setItem(TOKEN_KEY, token)
  } catch {
    // Private mode or storage blocked: the session just will not survive a reload.
  }
}

export function clearToken() {
  try {
    localStorage.removeItem(TOKEN_KEY)
  } catch {
    // nothing to clear
  }
}

// AuthContext registers what should happen when the server says 401.
let onUnauthorized: (() => void) | null = null
export function setUnauthorizedHandler(handler: (() => void) | null) {
  onUnauthorized = handler
}

// ---- The one function every authenticated call uses ----------------------
type Method = 'GET' | 'POST' | 'PATCH' | 'DELETE'

export async function apiRequest<T>(
  path: string,
  method: Method = 'GET',
  body?: unknown,
): Promise<T> {
  const token = getToken()
  const headers: Record<string, string> = { Accept: 'application/json' }
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  if (token) headers.Authorization = `Bearer ${token}`

  let response: Response
  try {
    response = await fetch(`${base}/api${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  } catch {
    // fetch only throws when the request never got an answer (offline, server
    // asleep, CORS refused). Status 0 means "no response at all".
    throw new RequestError(0, 'Could not reach the server. Check your connection and try again.')
  }

  // 204 No Content has no body to read.
  const data = response.status === 204 ? null : await response.json().catch(() => null)

  if (!response.ok) {
    if (response.status === 401 && token) {
      clearToken()
      onUnauthorized?.()
    }
    const error = new RequestError(
      response.status,
      data?.message || `Request failed (${response.status})`,
    )
    error.details = data?.details
    throw error
  }
  return data as T
}

// ---- What the server sends back ------------------------------------------
export type ApiUser = {
  _id: string
  name: string
  email: string
  phone: string
  preferredSports: string[]
}

type AuthResponse = { token: string; user: ApiUser }

export type MySignup = {
  _id: string
  status: 'confirmed' | 'waitlisted'
  signedUpAt: string
  queuePosition: number | null
  game: {
    _id: string
    sport: string
    level: string
    startsAt: string
    durationMinutes: number
    status: 'open' | 'cancelled' | 'played'
    venue: { _id: string; name: string; area: string } | null
    organiser: { _id: string; name: string } | null
  }
}

// Francois's DELETE /api/signups/:id says who, if anyone, moved in from the queue.
export type CancelSignupResponse = {
  promoted?: { playerId?: string; playerName?: string; player?: { name?: string } } | null
}

// ---- Endpoints -------------------------------------------------------------
export const register = (input: {
  name: string
  email: string
  password: string
  preferredSports: string[]
}) => apiRequest<AuthResponse>('/auth/register', 'POST', input)

export const login = (email: string, password: string) =>
  apiRequest<AuthResponse>('/auth/login', 'POST', { email, password })

export const fetchMe = () => apiRequest<ApiUser>('/me')

export const fetchMySignups = () => apiRequest<MySignup[]>('/me/signups')

export const createGame = (input: ApiGameInput) => apiRequest<ApiGame>('/games', 'POST', input)

export const updateGame = (gameId: string, input: Partial<ApiGameInput>) =>
  apiRequest<ApiGame>(`/games/${encodeURIComponent(gameId)}`, 'PATCH', input)

export const cancelGame = (gameId: string) =>
  apiRequest<null>(`/games/${encodeURIComponent(gameId)}`, 'DELETE')

export async function fetchGameSignups(gameId: string): Promise<ApiGameSignup[]> {
  const game = await fetchGame(gameId)
  return [
    ...(game.confirmedRoster ?? []),
    ...(game.waitlist ?? []).map((signup, index) => ({
      ...signup,
      queuePosition: signup.position ?? index + 1,
    })),
  ]
}

export const cancelSignup = (signupId: string) =>
  apiRequest<CancelSignupResponse | null>(`/signups/${encodeURIComponent(signupId)}`, 'DELETE')

export const joinGame = (gameId: string) =>
  apiRequest<ApiGameSignup>(`/games/${encodeURIComponent(gameId)}/signups`, 'POST', {})
