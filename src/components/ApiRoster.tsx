import type { ApiGame, ApiGameSignup } from '../api/public'
import { badgeMuted, badgeOneSpot, badgeOpen } from './ui'
import { initials } from '../context/AuthContext'

// The signature component for API-backed games. Spots and queue positions
// come from the server's ordered lists; nothing is stored in the browser.
function playerName(entry: ApiGameSignup) {
  if (entry.player?.name) return entry.player.name
  if (entry.playerName) return entry.playerName
  if (entry.playerId && typeof entry.playerId === 'object') {
    return entry.playerId.name || 'Player'
  }
  return 'Player'
}

export default function ApiRoster({
  game,
  confirmed,
  waiting,
  viewerId,
  onRemove,
  canRemove,
}: {
  game: ApiGame
  confirmed: ApiGameSignup[]
  waiting: ApiGameSignup[]
  viewerId?: string
  onRemove?: (entry: ApiGameSignup) => void
  canRemove?: boolean
}) {
  const spots = game.spotsLeft
  const badge =
    game.status !== 'open'
      ? { className: badgeMuted, label: game.status === 'cancelled' ? 'Game cancelled' : 'Played' }
      : spots === 0
        ? { className: badgeMuted, label: 'Full' }
        : spots === 1
          ? { className: badgeOneSpot, label: '1 spot' }
          : { className: badgeOpen, label: `${spots} spots` }

  return (
    <section className="overflow-hidden rounded-card border border-line bg-surface">
      <div className="flex flex-wrap items-center gap-4 border-b border-line px-5 py-4">
        <h2 className="text-lg font-semibold tracking-tight text-ink">The roster</h2>
        <span className="flex-1"></span>
        <span className="flex items-center gap-3">
          <span className="font-display tabular-nums tracking-wide text-2xl text-ink">
            {confirmed.length}
            <span className="text-muted">/{game.playersNeeded}</span>
          </span>
          <span className={badge.className}>{badge.label}</span>
        </span>
      </div>

      <div className="px-5 py-6">
        <div className="flex flex-wrap gap-2.5">
          {confirmed.map((entry) => {
            const name = playerName(entry)
            const isYou =
              String(typeof entry.playerId === 'object' ? entry.playerId._id : entry.playerId) ===
              viewerId
            const classes = isYou
              ? 'flex h-14 w-14 flex-none items-center justify-center rounded-full text-xs font-bold bg-brand-400 text-[#06120C] ring-2 ring-accent-300'
              : 'flex h-14 w-14 flex-none items-center justify-center rounded-full text-xs font-bold bg-brand-500/20 text-brand-200 ring-2 ring-brand-500/50'
            return canRemove && onRemove && !isYou ? (
              <button
                key={entry._id}
                type="button"
                onClick={() => onRemove(entry)}
                title={`Remove ${name}`}
                aria-label={`Remove ${name} from the roster`}
                className={`${classes} transition hover:ring-red-400`}
              >
                {initials(name)}
              </button>
            ) : (
              <span
                key={entry._id}
                title={isYou ? 'you' : name}
                aria-label={name}
                className={classes}
              >
                {initials(name)}
              </span>
            )
          })}
          {Array.from({ length: Math.max(0, spots) }, (_, index) => (
            <span
              key={`open-${index}`}
              title="open"
              aria-label="Open spot"
              className="flex h-14 w-14 flex-none items-center justify-center rounded-full text-xs font-bold border-2 border-dashed border-line text-muted"
            >
              +
            </span>
          ))}
        </div>
      </div>

      {waiting.length > 0 && (
        <div className="border-t border-line px-5 py-5">
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted">
            Waiting, in order
          </p>
          <ol className="mt-3 space-y-2">
            {waiting.map((entry, index) => {
              const name = playerName(entry)
              const isYou =
                String(typeof entry.playerId === 'object' ? entry.playerId._id : entry.playerId) ===
                viewerId
              return (
                <li
                  key={entry._id}
                  className={
                    isYou
                      ? 'flex items-center gap-3 rounded-lg border border-accent-300/50 bg-accent-300/10 px-3.5 py-2.5'
                      : 'flex items-center gap-3 rounded-lg border border-line bg-[#0E1A14] px-3.5 py-2.5'
                  }
                >
                  <span className="font-display tabular-nums inline-flex h-7 w-7 flex-none items-center justify-center rounded-full bg-line text-[11px] text-ink">
                    {entry.position ?? index + 1}
                  </span>
                  <span className="inline-flex h-8 w-8 flex-none items-center justify-center rounded-full bg-surface text-[11px] font-bold text-muted">
                    {initials(name)}
                  </span>
                  <span className="min-w-0 truncate text-sm text-ink">{name}</span>
                  {isYou && (
                    <span className="ml-auto text-xs font-semibold uppercase tracking-wide text-accent-300">
                      you
                    </span>
                  )}
                  {canRemove && onRemove && !isYou && (
                    <button
                      type="button"
                      onClick={() => onRemove(entry)}
                      className="ml-auto text-xs font-semibold text-muted hover:text-red-300"
                    >
                      Remove
                    </button>
                  )}
                </li>
              )
            })}
          </ol>
          <p className="mt-3 text-xs text-muted">
            Somebody drops out and number one is moved in automatically. Everybody else shifts up.
          </p>
        </div>
      )}
    </section>
  )
}
