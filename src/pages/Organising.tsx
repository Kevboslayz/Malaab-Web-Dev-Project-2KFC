import { useEffect, useState } from 'react'
import { Link, NavLink } from 'react-router-dom'
import {
  cancelGame as apiCancelGame,
  cancelSignup as apiCancelSignup,
  fetchGameSignups,
} from '../api/client'
import { fetchGames, hasApi, type ApiGame, type ApiGameSignup } from '../api/public'
import ConfirmDialog from '../components/ConfirmDialog'
import Layout from '../components/Layout'
import {
  badgeMuted,
  badgeQueue,
  dangerButton,
  pageTitle,
  primaryButton,
  secondaryButton,
  sizeSmall,
} from '../components/ui'
import { initials, useAuth } from '../context/AuthContext'
import { useGames } from '../context/GamesContext'
import { confirmedFor, queueFor, spotsLeft } from '../data/roster'
import type { Game, Signup, Venue } from '../data/mockData'

type OrganisedGame = { game: Game; venue: Venue }

function hasFinished(game: { status: string; startsAt: Date | string; durationMinutes: number }) {
  const startsAt =
    game.startsAt instanceof Date ? game.startsAt.getTime() : new Date(game.startsAt).getTime()
  return game.status === 'played' || startsAt + game.durationMinutes * 60_000 < Date.now()
}

function formatWhen(date: Date) {
  const time = date.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const day = new Date(date)
  day.setHours(0, 0, 0, 0)
  const diff = Math.round((day.getTime() - today.getTime()) / 86_400_000)
  if (diff === 0) return `${date.getHours() >= 17 ? 'Tonight' : 'Today'} ${time}`
  if (diff === 1) return `Tomorrow ${time}`
  if (diff > 1 && diff < 7)
    return `${date.toLocaleDateString('en-GB', { weekday: 'long' })} ${time}`
  return (
    date.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }) +
    ` ${time}`
  )
}

