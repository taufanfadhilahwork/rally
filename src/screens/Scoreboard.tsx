import { useEffect, useRef, useState } from 'react'
import type { Match, TeamIndex } from '../types'
import {
  addPoint,
  durationMs,
  formatClock,
  hasGamePoint,
  isDeuce,
  pointLabel,
  servingPlayer,
  teamLabel,
  undo,
  winner,
} from '../scoring'
import { Button, Icon, Sheet } from '../components/ui'

interface Props {
  match: Match
  onChange: (m: Match) => void
  onFinish: (m: Match) => void
  onDiscard: () => void
  onDashboard: () => void
  onAddPlayers?: () => void
}

function useTicker(active: boolean) {
  const [, setTick] = useState(0)
  useEffect(() => {
    if (!active) return
    const id = setInterval(() => setTick((t) => t + 1), 1000)
    return () => clearInterval(id)
  }, [active])
}

function useWakeLock() {
  useEffect(() => {
    let lock: WakeLockSentinel | null = null
    const request = async () => {
      try {
        if ('wakeLock' in navigator && document.visibilityState === 'visible') {
          lock = await navigator.wakeLock.request('screen')
        }
      } catch {
        // Not critical.
      }
    }
    request()
    document.addEventListener('visibilitychange', request)
    return () => {
      document.removeEventListener('visibilitychange', request)
      lock?.release().catch(() => {})
    }
  }, [])
}

export default function Scoreboard({
  match,
  onChange,
  onFinish,
  onDiscard,
  onDashboard,
  onAddPlayers,
}: Props) {
  useTicker(true)
  useWakeLock()
  const [toast, setToast] = useState<{ team: TeamIndex; key: number } | null>(null)
  const flashRefs = [useRef<HTMLSpanElement>(null), useRef<HTMLSpanElement>(null)] as const
  const [sheet, setSheet] = useState(false)
  const [confirmDiscard, setConfirmDiscard] = useState(false)
  const toastTimer = useRef<number | undefined>(undefined)

  const score = (team: TeamIndex) => {
    if (match.finishedAt !== null) return
    const { match: next, gameWon } = addPoint(match, team)
    onChange(next)
    navigator.vibrate?.(gameWon !== null ? [20, 40, 30] : 12)
    flashRefs[team].current?.animate([{ opacity: 0.35 }, { opacity: 0 }], {
      duration: 450,
      easing: 'ease-out',
    })
    if (gameWon !== null) {
      setToast({ team: gameWon, key: Date.now() })
      window.clearTimeout(toastTimer.current)
      toastTimer.current = window.setTimeout(() => setToast(null), 1600)
    }
  }

  const deuce = isDeuce(match)
  const leader = winner(match)
  // Show the onboarding hint only before the first point of the match.
  const fresh = match.history.length === 0 && match.gameLog.length === 0

  const side = (team: TeamIndex) => {
    const t = match.teams[team]
    const gp = hasGamePoint(match, team)
    const named = t.name.trim().length > 0
    return (
      <button
        type="button"
        className={`side side-${team === 0 ? 'a' : 'b'}`}
        onClick={() => score(team)}
        aria-label={`Point for ${teamLabel(t)}`}
      >
        <span className="side-flash" ref={flashRefs[team]} aria-hidden="true" />
        <div className="side-info">
          <div className="side-head">
            <span className={`serve ${match.server === team ? 'on' : ''}`} title="Serving">
              <span className="serve-ball" />
            </span>
            <span className="side-name">{teamLabel(t)}</span>
          </div>
          {named && <div className="side-players">{t.players.join(' · ')}</div>}
          <div className="server-name" aria-hidden={match.server !== team || !servingPlayer(match)}>
            {match.server === team && servingPlayer(match)
              ? `Serving · ${servingPlayer(match)}`
              : '\u00a0'}
          </div>
        </div>
        <div className={`side-point ${match.points[team] === 4 ? 'ad' : ''}`}>
          {pointLabel(match, team)}
        </div>
        <div className="side-foot">
          {gp && <span className="chip chip-gp">Game point</span>}
          {!gp && fresh && <span className="tap-hint">Tap to score</span>}
        </div>
      </button>
    )
  }

  return (
    <div className="screen board">
      {side(0)}

      <div className="rail">
        <button className="rail-btn" onClick={() => setSheet(true)} aria-label="Match menu">
          <Icon.Flag />
        </button>
        <div className="rail-center">
          <div className="clock">{formatClock(durationMs(match))}</div>
          {match.gamesTarget && <div className="target-label">First to {match.gamesTarget}</div>}
          <div className="match-score" aria-label={`Games ${match.games[0]} to ${match.games[1]}`}>
            <span className="team-a-text">{match.games[0]}</span>
            <span className="match-score-dash">–</span>
            <span className="team-b-text">{match.games[1]}</span>
          </div>
          {match.gameLog.length > 0 && (
            <div className="game-history" aria-label="Games won, in order">
              {match.gameLog.map((t, i) => (
                <span key={i} className={`tick tick-${t === 0 ? 'a' : 'b'}`} />
              ))}
            </div>
          )}
          {deuce && <div className="status deuce">Deuce</div>}
        </div>
        <button
          className="rail-btn"
          onClick={() => onChange(undo(match))}
          disabled={match.history.length === 0}
          aria-label="Undo last point"
        >
          <Icon.Undo />
        </button>
      </div>

      {side(1)}

      {toast && (
        <div key={toast.key} className={`toast toast-${toast.team === 0 ? 'a' : 'b'}`}>
          <span className="toast-kicker">Game</span>
          <span className="toast-title">{teamLabel(match.teams[toast.team])}</span>
          <span className="toast-score">
            {match.games[0]} – {match.games[1]}
          </span>
        </div>
      )}

      <Sheet
        open={sheet}
        onClose={() => {
          setSheet(false)
          setConfirmDiscard(false)
        }}
      >
        <div className="sheet-title">
          {confirmDiscard
            ? 'Discard this match?'
            : match.sessionId
              ? 'Match menu'
              : 'Finish match?'}
        </div>
        <div className="sheet-sub">
          {confirmDiscard
            ? 'This removes the live score. It will not count toward the leaderboard or player participation.'
            : leader === null
              ? `Level at ${match.games[0]} – ${match.games[1]} games.`
              : `${teamLabel(match.teams[leader])} leads ${match.games[leader]} – ${match.games[leader === 0 ? 1 : 0]} in games.`}
        </div>
        <div className="sheet-actions">
          {confirmDiscard ? (
            <Button variant="danger" onClick={onDiscard}>
              Confirm discard
            </Button>
          ) : (
            <>
              {!match.sessionId && (
                <Button onClick={() => onFinish(match)}>End match &amp; see result</Button>
              )}
              <Button variant="secondary" onClick={onDashboard}>
                {match.sessionId ? 'Session dashboard' : 'Home'}
              </Button>
              {onAddPlayers && (
                <Button
                  variant="secondary"
                  onClick={() => {
                    setSheet(false)
                    onAddPlayers()
                  }}
                >
                  Add players
                </Button>
              )}
            </>
          )}
          <Button
            variant="secondary"
            onClick={() => {
              setSheet(false)
              setConfirmDiscard(false)
            }}
          >
            Keep playing
          </Button>
          {!confirmDiscard && (
            <Button variant="danger" onClick={() => setConfirmDiscard(true)}>
              Discard match
            </Button>
          )}
        </div>
      </Sheet>
    </div>
  )
}
