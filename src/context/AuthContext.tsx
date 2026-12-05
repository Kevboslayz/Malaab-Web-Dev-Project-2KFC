import { createContext, useContext, useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { seedUsers } from '../data/mockData'
import type { User } from '../data/mockData'
import { hasApi } from '../api/public'
import * as api from '../api/client'
import { RequestError } from '../api/client'
import type { ApiUser } from '../api/client'

// Who is signed in. Every surface asks this context "who are you?" so the
// three viewer variants (owner, another user, signed out) come from one place.
//
// Phase 2: with VITE_API_URL set, signing in and up go to the real API, the
// token is stored by src/api/client.ts, and a saved session is restored on
// load. Without VITE_API_URL the Phase 1 mock path still works, so the site
// never breaks mid-migration (the same switch Kevin uses on Home and Browse).

// The signed-in user as the app sees it. Never contains a password.
export type AuthUser = Omit<User, 'password'>

type SignUpInput = { name: string; email: string; sports: string[]; password: string }

type AuthValue = {
  users: User[]
  currentUser: AuthUser | null
  // false while a saved session is being checked with the server on load
  ready: boolean
  // true after the server rejected our token (expired, or account deleted)
  sessionExpired: boolean
  // Both throw a RequestError on failure: 401 = wrong details, 409 = email
  // already used, 400 = invalid fields, 0 = server unreachable.
  signIn: (email: string, password: string) => Promise<void>
  signUp: (input: SignUpInput) => Promise<void>
  signOut: () => void
  emailTaken: (email: string) => boolean
}

const AuthContext = createContext<AuthValue | null>(null)

const normalise = (email: string) => email.trim().toLowerCase()

// The API calls the id "_id"; the rest of the app calls it "id".
function fromApi(user: ApiUser): AuthUser {
  return {
    id: user._id,
    name: user.name,
    email: user.email,
    phone: user.phone,
    preferredSports: user.preferredSports,
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [users, setUsers] = useState<User[]>(seedUsers)
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null)
  // With a saved token we are not "ready" until the server confirms it.
  const [ready, setReady] = useState(!hasApi || !api.getToken())
  const [sessionExpired, setSessionExpired] = useState(false)

  useEffect(() => {
    if (!hasApi) return

    // Any 401 on a request that carried our token lands here.
    api.setUnauthorizedHandler(() => {
      setCurrentUser(null)
      setSessionExpired(true)
    })

    // Restore the session after a reload: ask the server who the token belongs to.
    if (api.getToken()) {
      api
        .fetchMe()
        .then((user) => setCurrentUser(fromApi(user)))
        .catch(() => {
          // 401 is handled above. If the server is unreachable we simply stay
          // signed out for now; the token is kept for the next reload.
        })
        .finally(() => setReady(true))
    }

    return () => api.setUnauthorizedHandler(null)
  }, [])

  function emailTaken(email: string) {
    // Phase 2: the server is the only judge (it answers 409 on sign-up).
    if (hasApi) return false
    return users.some((u) => u.email === normalise(email))
  }

  async function signIn(email: string, password: string) {
    if (hasApi) {
      const { token, user } = await api.login(email, password)
      api.setToken(token)
      setCurrentUser(fromApi(user))
      setSessionExpired(false)
      return
    }
    // Phase 1 mock path. Same message whichever half was wrong.
    const user = users.find((u) => u.email === normalise(email))
    if (!user || user.password !== password) {
      throw new RequestError(401, 'That email and password do not match')
    }
    setCurrentUser(user)
  }

  async function signUp({ name, email, sports, password }: SignUpInput) {
    if (hasApi) {
      const { token, user } = await api.register({ name, email, password, preferredSports: sports })
      api.setToken(token)
      setCurrentUser(fromApi(user))
      setSessionExpired(false)
      return
    }
    const user: User = {
      id: `u${Date.now()}`,
      name: name.trim(),
      email: normalise(email),
      phone: '',
      preferredSports: sports,
      password,
    }
    setUsers((prev) => [...prev, user])
    setCurrentUser(user)
  }

  function signOut() {
    api.clearToken()
    setCurrentUser(null)
    setSessionExpired(false)
  }

  return (
    <AuthContext.Provider
      value={{ users, currentUser, ready, sessionExpired, signIn, signUp, signOut, emailTaken }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const value = useContext(AuthContext)
  if (!value) throw new Error('useAuth must be used inside <AuthProvider>')
  return value
}

export function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()
}