export default function Organising() {
  const { currentUser, users, ready } = useAuth()
  const { games, venues, signups, cancelGame, cancelSignup } = useGames()
  const [openRoster, setOpenRoster] = useState<string | null>(null)
  const [pendingSignup, setPendingSignup] = useState<{ game: Game; signup: Signup } | null>(null)
  const [pendingGame, setPendingGame] = useState<OrganisedGame | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  if (!ready) {
    return (
      <Layout footerCode="CSC443-F26 · T07 · S06 · rev A">
        <p role="status" className="text-sm text-muted">
          Checking your sign-in…
        </p>
      </Layout>
    )
  }

  if (!currentUser) {
    return (
      <Layout footerCode="CSC443-F26 · T07 · S06 · rev A">
        <h1 className={pageTitle}>My games</h1>
        <div className="mt-7 rounded-card border border-dashed border-line bg-surface px-6 py-16 text-center">
          <h2 className="font-display text-3xl uppercase leading-[0.95] tracking-[0.01em] text-ink">
            Sign in to see your games
          </h2>
          <p className="mx-auto mt-4 max-w-sm text-sm text-muted">
            The games you organise and the queues you manage show up here.
          </p>
          <div className="mt-8">
            <Link
              to="/signin?next=%2Fmy-games%2Forganising"
              className={`${primaryButton} ${sizeSmall}`}
            >
              Sign in
            </Link>
          </div>
        </div>
      </Layout>
    )
  }

  if (hasApi) return <ApiOrganisingDashboard currentUser={currentUser} />

  const organisedGames = games
    .filter(
      (game) =>
        game.organiserId === currentUser.id && game.status !== 'cancelled' && !hasFinished(game),
    )
    .flatMap((game): OrganisedGame[] => {
      const venue = venues.find((item) => item.id === game.venueId)
      return venue ? [{ game, venue }] : []
    })
    .sort((a, b) => a.game.startsAt.getTime() - b.game.startsAt.getTime())

  function removePlayer() {
    if (!pendingSignup) return
    const removedName =
      users.find((user) => user.id === pendingSignup.signup.playerId)?.name ?? 'The player'
    const promoted = cancelSignup(pendingSignup.signup.id)
    setNotice(
      promoted
        ? `${removedName} was removed. ${users.find((user) => user.id === promoted.playerId)?.name ?? 'The next player'} moved up from the queue.`
        : `${removedName} was removed from the game.`,
    )
    setPendingSignup(null)
  }

  return (
    <Layout footerCode="CSC443-F26 · T07 · S06 · rev A">
      <h1 className={pageTitle}>My games</h1>
      <div className="mt-7 border-b border-line">
        <nav className="flex gap-8" aria-label="My games">
          <NavLink
            to="/my-games/organising"
            className={({ isActive }) =>
              isActive
                ? 'border-b-2 border-accent-300 pb-3 font-display text-lg uppercase tracking-wide text-ink'
                : 'border-b-2 border-transparent pb-3 font-display text-lg uppercase tracking-wide text-muted hover:text-ink'
            }
          >
            Organising{' '}
            <span className="ml-2 font-display tabular-nums text-base text-muted">
              {organisedGames.length}
            </span>
          </NavLink>
          <NavLink
            to="/my-games/playing"
            className={({ isActive }) =>
              isActive
                ? 'border-b-2 border-accent-300 pb-3 font-display text-lg uppercase tracking-wide text-ink'
                : 'border-b-2 border-transparent pb-3 font-display text-lg uppercase tracking-wide text-muted hover:text-ink'
            }
          >
            Playing
          </NavLink>
        </nav>
      </div>

      {notice && (
        <div
          role="status"
          aria-live="polite"
          className="mt-5 max-w-xl rounded-card border border-brand-500/50 bg-surface p-4 text-sm text-muted"
        >
          {notice}
        </div>
      )}

      {organisedGames.length === 0 ? (
        <div className="mt-6 rounded-card border border-dashed border-line bg-surface px-6 py-16 text-center">
          <h2 className="font-display text-3xl uppercase leading-[0.95] tracking-[0.01em] text-ink">
            You have not started a game
          </h2>
          <p className="mx-auto mt-4 max-w-sm text-sm text-muted">
            Book a pitch, put it up here, and let the roster fill itself.
          </p>
          <div className="mt-8">
            <Link to="/create" className={`${primaryButton} ${sizeSmall}`}>
              Start a game
            </Link>
          </div>
        </div>
      ) : (
        <ul className="mt-6 space-y-4">
          {organisedGames.map(({ game, venue }) => {
            const confirmed = confirmedFor(game.id, signups)
            const waiting = queueFor(game.id, signups)
            const remaining = spotsLeft(game, signups)
            const rosterIsOpen = openRoster === game.id
            return (
              <li key={game.id} className="rounded-card border border-line bg-surface px-5 py-4">
                <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
                  <span className="min-w-0 flex-1">
                    <span className="block font-display text-xl uppercase leading-none tracking-wide text-ink">
                      {venue.name}
                    </span>
                    <span className="mt-2 block text-xs text-muted">
                      {formatWhen(game.startsAt)} · {game.sport.toLowerCase()} · $
                      {game.costPerPlayer} a player
                    </span>
                  </span>
                  <span className="flex w-full flex-wrap items-center gap-3 sm:w-auto">
                    <span className="flex items-center gap-3">
                      <span className="font-display tabular-nums text-2xl text-ink">
                        {confirmed.length}
                        <span className="text-muted">/{game.playersNeeded}</span>
                      </span>
                      <span className={remaining > 0 ? badgeQueue : badgeMuted}>
                        {remaining > 0
                          ? `${remaining} ${remaining === 1 ? 'spot' : 'spots'}`
                          : 'Full'}
                      </span>
                    </span>
                    {waiting.length > 0 && (
                      <span className={badgeQueue}>{waiting.length} waiting</span>
                    )}
                    <span className="flex-1 sm:flex-none" />
                    <Link
                      to={`/create?edit=${encodeURIComponent(game.id)}`}
                      className={`${secondaryButton} ${sizeSmall}`}
                    >
                      Edit
                    </Link>
                    <button
                      type="button"
                      onClick={() => setOpenRoster(rosterIsOpen ? null : game.id)}
                      className={`${secondaryButton} ${sizeSmall}`}
                      aria-expanded={rosterIsOpen}
                    >
                      {waiting.length > 0 ? 'Manage queue' : 'Manage roster'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setPendingGame({ game, venue })}
                      className={`${dangerButton} ${sizeSmall}`}
                    >
                      Cancel game
                    </button>
                  </span>
                </div>

                {rosterIsOpen && (
                  <div className="mt-5 border-t border-line pt-4">
                    <h2 className="text-sm font-semibold text-ink">Roster and queue</h2>
                    {[...confirmed, ...waiting].length === 0 ? (
                      <p className="mt-3 text-xs text-muted">No players have joined yet.</p>
                    ) : (
                      <ul className="mt-3 divide-y divide-line">
                        {[...confirmed, ...waiting].map((signup, index) => {
                          const player = users.find((user) => user.id === signup.playerId)
                          const isOrganiser = signup.playerId === currentUser.id
                          return (
                            <li key={signup.id} className="flex flex-wrap items-center gap-3 py-3">
                              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-500/25 text-[11px] font-bold text-brand-200">
                                {initials(player?.name ?? '?')}
                              </span>
                              <span className="min-w-0 flex-1">
                                <span className="block text-sm text-ink">
                                  {player?.name ?? 'Unknown player'}
                                  {isOrganiser ? ' · organiser' : ''}
                                </span>
                                <span className="text-xs text-muted">
                                  {signup.status === 'confirmed'
                                    ? 'Confirmed'
                                    : `Queue · ${index - confirmed.length + 1}`}
                                </span>
                              </span>
                              {!isOrganiser && (
                                <button
                                  type="button"
                                  onClick={() => setPendingSignup({ game, signup })}
                                  className={`${secondaryButton} ${sizeSmall}`}
                                >
                                  Remove
                                </button>
                              )}
                            </li>
                          )
                        })}
                      </ul>
                    )}
                  </div>
                )}
              </li>
            )
          })}
        </ul>
      )}

      {pendingSignup && (
        <ConfirmDialog
          title="Remove this player?"
          body="If they had a confirmed spot, the first person in the queue will take it immediately."
          confirmLabel="Remove player"
          cancelLabel="Keep player"
          onConfirm={removePlayer}
          onCancel={() => setPendingSignup(null)}
        />
      )}
      {pendingGame && (
        <ConfirmDialog
          title={`Cancel ${pendingGame.venue.name}?`}
          body="The game will no longer appear in the upcoming games list."
          confirmLabel="Cancel game"
          cancelLabel="Keep game"
          onConfirm={() => {
            cancelGame(pendingGame.game.id)
            setPendingGame(null)
          }}
          onCancel={() => setPendingGame(null)}
        />
      )}
    </Layout>
  )
}

