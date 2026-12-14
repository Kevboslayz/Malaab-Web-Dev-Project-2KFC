import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { fetchGames, fetchVenue, hasApi, type ApiGame, type ApiVenue } from '../api/public'
import ApiGameCard from '../components/ApiGameCard'
import { EmptyGames, ErrorGames } from '../components/AsyncState'
import Layout from '../components/Layout'
import { pageTitle } from '../components/ui'

const tagClass =
  'inline-flex items-center rounded-full px-3 py-1 text-[11px] font-semibold uppercase tracking-wide ring-1 ring-inset bg-brand-500/15 text-brand-300 ring-brand-500/40'

// Surface 04 — Venue reference data and the games played there.
export default function Venue() {
  const { id = '' } = useParams()
  const [venue, setVenue] = useState<ApiVenue | null>(null)
  const [games, setGames] = useState<ApiGame[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!hasApi) {
      setError('The API is not configured. Set VITE_API_URL to load this venue.')
      setLoading(false)
      return
    }
    let active = true
    setLoading(true)
    setError(null)
    Promise.all([fetchVenue(id), fetchGames({ venueId: id })])
      .then(([v, g]) => {
        if (!active) return
        setVenue(v)
        setGames(g)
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

  if (loading) {
    return (
      <Layout footerCode="CSC443-F26 · T07 · S04 · rev A">
        <div aria-busy="true" className="space-y-4">
          <span className="block h-3 w-28 animate-pulse rounded bg-line" />
          <span className="block h-48 w-full animate-pulse rounded-card bg-surface" />
        </div>
      </Layout>
    )
  }

  if (error || !venue) {
    return (
      <Layout footerCode="CSC443-F26 · T07 · S04 · rev A">
        <ErrorGames message={error || 'Venue not found.'} />
      </Layout>
    )
  }

  const tags = [
    venue.floodlights ? 'Floodlit' : 'Daylight',
    venue.sport,
    venue.surface || '',
  ].filter(Boolean)

  return (
    <Layout footerCode="CSC443-F26 · T07 · S04 · rev A">
      <nav
        className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted"
        aria-label="Breadcrumb"
      >
        <Link to="/games" className="hover:text-ink">
          Games
        </Link>
        <span className="text-brand-400"> / </span>Venue
      </nav>

      <div className="mt-4 overflow-hidden rounded-card border border-line bg-surface">
        <div
          role="img"
          aria-label={`${venue.name} venue in ${venue.area}`}
          className="flex h-48 items-center justify-center bg-[#0E1A14] text-xs uppercase tracking-widest text-muted"
        >
          Venue photo · 16 : 5
        </div>
        <div className="p-6">
          <h1 className={pageTitle}>{venue.name}</h1>
          <p className="mt-3 text-sm text-muted">
            {venue.area} · {venue.sport}
          </p>
          <div className="mt-5 flex flex-wrap gap-2">
            {tags.map((tag) => (
              <span key={tag} className={tagClass}>
                {tag}
              </span>
            ))}
          </div>
          <dl className="mt-7 grid grid-cols-2 gap-5 border-t border-line pt-6 sm:grid-cols-4">
            <div>
              <dt className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted">
                Per hour
              </dt>
              <dd className="font-display tabular-nums tracking-wide mt-1.5 text-3xl text-ink">
                ${venue.pricePerHour ?? '—'}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted">
                Capacity
              </dt>
              <dd className="font-display tabular-nums tracking-wide mt-1.5 text-3xl text-ink">
                {venue.maxPlayers}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted">
                Games here
              </dt>
              <dd className="font-display tabular-nums tracking-wide mt-1.5 text-3xl text-ink">
                {games.length}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted">
                Usual cost
              </dt>
              <dd className="font-display tabular-nums tracking-wide mt-1.5 text-3xl text-ink">
                {games.length ? `$${games[0].costPerPlayer}` : '—'}
              </dd>
            </div>
          </dl>
        </div>
      </div>

      <section className="mt-10">
        <h2 className="font-display text-3xl uppercase leading-[0.95] tracking-[0.01em] text-ink">
          Games at this venue
        </h2>
        <div className="mt-6">
          {games.length === 0 ? (
            <EmptyGames
              title="No games here yet"
              body="Nobody has put up a game at this venue right now."
            />
          ) : (
            <ul className="grid gap-5 lg:grid-cols-2">
              {games.map((game) => (
                <ApiGameCard key={game._id} game={game} />
              ))}
            </ul>
          )}
        </div>
      </section>
    </Layout>
  )
}
