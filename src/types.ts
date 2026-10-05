export type TeamIndex = 0 | 1

export interface Team {
  /** Optional display name. When empty, the players' names are used. */
  name: string
  /** One player = singles, two players = doubles. */
  players: string[]
  playerIds?: string[]
}

export interface Snapshot {
  points: [number, number]
  games: [number, number]
  server: TeamIndex
  gameLog: TeamIndex[]
}

export interface Match extends Snapshot {
  id: string
  teams: [Team, Team]
  /** true = golden point at deuce, false = advantage rule */
  goldenPoint: boolean
  history: Snapshot[]
  startedAt: number
  finishedAt: number | null
  sessionId?: string
  matchNumber?: number
  gamesTarget?: number
  /** Immutable rotation; team 0 always opens service for new matches. */
  servingOrder?: { team: TeamIndex; player: number }[]
  revisions?: ResultRevision[]
}

export interface ResultRevision {
  changedAt: number
  before: { teams: [Team, Team]; games: [number, number] }
  after: { teams: [Team, Team]; games: [number, number] }
}

export interface SessionPlayer {
  id: string
  name: string
}

export interface Session {
  id: string
  name: string
  location: string
  gamesTarget: number
  courtEndsAt: number | null
  reminderDismissed: boolean
  createdAt: number
  endedAt: number | null
  players: SessionPlayer[]
  matches: Match[]
  nextMatchNumber: number
  lastGoldenPoint: boolean
}

export interface RallyState {
  version: 2
  current: Match | null
  history: Match[]
  sessions: Session[]
  undoableMatchId: string | null
}
