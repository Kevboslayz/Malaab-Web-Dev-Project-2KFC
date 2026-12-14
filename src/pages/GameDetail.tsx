import { useCallback, useEffect, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import * as api from '../api/client'
import { fetchGame, hasApi, type ApiGame, type ApiGameSignup } from '../api/public'
import ApiRoster from '../components/ApiRoster'
import ConfirmDialog from '../components/ConfirmDialog'
import Layout from '../components/Layout'
import {
  badgeCancelled,
  badgeMuted,
  dangerButton,
  ghostButton,
  pageTitle,
  primaryButton,
  secondaryButton,
  sizeSmall,
} from '../components/ui'
import { useAuth } from '../context/AuthContext'
import { formatWhen, hasFinished, ordinal } from '../utils/format'

// Surface 03 — Game detail. Every value comes from the API; the viewer
// variants are decided by comparing the signed-in user with the game.
type Pending =
  | { kind: 'drop' | 'leave' | 'remove'; signup: ApiGameSignup; name: string }
  | { kind: 'cancel'; game: ApiGame }

function idOf(entry: ApiGameSignup) {
  return typeof entry.playerId === 'object' ? entry.playerId._id : String(entry.playerId ?? '')
}
function nameOf(entry: ApiGameSignup) {
  return (
    entry.player?.name ||
    entry.playerName ||
    (typeof entry.playerId === 'object' ? entry.playerId.name : '') ||
    'Player'
  )
}
function venueFormat(game: ApiGame) {
  if (game.sport === 'Football' && game.playersNeeded === 10) return '7v7'
  const perSide = Math.floor(game.playersNeeded / 2)
  return perSide > 0 ? `${perSide}v${perSide}` : `${game.playersNeeded}p`
}

export default function GameDetail() {
  const { id = '' } = useParams()
  const [params] = useSearchParams()
  const forced = params.get('state')
  const { currentUser } = useAuth()

  const [game, setGame] = useState<ApiGame | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [pending, setPending] = useState<Pending | null>(null)

  const load = useCallback(() => {
    if (!hasApi) {
      setError('The API is not configured. Set VITE_API_URL to load this game.')
      setLoading(false)
      return
    }
    let active = true
    setLoading(true)
    setError(null)
    fetchGame(id)
      .then((data) => {
        if (active) setGame(data)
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
  }, [id])

  useEffect(() => load(), [load])

  useEffect(() => {
    if (!notice) return
    const timer = setTimeout(() => setNotice(null), 6000)
    return () => clearTimeout(timer)
  }, [notice])

  if (forced === 'loading' || loading) {
    return (
      <Layout footerCode="CSC443-F26 · T07 · S03 · rev A">
        <div aria-busy="true" className="space-y-4">
          <span className="block h-3 w-32 animate-pulse rounded bg-line" />
          <span className="block h-12 w-2/3 animate-pulse rounded bg-line" />
          <span className="block h-40 w-full animate-pulse rounded-card bg-surface" />
        </div>
      </Layout>
    )
  }

  if (forced === 'error' || error || !game) {
    return (
      <Layout footerCode="CSC443-F26 · T07 · S03 · rev A">
        <div className="rounded-card border border-red-500/40 bg-red-500/10 px-6 py-16 text-center">
          <h1 className={pageTitle}>Game unavailable</h1>
          <p className="mx-auto mt-4 max-w-sm text-sm text-red-200/80">
            {error || 'This game could not be loaded.'}
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={() => load()}
              className={`${primaryButton} ${sizeSmall}`}
            >
              Try again
            </button>
            <Link to="/games" className={`${secondaryButton} ${sizeSmall}`}>
              Back to games
            </Link>
          </div>
        </div>
      </Layout>
    )
  }

  if (forced === 'empty') {
    return (
      <Layout footerCode="CSC443-F26 · T07 · S03 · rev A">
        <div className="rounded-card border border-dashed border-line bg-surface px-6 py-16 text-center">
          <h1 className={pageTitle}>Game not found</h1>
          <p className="mx-auto mt-4 max-w-sm text-sm text-muted">
            No pickup game matches this link.
          </p>
          <Link to="/games" className={`${primaryButton} ${sizeSmall} mt-8`}>
            Browse all games
          </Link>
        </div>
      </Layout>
    )
  }

  const confirmed = game.confirmedRoster ?? []
  const waiting = game.waitlist ?? []
  const me = currentUser?.id
  const mine = [...confirmed, ...waiting].find((entry) => idOf(entry) === me)
  const myPosition = waiting.findIndex((entry) => idOf(entry) === me) + 1
  const organiserId =
    typeof game.organiserId === 'object' ? game.organiserId._id : String(game.organiserId ?? '')
  const isOrganiser = Boolean(me && organiserId === me)
  const isCancelled = game.status === 'cancelled'
  const finished = hasFinished({ ...game, startsAt: new Date(game.startsAt) })
  const spots = game.spotsLeft
  const when = formatWhen(new Date(game.startsAt))
  const organiserName = game.organiser?.name || 'the organiser'

  async function join() {
    try {
      const signup = await api.joinGame(game!._id)
      setNotice(
        signup.status === 'confirmed'
          ? 'You are in. Bring the cash and a dark shirt.'
          : `This game is full. You are ${ordinal(waiting.length + 1)} in the queue.`,
      )
      load()
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Could not join the game.')
    }
  }

  async function confirmPending() {
    if (!pending) return
    try {
      if (pending.kind === 'cancel') {
        await api.cancelGame(pending.game._id)
        setNotice('This game has been cancelled.')
      } else {
        const result = await api.cancelSignup(pending.signup._id)
        const promoted = result?.promoted
        const promotedName = promoted
          ? promoted.player?.name || promoted.playerName || 'The next player'
          : null
        setNotice(
          pending.kind === 'drop'
            ? promotedName
              ? `You dropped out. ${promotedName} moved up from the queue.`
              : 'You dropped out. Your spot is open again.'
            : pending.kind === 'leave'
              ? 'You left the queue. Everybody behind you moved up.'
              : `${pending.name} was removed.${promotedName ? ` ${promotedName} moved up.` : ''}`,
        )
      }
      setPending(null)
      load()
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'That action did not work.')
      setPending(null)
    }
  }

  return (
    <Layout footerCode="CSC443-F26 · T07 · S03 · rev A">
      <nav
        className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted"
        aria-label="Breadcrumb"
      >
        <Link to="/games" className="hover:text-ink">
          Games
        </Link>
        <span className="text-brand-400"> / </span>
        {game.sport}
      </nav>

      <div className="mt-4 flex flex-wrap items-start justify-between gap-6">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-brand-300">
            {game.sport} · {game.level} · {game.durationMinutes} minutes
          </p>
          <h1 className={`${pageTitle} mt-2`}>{game.venue?.name || 'Game'}</h1>
          <p className="mt-3 text-sm text-muted">
            {when} · {game.venue?.area} ·{' '}
            <span className="font-display tabular-nums tracking-wide text-ink">
              ${game.costPerPlayer}
            </span>{' '}
            a player
          </p>
          {game.notes && <p className="mt-3 max-w-prose text-sm text-muted">{game.notes}</p>}
        </div>
        {game.venue && (
          <Link
            to={`/venues/${game.venue._id}`}
            className="flex items-center gap-3 rounded-card border border-line bg-surface px-4 py-3 hover:border-brand-500/60"
          >
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-brand-500/20 text-xs font-bold text-brand-200">
              {venueFormat(game)}
            </span>
            <span className="text-left">
              <span className="block text-sm font-semibold text-ink">{game.venue.name}</span>
              <span className="block text-xs text-muted">
                {game.venue.floodlights ? 'Floodlit' : game.venue.surface} · view venue
              </span>
            </span>
          </Link>
        )}
      </div>

      {notice && (
        <div
          role="status"
          aria-live="polite"
          className="mt-6 max-w-sm rounded-card border border-brand-500/50 bg-surface p-4 text-xs text-muted"
        >
          ✓ {notice}
        </div>
      )}

      {!isCancelled && !finished && (
        <div className="mt-6 flex flex-wrap items-center gap-3 rounded-card border border-line bg-surface px-5 py-4">
          {isOrganiser ? (
            <>
              <span className="text-sm text-ink">
                <strong className="font-semibold">You are organising this.</strong>{' '}
                <span className="text-muted">
                  {spots > 0
                    ? `${spots} ${spots === 1 ? 'spot' : 'spots'} still open.`
                    : 'The roster is full.'}
                </span>
              </span>
              <span className="flex-1"></span>
              <Link
                to={`/create?edit=${encodeURIComponent(game._id)}`}
                className={`${secondaryButton} ${sizeSmall}`}
              >
                Edit game
              </Link>
              <button
                type="button"
                onClick={() => setPending({ kind: 'cancel', game })}
                className={`${dangerButton} ${sizeSmall}`}
              >
                Cancel game
              </button>
            </>
          ) : !currentUser ? (
            <>
              <span className="text-sm text-ink">Sign in to take a spot.</span>
              <span className="flex-1"></span>
              <Link
                to={`/signin?next=${encodeURIComponent(`/games/${game._id}`)}`}
                className={`${secondaryButton} ${sizeSmall}`}
              >
                Sign in
              </Link>
            </>
          ) : mine?.status === 'confirmed' ? (
            <>
              <span className="text-sm text-ink">
                You are playing.{' '}
                <span className="text-muted">Bring ${game.costPerPlayer} and a dark shirt.</span>
              </span>
              <span className="flex-1"></span>
              <button
                type="button"
                onClick={() => setPending({ kind: 'drop', signup: mine, name: 'you' })}
                className={`${secondaryButton} ${sizeSmall}`}
              >
                Drop out
              </button>
            </>
          ) : mine?.status === 'waitlisted' ? (
            <>
              <span className="text-sm text-ink">
                This game is full.{' '}
                <span className="text-muted">
                  You are {ordinal(myPosition || 1)} if somebody drops.
                </span>
              </span>
              <span className="flex-1"></span>
              <button
                type="button"
                onClick={() => setPending({ kind: 'leave', signup: mine, name: 'you' })}
                className={`${ghostButton} ${sizeSmall}`}
              >
                Leave the queue
              </button>
            </>
          ) : (
            <>
              <span className="text-sm text-ink">
                {spots > 0
                  ? `${spots} ${spots === 1 ? 'spot' : 'spots'} left.`
                  : 'This game is full.'}{' '}
                <span className="text-muted">Organised by {organiserName}.</span>
              </span>
              <span className="flex-1"></span>
              <button
                type="button"
                onClick={join}
                className={
                  spots > 0 ? `${primaryButton} ${sizeSmall}` : `${secondaryButton} ${sizeSmall}`
                }
              >
                {spots > 0 ? 'Join this game' : 'Join the queue'}
              </button>
            </>
          )}
        </div>
      )}

      {(isCancelled || finished) && (
        <div className="mt-6 flex items-center gap-3 rounded-card border border-line bg-surface px-5 py-4">
          <span className={isCancelled ? badgeCancelled : badgeMuted}>
            {isCancelled ? 'Game cancelled' : 'Played'}
          </span>
          <span className="text-sm text-muted">Organised by {organiserName}.</span>
        </div>
      )}

      <div className="mt-6">
        <ApiRoster
          game={game}
          confirmed={confirmed}
          waiting={waiting}
          viewerId={me}
          canRemove={isOrganiser && !isCancelled && !finished}
          onRemove={(entry) => setPending({ kind: 'remove', signup: entry, name: nameOf(entry) })}
        />
      </div>

      {pending && (
        <ConfirmDialog
          title={
            pending.kind === 'cancel'
              ? `Cancel this game?`
              : pending.kind === 'remove'
                ? `Remove ${pending.name}?`
                : pending.kind === 'drop'
                  ? 'Drop out of this game?'
                  : 'Leave the queue?'
          }
          body={
            pending.kind === 'cancel'
              ? 'The game will no longer appear in the games list.'
              : 'If a confirmed spot is freed, number one in the queue is promoted automatically.'
          }
          confirmLabel={
            pending.kind === 'cancel'
              ? 'Cancel game'
              : pending.kind === 'remove'
                ? 'Remove player'
                : pending.kind === 'drop'
                  ? 'Drop out'
                  : 'Leave queue'
          }
          cancelLabel="Keep"
          onConfirm={confirmPending}
          onCancel={() => setPending(null)}
        />
      )}
    </Layout>
  )
}
