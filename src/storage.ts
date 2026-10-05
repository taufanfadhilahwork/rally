import type { Match, RallyState, Session, Snapshot, Team } from './types'

const STATE = 'rally:state:v2'
const INSTALL_DISMISSED = 'rally:install-dismissed'

export function emptyState(): RallyState {
  return { version: 2, current: null, history: [], sessions: [], undoableMatchId: null }
}

function isTeam(value: unknown): value is Team {
  if (!value || typeof value !== 'object') return false
  const t = value as Team
  return (
    typeof t.name === 'string' &&
    Array.isArray(t.players) &&
    t.players.length >= 1 &&
    t.players.length <= 2 &&
    t.players.every((p) => typeof p === 'string') &&
    (t.playerIds === undefined ||
      (Array.isArray(t.playerIds) &&
        t.playerIds.length === t.players.length &&
        t.playerIds.every((id) => typeof id === 'string')))
  )
}

function isSnapshot(value: unknown): value is Snapshot {
  if (!value || typeof value !== 'object') return false
  const m = value as Snapshot
  return (
    Array.isArray(m.points) &&
    m.points.length === 2 &&
    m.points.every((n) => Number.isInteger(n) && n >= 0 && n <= 4) &&
    Array.isArray(m.games) &&
    m.games.length === 2 &&
    m.games.every((n) => Number.isSafeInteger(n) && n >= 0) &&
    (m.server === 0 || m.server === 1) &&
    Array.isArray(m.gameLog) &&
    m.gameLog.every((side) => side === 0 || side === 1)
  )
}

function isMatch(value: unknown): value is Match {
  if (!isSnapshot(value)) return false
  const m = value as Match
  return (
    typeof m.id === 'string' &&
    Array.isArray(m.teams) &&
    m.teams.length === 2 &&
    m.teams.every(isTeam) &&
    Array.isArray(m.history) &&
    m.history.every(isSnapshot) &&
    typeof m.goldenPoint === 'boolean' &&
    Number.isFinite(m.startedAt) &&
    (m.finishedAt === null || Number.isFinite(m.finishedAt)) &&
    (m.gamesTarget === undefined || (Number.isSafeInteger(m.gamesTarget) && m.gamesTarget > 0)) &&
    (m.servingOrder === undefined ||
      (Array.isArray(m.servingOrder) &&
        [2, 4].includes(m.servingOrder.length) &&
        m.servingOrder.every(
          (entry) =>
            entry &&
            (entry.team === 0 || entry.team === 1) &&
            Number.isInteger(entry.player) &&
            entry.player >= 0 &&
            entry.player < m.teams[entry.team].players.length,
        ))) &&
    (m.revisions === undefined ||
      (Array.isArray(m.revisions) &&
        m.revisions.every(
          (r) =>
            r &&
            Number.isFinite(r.changedAt) &&
            [r.before, r.after].every(
              (result) =>
                result &&
                Array.isArray(result.teams) &&
                result.teams.length === 2 &&
                result.teams.every(isTeam) &&
                Array.isArray(result.games) &&
                result.games.length === 2 &&
                result.games.every((n) => Number.isSafeInteger(n) && n >= 0),
            ),
        )))
  )
}

function isSession(value: unknown): value is Session {
  if (!value || typeof value !== 'object') return false
  const s = value as Session
  return (
    typeof s.id === 'string' &&
    typeof s.name === 'string' &&
    typeof s.location === 'string' &&
    Number.isSafeInteger(s.gamesTarget) &&
    s.gamesTarget > 0 &&
    (s.courtEndsAt === null || Number.isFinite(s.courtEndsAt)) &&
    typeof s.reminderDismissed === 'boolean' &&
    Number.isFinite(s.createdAt) &&
    (s.endedAt === null || Number.isFinite(s.endedAt)) &&
    Number.isSafeInteger(s.nextMatchNumber) &&
    s.nextMatchNumber > 0 &&
    typeof s.lastGoldenPoint === 'boolean' &&
    Array.isArray(s.players) &&
    s.players.every((p) => p && typeof p.id === 'string' && typeof p.name === 'string') &&
    new Set(s.players.map((p) => p.id)).size === s.players.length &&
    Array.isArray(s.matches) &&
    s.matches.every(isMatch)
  )
}

export function loadState(): { state: RallyState; error: string | null } {
  try {
    const raw = localStorage.getItem(STATE)
    if (raw) {
      const parsed = JSON.parse(raw) as RallyState
      if (
        parsed.version !== 2 ||
        !Array.isArray(parsed.sessions) ||
        !parsed.sessions.every(isSession) ||
        !Array.isArray(parsed.history) ||
        !parsed.history.every(isMatch) ||
        (parsed.current !== null && !isMatch(parsed.current)) ||
        (parsed.undoableMatchId !== undefined &&
          parsed.undoableMatchId !== null &&
          typeof parsed.undoableMatchId !== 'string') ||
        new Set(parsed.sessions.map((s) => s.id)).size !== parsed.sessions.length ||
        parsed.sessions.filter((s) => s.endedAt === null).length > 1 ||
        (parsed.current?.sessionId !== undefined &&
          !parsed.sessions.some((s) => s.id === parsed.current?.sessionId && s.endedAt === null))
      )
        throw new Error('Invalid saved data')
      return { state: { ...parsed, undoableMatchId: parsed.undoableMatchId ?? null }, error: null }
    }
    // Migration is read-only until the next successful save. Keep the old keys as a backup.
    const currentRaw = localStorage.getItem('rally:current')
    const historyRaw = localStorage.getItem('rally:history')
    const current: unknown = currentRaw ? JSON.parse(currentRaw) : null
    const history: unknown = historyRaw ? JSON.parse(historyRaw) : []
    if (
      (current !== null && !isMatch(current)) ||
      !Array.isArray(history) ||
      !history.every(isMatch)
    )
      throw new Error('Invalid legacy data')
    return { state: { ...emptyState(), current, history }, error: null }
  } catch {
    return {
      state: emptyState(),
      error: 'Saved data could not be read. Your existing browser data has not been overwritten.',
    }
  }
}

/** One atomic write keeps the live match, finished results and roster in sync. */
export function saveState(state: RallyState): string | null {
  try {
    localStorage.setItem(STATE, JSON.stringify(state))
    return null
  } catch {
    return 'Changes are only in memory. Browser storage is unavailable or full; keep this tab open and retry saving.'
  }
}

export function isInstallPromptDismissed(): boolean {
  try {
    return localStorage.getItem(INSTALL_DISMISSED) === 'true'
  } catch {
    return false
  }
}

export function dismissInstallPrompt() {
  try {
    localStorage.setItem(INSTALL_DISMISSED, 'true')
  } catch {
    /* Optional preference. */
  }
}
