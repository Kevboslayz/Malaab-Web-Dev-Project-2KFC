import { useCallback, useEffect, useState } from 'react'
import { fetchMySignups } from '../api/client'
import type { MySignup } from '../api/client'

// Loads GET /api/me/signups for the signed-in user. Loading is real latency,
// error is a real failed request, an empty array is a real empty result.
// Call reload() after anything that changes the list (drop out, leave queue).
export function useMySignups(enabled: boolean) {
  const [signups, setSignups] = useState<MySignup[]>([])
  const [loading, setLoading] = useState(enabled)
  const [error, setError] = useState<string | null>(null)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    if (!enabled) return
    let active = true // ignore the answer if the page was left meanwhile
    setLoading(true)
    setError(null)
    fetchMySignups()
      .then((data) => {
        if (active) setSignups(data)
      })
      .catch((err: Error) => {
        if (active) setError(err.message)
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [enabled, attempt])

  const reload = useCallback(() => setAttempt((n) => n + 1), [])

  return { signups, loading, error, reload }
}