type ApiOrganisingProps = {
  currentUser: NonNullable<ReturnType<typeof useAuth>['currentUser']>
}

function apiOrganiserId(game: ApiGame) {
  return typeof game.organiserId === 'string' ? game.organiserId : game.organiserId?._id
}

function apiPlayerName(signup: ApiGameSignup) {
  if (signup.player?.name) return signup.player.name
  if (typeof signup.playerId === 'object' && signup.playerId?.name) return signup.playerId.name
  return signup.playerName ?? 'Player'
}

function apiPlayerId(signup: ApiGameSignup) {
  return typeof signup.playerId === 'string'
    ? signup.playerId
    : (signup.playerId?._id ?? signup.player?._id)
}

function ApiOrganisingDashboard({ currentUser }: ApiOrganisingProps) {
  const [games, setGames] = useState<ApiGame[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [refresh, setRefresh] = useState(0)
  const [openRoster, setOpenRoster] = useState<string | null>(null)
  const [rosters, setRosters] = useState<Record<string, ApiGameSignup[]>>({})
  const [rosterLoading, setRosterLoading] = useState<string | null>(null)
  const [rosterErrors, setRosterErrors] = useState<Record<string, string>>({})
  const [pendingSignup, setPendingSignup] = useState<{
    game: ApiGame
    signup: ApiGameSignup
    playerName: string
  } | null>(null)
  const [pendingGame, setPendingGame] = useState<ApiGame | null>(null)
  const [notice, setNotice] = useState<{ message: string; error?: boolean } | null>(null)
  const [working, setWorking] = useState(false)

  useEffect(() => {
    let active = true
    setLoading(true)
    setLoadError(null)
    fetchGames()
      .then((result) => {
        if (active) setGames(result)
      })
      .catch((error: unknown) => {
        if (active)
          setLoadError(error instanceof Error ? error.message : 'Could not load your games.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [refresh])

  const organisedGames = games
    .filter((game) => apiOrganiserId(game) === currentUser.id)
    .filter((game) => game.status === 'open' && !hasFinished(game))
    .sort((a, b) => new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime())

  async function toggleRoster(game: ApiGame) {
    if (openRoster === game._id) {
      setOpenRoster(null)
      return
    }
    setOpenRoster(game._id)
    setRosterLoading(game._id)
    setRosterErrors((previous) => ({ ...previous, [game._id]: '' }))
    try {
      const roster = await fetchGameSignups(game._id)
      setRosters((previous) => ({ ...previous, [game._id]: roster }))
    } catch (error: unknown) {
      setRosterErrors((previous) => ({
        ...previous,
        [game._id]: error instanceof Error ? error.message : 'Could not load this roster.',
      }))
    } finally {
      setRosterLoading(null)
    }
  }

  async function removePlayer() {
    if (!pendingSignup) return
    const { game, signup, playerName } = pendingSignup
    setWorking(true)
    try {
      const result = await apiCancelSignup(signup._id)
      const promotedName = result?.promoted?.playerName ?? result?.promoted?.player?.name
      setNotice({
        message: promotedName
          ? `${playerName} was removed. ${promotedName} moved up from the queue.`
          : `${playerName} was removed from the game.`,
      })
      setPendingSignup(null)
      setRefresh((value) => value + 1)
      try {
        const roster = await fetchGameSignups(game._id)
        setRosters((previous) => ({ ...previous, [game._id]: roster }))
      } catch (error: unknown) {
        setRosterErrors((previous) => ({
          ...previous,
          [game._id]:
            error instanceof Error
              ? error.message
              : 'Player was removed, but the roster could not refresh.',
        }))
      }
    } catch (error: unknown) {
      setNotice({
        message: error instanceof Error ? error.message : 'Could not remove this player.',
        error: true,
      })
      setPendingSignup(null)
    } finally {
      setWorking(false)
    }
  }

  async function cancelOrganisedGame() {
    if (!pendingGame) return
    setWorking(true)
    try {
      await apiCancelGame(pendingGame._id)
      setNotice({ message: `${pendingGame.venue?.name ?? 'Game'} was cancelled.` })
      setPendingGame(null)
      setRefresh((value) => value + 1)
    } catch (error: unknown) {
      setNotice({
        message: error instanceof Error ? error.message : 'Could not cancel this game.',
        error: true,
      })
      setPendingGame(null)
    } finally {
      setWorking(false)
    }
  }

  return (
    <Layout footerCode="CSC443-F26 · T07 · S06 · rev A">
      <h1 className={pageTitle}>My games</h1>
      <div className="mt-7 border-b border-line">
        <nav className="flex gap-8" aria-label="My games">
          <NavLink
            to="/my-games/organising"
            className={({ isActive }) =>
              isActive
                ? 'border-b-2 border-accent-300 pb-3 font-display text-lg uppercase tracking-wide text-ink'
                : 'border-b-2 border-transparent pb-3 font-display text-lg uppercase tracking-wide text-muted hover:text-ink'
            }
          >
            Organising{' '}
            <span className="ml-2 font-display tabular-nums text-base text-muted">
              {organisedGames.length}
            </span>
          </NavLink>
          <NavLink
            to="/my-games/playing"
            className={({ isActive }) =>
              isActive
                ? 'border-b-2 border-accent-300 pb-3 font-display text-lg uppercase tracking-wide text-ink'
                : 'border-b-2 border-transparent pb-3 font-display text-lg uppercase tracking-wide text-muted hover:text-ink'
            }
          >
            Playing
          </NavLink>
        </nav>
      </div>

      {notice && (
        <p
          role={notice.error ? 'alert' : 'status'}
          aria-live="polite"
          className={`mt-5 max-w-xl rounded-card border bg-surface p-4 text-sm ${notice.error ? 'border-red-500/40 text-red-200' : 'border-brand-500/50 text-muted'}`}
        >
          {notice.message}
        </p>
      )}

      {loading ? (
        <p role="status" className="mt-6 text-sm text-muted">
          Loading the games you organise…
        </p>
      ) : loadError ? (
        <div className="mt-6 rounded-card border border-red-500/40 bg-red-500/10 px-6 py-10">
          <h2 className="font-display text-2xl uppercase text-red-200">
            Your games would not load
          </h2>
          <p role="alert" className="mt-3 text-sm text-red-200/80">
            {loadError}
          </p>
          <button
            type="button"
            onClick={() => setRefresh((value) => value + 1)}
            className={`${primaryButton} ${sizeSmall} mt-5`}
          >
            Try again
          </button>
        </div>
      ) : organisedGames.length === 0 ? (
        <div className="mt-6 rounded-card border border-dashed border-line bg-surface px-6 py-16 text-center">
          <h2 className="font-display text-3xl uppercase leading-[0.95] tracking-[0.01em] text-ink">
            You have not started a game
          </h2>
          <p className="mx-auto mt-4 max-w-sm text-sm text-muted">
            Book a pitch, put it up here, and let the roster fill itself.
          </p>
          <div className="mt-8">
            <Link to="/create" className={`${primaryButton} ${sizeSmall}`}>
              Start a game
            </Link>
          </div>
        </div>
      ) : (
        <ul className="mt-6 space-y-4">
          {organisedGames.map((game) => {
            const waiting = game.waiting ?? 0
            const open = openRoster === game._id
            const roster = rosters[game._id] ?? []
            const remaining = Math.max(0, game.playersNeeded - game.confirmed)
            return (
              <li key={game._id} className="rounded-card border border-line bg-surface px-5 py-4">
                <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
                  <span className="min-w-0 flex-1">
                    <span className="block font-display text-xl uppercase leading-none tracking-wide text-ink">
                      {game.venue?.name ?? 'Venue unavailable'}
                    </span>
                    <span className="mt-2 block text-xs text-muted">
                      {formatWhen(new Date(game.startsAt))} · {game.sport.toLowerCase()} · $
                      {game.costPerPlayer} a player
                    </span>
                  </span>
                  <span className="flex w-full flex-wrap items-center gap-3 sm:w-auto">
                    <span className="flex items-center gap-3">
                      <span className="font-display tabular-nums text-2xl text-ink">
                        {game.confirmed}
                        <span className="text-muted">/{game.playersNeeded}</span>
                      </span>
                      <span className={remaining > 0 ? badgeQueue : badgeMuted}>
                        {remaining > 0
                          ? `${remaining} ${remaining === 1 ? 'spot' : 'spots'}`
                          : 'Full'}
                      </span>
                    </span>
                    {waiting > 0 && <span className={badgeQueue}>{waiting} waiting</span>}
                    <span className="flex-1 sm:flex-none" />
                    <Link
                      to={`/create?edit=${encodeURIComponent(game._id)}`}
                      className={`${secondaryButton} ${sizeSmall}`}
                    >
                      Edit
                    </Link>
                    <button
                      type="button"
                      onClick={() => void toggleRoster(game)}
                      className={`${secondaryButton} ${sizeSmall}`}
                      aria-expanded={open}
                    >
                      {waiting > 0 ? 'Manage queue' : 'Manage roster'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setPendingGame(game)}
                      className={`${dangerButton} ${sizeSmall}`}
                    >
                      Cancel game
                    </button>
                  </span>
                </div>

                {open && (
                  <div className="mt-5 border-t border-line pt-4">
                    <h2 className="text-sm font-semibold text-ink">Roster and queue</h2>
                    {rosterLoading === game._id ? (
                      <p role="status" className="mt-3 text-xs text-muted">
                        Loading roster…
                      </p>
                    ) : rosterErrors[game._id] ? (
                      <p role="alert" className="mt-3 text-xs text-red-300">
                        {rosterErrors[game._id]}
                      </p>
                    ) : roster.length === 0 ? (
                      <p className="mt-3 text-xs text-muted">No players have joined yet.</p>
                    ) : (
                      <ul className="mt-3 divide-y divide-line">
                        {roster.map((signup, index) => {
                          const name = apiPlayerName(signup)
                          const isOrganiser = apiPlayerId(signup) === currentUser.id
                          return (
                            <li key={signup._id} className="flex flex-wrap items-center gap-3 py-3">
                              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-500/25 text-[11px] font-bold text-brand-200">
                                {initials(name)}
                              </span>
                              <span className="min-w-0 flex-1">
                                <span className="block text-sm text-ink">
                                  {name}
                                  {isOrganiser ? ' · organiser' : ''}
                                </span>
                                <span className="text-xs text-muted">
                                  {signup.status === 'confirmed'
                                    ? 'Confirmed'
                                    : `Queue · ${signup.queuePosition ?? index - roster.filter((item) => item.status === 'confirmed').length + 1}`}
                                </span>
                              </span>
                              {!isOrganiser && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setPendingSignup({ game, signup, playerName: name })
                                  }
                                  className={`${secondaryButton} ${sizeSmall}`}
                                >
                                  Remove
                                </button>
                              )}
                            </li>
                          )
                        })}
                      </ul>
                    )}
                  </div>
                )}
              </li>
            )
          })}
        </ul>
      )}

      {pendingSignup && (
        <ConfirmDialog
          title="Remove this player?"
          body="If they had a confirmed spot, the first person in the queue will take it immediately."
          confirmLabel={working ? 'Removing…' : 'Remove player'}
          cancelLabel="Keep player"
          onConfirm={() => void removePlayer()}
          onCancel={() => !working && setPendingSignup(null)}
        />
      )}
      {pendingGame && (
        <ConfirmDialog
          title={`Cancel ${pendingGame.venue?.name ?? 'this game'}?`}
          body="The game will be marked as cancelled for everyone on its roster and queue."
          confirmLabel={working ? 'Cancelling…' : 'Cancel game'}
          cancelLabel="Keep game"
          onConfirm={() => void cancelOrganisedGame()}
          onCancel={() => !working && setPendingGame(null)}
        />
      )}
    </Layout>
  )
}
