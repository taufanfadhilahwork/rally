import type { Match, Snapshot, Team, TeamIndex } from './types'

export const POINT_LABELS = ['0', '15', '30', '40', 'AD'] as const

export function createMatch(teams: [Team, Team], goldenPoint: boolean): Match {
  const now = Date.now()
  return {
    id: `${now.toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
    teams,
    goldenPoint,
    points: [0, 0],
    games: [0, 0],
    server: 0,
    gameLog: [],
    history: [],
    startedAt: now,
    finishedAt: null,
  }
}

function snapshot(m: Snapshot): Snapshot {
  return {
    points: [m.points[0], m.points[1]],
    games: [m.games[0], m.games[1]],
    server: m.server,
    gameLog: [...m.gameLog],
  }
}

export function other(team: TeamIndex): TeamIndex {
  return team === 0 ? 1 : 0
}

export function isDeuce(m: Snapshot): boolean {
  return m.points[0] === 3 && m.points[1] === 3
}

export function pointLabel(m: Snapshot, team: TeamIndex): string {
  return POINT_LABELS[m.points[team]]
}

/** Whether the next point won by `team` wins the game. */
export function hasGamePoint(m: Match, team: TeamIndex): boolean {
  const mine = m.points[team]
  const theirs = m.points[other(team)]
  if (mine === 4) return true
  if (mine === 3 && theirs < 3) return true
  if (mine === 3 && theirs === 3 && m.goldenPoint) return true
  return false
}

export function addPoint(m: Match, team: TeamIndex): { match: Match; gameWon: TeamIndex | null } {
  const opp = other(team)
  const points: [number, number] = [m.points[0], m.points[1]]
  let gameWon: TeamIndex | null = null

  if (hasGamePoint(m, team)) {
    gameWon = team
  } else if (points[opp] === 4) {
    // Opponent had advantage; back to deuce.
    points[opp] = 3
  } else if (points[team] === 3 && points[opp] === 3) {
    points[team] = 4
  } else {
    points[team] += 1
  }

  const next: Match = { ...m, history: [...m.history, snapshot(m)] }
  if (gameWon !== null) {
    const games: [number, number] = [m.games[0], m.games[1]]
    games[team] += 1
    next.points = [0, 0]
    next.games = games
    next.server = other(m.server)
    next.gameLog = [...m.gameLog, team]
  } else {
    next.points = points
  }
  return { match: next, gameWon }
}

export function undo(m: Match): Match {
  const prev = m.history[m.history.length - 1]
  if (!prev) return m
  return { ...m, ...snapshot(prev), history: m.history.slice(0, -1) }
}

export function finishMatch(m: Match): Match {
  return { ...m, finishedAt: Date.now() }
}

export function winner(m: Snapshot): TeamIndex | null {
  if (m.games[0] === m.games[1]) return null
  return m.games[0] > m.games[1] ? 0 : 1
}

export function isDoubles(m: Match): boolean {
  return m.teams.some((t) => t.players.length > 1)
}

export function teamLabel(t: Team): string {
  return t.name.trim() || t.players.join(' & ')
}

export function durationMs(m: Match, now = Date.now()): number {
  return Math.max(0, (m.finishedAt ?? now) - m.startedAt)
}

export function formatClock(ms: number): string {
  const total = Math.floor(ms / 1000)
  const h = Math.floor(total / 3600)
  const mm = Math.floor((total % 3600) / 60)
  const ss = total % 60
  const pad = (n: number) => n.toString().padStart(2, '0')
  return h > 0 ? `${h}:${pad(mm)}:${pad(ss)}` : `${pad(mm)}:${pad(ss)}`
}

export function formatDuration(ms: number): string {
  const minutes = Math.max(1, Math.round(ms / 60000))
  const h = Math.floor(minutes / 60)
  const mm = minutes % 60
  if (h === 0) return `${mm} min`
  return `${h}h ${mm.toString().padStart(2, '0')}m`
}

export function formatDate(ts: number): string {
  return new Date(ts).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
}
