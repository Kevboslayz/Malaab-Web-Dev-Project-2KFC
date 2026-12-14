import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { Link, NavLink, useSearchParams } from 'react-router-dom'
import Layout from '../components/Layout'
import ConfirmDialog from '../components/ConfirmDialog'
import {
  badgeCancelled,
  badgeMuted,
  badgeQueue,
  badgeYouAreIn,
  ghostButton,
  pageTitle,
  primaryButton,
  secondaryButton,
  sizeSmall,
} from '../components/ui'
import { useAuth } from '../context/AuthContext'
import { useGames } from '../context/GamesContext'
import { queuePosition } from '../data/roster'
import { formatWhen, hasFinished, ordinal } from '../utils/format'
import { hasApi, fetchGames } from '../api/public'
import { cancelSignup as cancelSignupRequest } from '../api/client'
import type { MySignup } from '../api/client'
import { useMySignups } from '../hooks/useMySignups'

// Surface 07 — Playing: where you stand in everyone else's games.
// Organising asks "how full is my game?"; this page asks "where am I in it?",
// so each row shows YOUR status, not the game's count.
//
// Phase 2: with VITE_API_URL set, the rows come from GET /api/me/signups and
// dropping out calls DELETE /api/signups/:id. The server does the promotion;
// this page only reports it and reloads. Without VITE_API_URL the Phase 1
// mock path below still works.

type Kind = 'in' | 'queue' | 'played' | 'cancelled'

// One row of the page, whichever source it came from.
type Row = {
  signupId: string
  gameId: string
  venueName: string
  startsAt: Date
  organiserName: string
  kind: Kind
  position: number | null
}

type Notice = { tone: 'success' | 'failure'; text: string }

// Decides what a signup means for me. null = do not show it on this tab.
function classify(input: {
  gameStatus: string
  startsAt: Date
  durationMinutes: number
  signupStatus: string
  organisedByMe: boolean
}): Kind | null {
  if (input.gameStatus === 'cancelled') return 'cancelled'
  if (
    hasFinished({
      status: input.gameStatus,
      startsAt: input.startsAt,
      durationMinutes: input.durationMinutes,
    })
  ) {
    // Only people who actually had a place played the game.
    return input.signupStatus === 'confirmed' ? 'played' : null
  }
  // Upcoming games you organise belong on the Organising tab.
  if (input.organisedByMe) return null
  return input.signupStatus === 'confirmed' ? 'in' : 'queue'
}

// Upcoming first (soonest at the top), then cancelled, then history.
const ORDER: Record<Kind, number> = { in: 0, queue: 0, cancelled: 1, played: 2 }
function compareRows(a: Row, b: Row) {
  if (ORDER[a.kind] !== ORDER[b.kind]) return ORDER[a.kind] - ORDER[b.kind]
  const diff = a.startsAt.getTime() - b.startsAt.getTime()
  return a.kind === 'played' ? -diff : diff
}

// API rows: GET /api/me/signups already includes the game, venue, organiser
// and my queue position (computed on the server, never stored).
function rowsFromApi(signups: MySignup[], me: string): Row[] {
  return signups.flatMap((s): Row[] => {
    const startsAt = new Date(s.game.startsAt)
    const organisedByMe = s.game.organiser?._id === me
    const kind = classify({
      gameStatus: s.game.status,
      startsAt,
      durationMinutes: s.game.durationMinutes,
      signupStatus: s.status,
      organisedByMe,
    })
    if (!kind) return []
    return [
      {
        signupId: s._id,
        gameId: s.game._id,
        venueName: s.game.venue?.name ?? 'Unknown venue',
        startsAt,
        organiserName: organisedByMe ? 'you' : (s.game.organiser?.name ?? 'someone'),
        kind,
        position: kind === 'queue' ? s.queuePosition : null,
      },
    ]
  })
}

