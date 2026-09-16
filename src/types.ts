export type TeamIndex = 0 | 1

export interface Team {
  /** Optional display name. When empty, the players' names are used. */
  name: string
  /** One player = singles, two players = doubles. */
  players: string[]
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
}
