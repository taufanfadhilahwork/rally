import type { Match, Session, SessionPlayer, Team } from './types'
import { winner } from './scoring'

export function newId(): string {
  // LAN development may use HTTP, where randomUUID is unavailable.
  return (
    globalThis.crypto?.randomUUID?.() ??
    `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`
  )
}

export function validTarget(value: number): boolean {
  return Number.isSafeInteger(value) && value > 0
}

export function createSession(
  name: string,
  location: string,
  gamesTarget: number,
  courtEndsAt: number | null,
): Session {
  if (!name.trim() || !validTarget(gamesTarget))
    throw new Error('Enter a session name and a positive whole-number target.')
  return {
    id: newId(),
    name: name.trim(),
    location: location.trim(),
    gamesTarget,
    courtEndsAt,
    reminderDismissed: false,
    createdAt: Date.now(),
    endedAt: null,
    players: [],
    matches: [],
    nextMatchNumber: 1,
    lastGoldenPoint: false,
  }
}

export function addPlayers(session: Session, names: string[]): Session {
  const trimmed = names.map((name) => name.trim()).filter(Boolean)
  if (!trimmed.length) throw new Error('Enter at least one player name.')
  const known = new Set(session.players.map((p) => p.name.toLocaleLowerCase()))
  for (const name of trimmed) {
    const key = name.toLocaleLowerCase()
    if (known.has(key))
      throw new Error(`“${name}” is already in the roster. Use a distinguishable name or nickname.`)
    known.add(key)
  }
  return {
    ...session,
    players: [...session.players, ...trimmed.map((name) => ({ id: newId(), name }))],
  }
}

export interface Standing extends SessionPlayer {
  played: number
  wins: number
  losses: number
  gamesWon: number
  gamesLost: number
  difference: number
  rank: number | null
}

export function standings(session: Session): Standing[] {
  const rows = new Map<string, Standing>(
    session.players.map((p) => [
      p.id,
      {
        ...p,
        played: 0,
        wins: 0,
        losses: 0,
        gamesWon: 0,
        gamesLost: 0,
        difference: 0,
        rank: null,
      },
    ]),
  )
  for (const m of session.matches) {
    if (m.finishedAt === null) continue
    const win = winner(m)
    m.teams.forEach((team, side) => {
      for (const id of team.playerIds ?? []) {
        const row = rows.get(id)
        if (!row) continue
        row.played++
        if (win === side) row.wins++
        else if (win !== null) row.losses++
        row.gamesWon += m.games[side]
        row.gamesLost += m.games[side === 0 ? 1 : 0]
        row.difference = row.gamesWon - row.gamesLost
      }
    })
  }
  const sorted = [...rows.values()].sort(
    (a, b) =>
      Number(b.played > 0) - Number(a.played > 0) ||
      b.wins - a.wins ||
      b.difference - a.difference ||
      a.name.localeCompare(b.name),
  )
  sorted.forEach((row, index) => {
    if (!row.played) return
    const prev = sorted[index - 1]
    row.rank =
      prev && prev.wins === row.wins && prev.difference === row.difference ? prev.rank : index + 1
  })
  return sorted
}

export function participationCounts(session: Session): Map<string, number> {
  return new Map(standings(session).map((p) => [p.id, p.played]))
}

export function makeTeams(session: Session, ids: string[], names: [string, string]): [Team, Team] {
  if (ids.length !== 4 || new Set(ids).size !== 4) throw new Error('Choose four distinct players.')
  const players = ids.map((id) => session.players.find((p) => p.id === id))
  if (players.some((p) => !p)) throw new Error('Choose players from this session’s roster.')
  return ([0, 1] as const).map((side) => ({
    name: names[side].trim(),
    players: players.slice(side * 2, side * 2 + 2).map((p) => p!.name),
    playerIds: ids.slice(side * 2, side * 2 + 2),
  })) as [Team, Team]
}

export function correctResult(
  session: Session,
  match: Match,
  teams: [Team, Team],
  games: [number, number],
): Match {
  if (match.finishedAt === null) throw new Error('Only completed matches can be corrected.')
  if (match.sessionId !== session.id) throw new Error('This result belongs to another session.')
  const ids = teams.flatMap((t) => t.playerIds ?? [])
  makeTeams(session, ids, [teams[0].name, teams[1].name])
  if (teams.some((t) => t.playerIds?.length !== 2)) throw new Error('Each team needs two players.')
  if (
    !games.every((n) => Number.isSafeInteger(n) && n >= 0) ||
    Math.max(...games) !== match.gamesTarget ||
    Math.min(...games) >= match.gamesTarget!
  ) {
    throw new Error(`One team must have ${match.gamesTarget} games and the other must have fewer.`)
  }
  // Keep scoring snapshots and the original game log intact. Revisions hold the effective result.
  const canonicalTeams = makeTeams(session, ids, [teams[0].name, teams[1].name])
  return {
    ...match,
    teams: canonicalTeams,
    games: [...games],
    revisions: [
      ...(match.revisions ?? []),
      {
        changedAt: Date.now(),
        before: { teams: structuredClone(match.teams), games: [...match.games] },
        after: { teams: structuredClone(canonicalTeams), games: [...games] },
      },
    ],
  }
}