export default function Playing() {
  const { currentUser, users, ready, sessionExpired } = useAuth()
  const { games, venues, signups, cancelSignup } = useGames()
  const [params, setParams] = useSearchParams()

  // ---- Phase 2 data (real requests) ----
  const api = useMySignups(hasApi && Boolean(currentUser))
  const [organisingCount, setOrganisingCount] = useState<number | null>(null)
  const [workingId, setWorkingId] = useState<string | null>(null)

  useEffect(() => {
    if (!hasApi || !currentUser) return
    // Best effort: the tab count is a nicety, so a failure just hides it.
    fetchGames()
      .then((list) => {
        const mine = list.filter((g) => {
          const organiser = (g as { organiserId?: unknown }).organiserId
          const id =
            typeof organiser === 'object' && organiser
              ? (organiser as { _id: string })._id
              : organiser
          return id === currentUser.id && !hasFinished({ ...g, startsAt: new Date(g.startsAt) })
        })
        setOrganisingCount(mine.length)
      })
      .catch(() => setOrganisingCount(null))
  }, [currentUser])

  // ---- Phase 1 mock data (only without VITE_API_URL) ----
  // ?state=loading|empty|error forces a state so all four are reachable.
  const forced = hasApi ? null : params.get('state')
  const [mockLoading, setMockLoading] = useState(!hasApi)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    if (hasApi) return
    setMockLoading(true)
    const timer = setTimeout(() => setMockLoading(false), 600)
    return () => clearTimeout(timer)
  }, [attempt])

  const [pending, setPending] = useState<Row | null>(null)
  const [notice, setNotice] = useState<Notice | null>(null)

  useEffect(() => {
    if (!notice) return
    const timer = setTimeout(() => setNotice(null), 6000)
    return () => clearTimeout(timer)
  }, [notice])

  const nameOf = (userId: string) => users.find((u) => u.id === userId)?.name ?? 'someone'

  // Still checking a saved session with the server: show the skeleton, not
  // the signed-out screen, so a signed-in user never sees "Sign in" flash.
  if (!ready) {
    return (
      <Layout footerCode="CSC443-F26 · T07 · S07 · rev A">
        <h1 className={pageTitle}>My games</h1>
        <LoadingRows />
      </Layout>
    )
  }

  if (!currentUser) {
    return (
      <Layout footerCode="CSC443-F26 · T07 · S07 · rev A">
        <h1 className={pageTitle}>My games</h1>
        <div className="mt-7 rounded-card border border-dashed border-line bg-surface px-6 py-16 text-center">
          <h2 className="font-display text-3xl uppercase leading-[0.95] tracking-[0.01em] text-ink">
            {sessionExpired ? 'Your sign-in has expired' : 'Sign in to see your games'}
          </h2>
          <p className="mx-auto mt-4 max-w-sm text-sm text-muted">
            The games you play in and the queues you are waiting in show up here.
          </p>
          <div className="mt-8">
            <Link to="/signin?next=/my-games/playing" className={`${primaryButton} ${sizeSmall}`}>
              Sign in
            </Link>
          </div>
        </div>
      </Layout>
    )
  }

  const me = currentUser.id

  let rows: Row[]
  let state: 'loading' | 'error' | 'empty' | 'populated'
  let errorMessage = 'The server did not answer. This usually passes in a moment.'
  let tabCount: number | null

  if (hasApi) {
    rows = rowsFromApi(api.signups, me).sort(compareRows)
    state = api.loading
      ? 'loading'
      : api.error
        ? 'error'
        : rows.length === 0
          ? 'empty'
          : 'populated'
    if (api.error) errorMessage = api.error
    tabCount = organisingCount
  } else {
    rows = signups
      .filter((s) => s.playerId === me && s.status !== 'cancelled')
      .flatMap((signup): Row[] => {
        const game = games.find((g) => g.id === signup.gameId)
        const venue = game && venues.find((v) => v.id === game.venueId)
        if (!game || !venue) return []
        const kind = classify({
          gameStatus: game.status,
          startsAt: game.startsAt,
          durationMinutes: game.durationMinutes,
          signupStatus: signup.status,
          organisedByMe: game.organiserId === me,
        })
        if (!kind) return []
        return [
          {
            signupId: signup.id,
            gameId: game.id,
            venueName: venue.name,
            startsAt: game.startsAt,
            organiserName: game.organiserId === me ? 'you' : nameOf(game.organiserId),
            kind,
            position: kind === 'queue' ? queuePosition(game.id, me, signups) : null,
          },
        ]
      })
      .sort(compareRows)
    state =
      forced === 'loading' || forced === 'error' || forced === 'empty'
        ? forced
        : mockLoading
          ? 'loading'
          : rows.length === 0
            ? 'empty'
            : 'populated'
    tabCount = games.filter(
      (g) => g.organiserId === me && g.status !== 'cancelled' && !hasFinished(g),
    ).length
  }

  function retry() {
    if (hasApi) {
      api.reload()
      return
    }
    if (forced) setParams({}, { replace: true })
    setAttempt((n) => n + 1)
  }

  async function confirmPending() {
    if (!pending) return
    const row = pending
    setPending(null)

    if (!hasApi) {
      const promoted = cancelSignup(row.signupId)
      setNotice({
        tone: 'success',
        text: doneMessage(row, promoted ? nameOf(promoted.playerId) : null),
      })
      return
    }

    // Phase 2: in progress → succeeded or failed, and why.
    setWorkingId(row.signupId)
    try {
      const result = await cancelSignupRequest(row.signupId)
      const promoted = result?.promoted
      const promotedName = promoted
        ? (promoted.playerName ?? promoted.player?.name ?? 'The next player')
        : null
      setNotice({ tone: 'success', text: doneMessage(row, promotedName) })
      api.reload()
    } catch (err) {
      // Show the server's own reason (401 also signs you out via AuthContext).
      const reason = err instanceof Error ? err.message : 'Something went wrong.'
      setNotice({
        tone: 'failure',
        text: `Could not ${row.kind === 'in' ? 'drop you out' : 'take you out of the queue'}. ${reason}`,
      })
      // The list may be out of date (someone else changed it), so refresh it.
      api.reload()
    } finally {
      setWorkingId(null)
    }
  }

  const tabActive =
    'border-b-2 border-accent-300 pb-3 font-display text-lg uppercase tracking-wide text-ink'
  const tabInactive =
    'border-b-2 border-transparent pb-3 font-display text-lg uppercase tracking-wide text-muted hover:text-ink'
  const tabCountClass = 'font-display tabular-nums tracking-wide ml-2 text-base text-muted'

  return (
    <Layout footerCode="CSC443-F26 · T07 · S07 · rev A">
      <h1 className={pageTitle}>My games</h1>

      <div className="mt-7 border-b border-line">
        <nav className="flex gap-8" aria-label="My games">
          <NavLink
            to="/my-games/organising"
            className={({ isActive }) => (isActive ? tabActive : tabInactive)}
          >
            Organising {tabCount !== null && <span className={tabCountClass}>{tabCount}</span>}
          </NavLink>
          <NavLink
            to="/my-games/playing"
            className={({ isActive }) => (isActive ? tabActive : tabInactive)}
          >
            Playing {state === 'populated' && <span className={tabCountClass}>{rows.length}</span>}
          </NavLink>
        </nav>
      </div>

      <div role="status" aria-live="polite">
        {notice && (
          <div
            className={`mt-6 max-w-sm rounded-card border bg-surface p-4 ${
              notice.tone === 'success' ? 'border-brand-500/50' : 'border-red-500/50'
            }`}
          >
            <div className="flex items-start gap-3">
              <span
                className={`mt-0.5 flex h-6 w-6 flex-none items-center justify-center rounded-full text-[11px] font-bold ${
                  notice.tone === 'success'
                    ? 'bg-brand-400 text-[#06120C]'
                    : 'bg-red-500 text-[#140404]'
                }`}
              >
                {notice.tone === 'success' ? '✓' : '!'}
              </span>
              <p className="text-xs text-muted">{notice.text}</p>
            </div>
          </div>
        )}
      </div>

      {state === 'loading' && <LoadingRows />}

      {state === 'empty' && (
        <div className="mt-6 rounded-card border border-dashed border-line bg-surface px-6 py-16 text-center">
          <h2 className="font-display text-3xl uppercase leading-[0.95] tracking-[0.01em] text-ink">
            You are not in any games
          </h2>
          <p className="mx-auto mt-4 max-w-sm text-sm text-muted">
            Take a spot in a game tonight, or join a queue and see exactly where you stand.
          </p>
          <div className="mt-8">
            <Link to="/games" className={`${primaryButton} ${sizeSmall}`}>
              Find a game
            </Link>
          </div>
        </div>
      )}

      {state === 'error' && (
        <div className="mt-6 rounded-card border border-red-500/40 bg-red-500/10 px-6 py-16 text-center">
          <h2 className="font-display text-3xl uppercase leading-[0.95] tracking-[0.01em] text-red-200">
            Your games would not load
          </h2>
          <p className="mx-auto mt-4 max-w-sm text-sm text-red-200/70">{errorMessage}</p>
          <div className="mt-8">
            <button type="button" onClick={retry} className={`${primaryButton} ${sizeSmall}`}>
              Try again
            </button>
          </div>
        </div>
      )}

      {state === 'populated' && (
        <ul className="mt-6 space-y-4">
          {rows.map((row) => (
            <PlayingRow
              key={row.signupId}
              row={row}
              working={workingId === row.signupId}
              onLeave={() => setPending(row)}
            />
          ))}
        </ul>
      )}

      {pending && (
        <ConfirmDialog
          title={pending.kind === 'in' ? `Drop out of ${pending.venueName}?` : 'Leave the queue?'}
          body={
            pending.kind === 'in'
              ? 'Your spot goes to number one in the queue straight away. If you change your mind you join again at the back.'
              : `You are ${ordinal(pending.position ?? 0)} in line for ${pending.venueName}. If you leave, you lose your place.`
          }
          confirmLabel={pending.kind === 'in' ? 'Drop out' : 'Leave queue'}
          cancelLabel={pending.kind === 'in' ? 'Stay in' : 'Keep my place'}
          onConfirm={confirmPending}
          onCancel={() => setPending(null)}
        />
      )}
    </Layout>
  )
}

function doneMessage(row: Row, promotedName: string | null) {
  if (row.kind === 'in') {
    return promotedName
      ? `You dropped out of ${row.venueName}. ${promotedName} moved in from the queue.`
      : `You dropped out of ${row.venueName}. Your spot is open again.`
  }
  return `You left the queue for ${row.venueName}. Everybody behind you moved up.`
}

function LoadingRows() {
  return (
    <ul className="mt-6 space-y-4" aria-busy="true" aria-label="Loading your games">
      {[0, 1, 2].map((i) => (
        <li
          key={i}
          className="flex flex-wrap items-center gap-x-5 gap-y-3 rounded-card border border-line bg-surface px-5 py-4"
        >
          <span className="min-w-0 flex-1 space-y-2.5">
            <span className="block h-5 w-48 animate-pulse rounded bg-line"></span>
            <span className="block h-3 w-40 animate-pulse rounded bg-line"></span>
          </span>
          <span className="h-6 w-24 animate-pulse rounded-full bg-line"></span>
          <span className="h-8 w-24 animate-pulse rounded-full bg-line"></span>
        </li>
      ))}
    </ul>
  )
}

function PlayingRow({
  row,
  working,
  onLeave,
}: {
  row: Row
  working: boolean
  onLeave: () => void
}) {
  const { kind, position } = row
  const when = formatWhen(row.startsAt)

  const detail =
    kind === 'cancelled'
      ? `${when} · cancelled by ${row.organiserName}`
      : `${when} · organised by ${row.organiserName}`

  let badge: { className: string; label: string }
  let action: ReactNode = null

  switch (kind) {
    case 'in':
      badge = { className: badgeYouAreIn, label: 'You are in' }
      action = (
        <button
          type="button"
          onClick={onLeave}
          disabled={working}
          className={`${secondaryButton} ${sizeSmall} disabled:cursor-wait disabled:opacity-60`}
        >
          {working ? 'Dropping out…' : 'Drop out'}
        </button>
      )
      break
    case 'queue':
      badge = { className: badgeQueue, label: `Queue · ${ordinal(position ?? 0)}` }
      action = (
        <button
          type="button"
          onClick={onLeave}
          disabled={working}
          className={`${ghostButton} ${sizeSmall} disabled:cursor-wait disabled:opacity-60`}
        >
          {working ? 'Leaving…' : 'Leave queue'}
        </button>
      )
      break
    case 'cancelled':
      badge = { className: badgeCancelled, label: 'Game cancelled' }
      action = (
        <Link to="/games" className={`${secondaryButton} ${sizeSmall}`}>
          Find another
        </Link>
      )
      break
    case 'played':
      badge = { className: badgeMuted, label: 'Played' }
      break
  }

  return (
    <li className="flex flex-wrap items-center gap-x-5 gap-y-3 rounded-card border border-line bg-surface px-5 py-4">
      <span className="min-w-0 flex-1">
        <Link
          to={`/games/${row.gameId}`}
          className="block font-display text-xl uppercase leading-none tracking-wide text-ink hover:text-brand-300"
        >
          {row.venueName}
        </Link>
        <span className="mt-2 block text-xs text-muted">{detail}</span>
      </span>
      <span className="flex w-full flex-wrap items-center gap-3 sm:w-auto">
        <span className={badge.className}>{badge.label}</span>
        <span className="flex-1 sm:flex-none"></span>
        {action}
      </span>
    </li>
  )
}
