import { useState } from 'react'
import type { Match, Session, Team, TeamIndex } from '../types'
import { createMatch } from '../scoring'
import { makeTeams, participationCounts } from '../sessions'
import { Button, Icon } from '../components/ui'
import PlayerPicker from '../components/PlayerPicker'

interface Props {
  session?: Session
  onBack: () => void
  onStart: (match: Match) => void
  onAddPlayers?: () => void
}

export default function NewMatch({ session, onBack, onStart, onAddPlayers }: Props) {
  const [names, setNames] = useState<[string, string]>(['', ''])
  const [players, setPlayers] = useState(['', '', '', ''])
  const [golden, setGolden] = useState(session?.lastGoldenPoint ?? false)
  const [opening, setOpening] = useState<TeamIndex>(0)
  const [starters, setStarters] = useState<[number, number]>([0, 0])
  const doubles = !!session || !!players[1].trim() || !!players[3].trim()
  const required = doubles ? [0, 1, 2, 3] : [0, 2]
  const normalized = required.map((i) => players[i].trim())
  const ready =
    normalized.every(Boolean) &&
    new Set(normalized.map((p) => p.toLocaleLowerCase())).size === normalized.length
  const counts = session ? participationCounts(session) : new Map<string, number>()
  const playerName = (slot: number) =>
    session
      ? (session.players.find((p) => p.id === players[slot])?.name ?? 'Choose a player')
      : players[slot].trim() || 'Choose a player'
  const update = (slot: number, value: string) =>
    setPlayers((prev) => prev.map((p, i) => (i === slot ? value : p)))
  const rotation = doubles
    ? [
        opening * 2 + starters[opening],
        (1 - opening) * 2 + starters[1 - opening],
        opening * 2 + 1 - starters[opening],
        (1 - opening) * 2 + 1 - starters[1 - opening],
      ]
    : [opening * 2, (1 - opening) * 2]
  const start = () => {
    if (!ready) return
    const teams: [Team, Team] = session
      ? makeTeams(session, players, names)
      : [
          {
            name: names[0].trim(),
            players: players
              .slice(0, 2)
              .map((p) => p.trim())
              .filter(Boolean),
          },
          {
            name: names[1].trim(),
            players: players
              .slice(2, 4)
              .map((p) => p.trim())
              .filter(Boolean),
          },
        ]
    onStart(
      createMatch(teams, golden, {
        openingTeam: opening,
        firstServers: doubles ? starters : [0, 0],
        sessionId: session?.id,
        matchNumber: session?.nextMatchNumber,
        gamesTarget: session?.gamesTarget,
      }),
    )
  }
  return (
    <div className="screen new-match">
      <header className="topbar">
        <button className="icon-btn" onClick={onBack} aria-label="Back">
          <Icon.Back />
        </button>
        <h1 className="topbar-title">
          {session ? `Match ${session.nextMatchNumber}` : 'Quick match'}
        </h1>
        {session && (
          <button className="btn btn-secondary compact-btn" onClick={onAddPlayers}>
            <Icon.Plus /> Players
          </button>
        )}
        <span className={`format-chip ${doubles ? 'doubles' : ''}`}>
          {doubles ? 'Doubles' : 'Singles'}
        </span>
      </header>
      <form
        className="form-body"
        onSubmit={(e) => {
          e.preventDefault()
          start()
        }}
      >
        <div className="form-scroll">
          {session && (
            <p className="rule-hint">
              {session.name} · First to {session.gamesTarget} games. Counts show completed matches
              in this session.
            </p>
          )}
          <div className="team-cards">
            {([0, 1] as const).map((side) => (
              <div
                key={side}
                className={`team-card team-${side === 0 ? 'a' : 'b'}`}
                role="group"
                aria-labelledby={`team-${side}`}
              >
                <div className="team-legend" id={`team-${side}`}>
                  <span className={`dot dot-${side === 0 ? 'a' : 'b'}`} />
                  Team {side === 0 ? 'A' : 'B'}
                </div>
                <label className="field">
                  <span className="field-label">Team name · optional</span>
                  <input
                    value={names[side]}
                    onChange={(e) =>
                      setNames((prev) =>
                        side === 0 ? [e.target.value, prev[1]] : [prev[0], e.target.value],
                      )
                    }
                    maxLength={28}
                    placeholder="e.g. Smash Bros"
                  />
                </label>
                {[0, 1].map((player) =>
                  session ? (
                    <PlayerPicker
                      key={player}
                      label={`Team ${side === 0 ? 'A' : 'B'} · Player ${player + 1}`}
                      players={session.players}
                      counts={counts}
                      value={players[side * 2 + player]}
                      selected={players}
                      onChange={(value) => update(side * 2 + player, value)}
                    />
                  ) : (
                    <label className="field" key={player}>
                      <span className="field-label">Player {player + 1}</span>
                      <input
                        value={players[side * 2 + player]}
                        onChange={(e) => update(side * 2 + player, e.target.value)}
                        required={player === 0 || doubles}
                        maxLength={24}
                        placeholder={['Bowo', 'Ian', 'Edy', 'Oki'][side * 2 + player]}
                      />
                      {player === 1 && <span className="rule-hint">Leave empty for singles.</span>}
                    </label>
                  ),
                )}
                <label className="field">
                  <span className="field-label">First server for this team</span>
                  <select
                    value={doubles ? starters[side] : 0}
                    onChange={(e) =>
                      setStarters((prev) =>
                        side === 0
                          ? [Number(e.target.value), prev[1]]
                          : [prev[0], Number(e.target.value)],
                      )
                    }
                  >
                    {(doubles ? [0, 1] : [0]).map((p) => (
                      <option key={p} value={p}>
                        {playerName(side * 2 + p)}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            ))}
          </div>
          <div className="rule-card">
            <div>
              <div className="field-label">At deuce</div>
              <div className="rule-hint">
                {golden ? 'Next point wins the game.' : 'Win by two: advantage then game.'}
              </div>
            </div>
            <div className="segmented" role="radiogroup" aria-label="Deuce rule">
              {[false, true].map((value) => (
                <button
                  key={String(value)}
                  type="button"
                  role="radio"
                  aria-checked={golden === value}
                  className={golden === value ? 'on' : ''}
                  onClick={() => setGolden(value)}
                >
                  {value ? 'Golden point' : 'Advantage'}
                </button>
              ))}
            </div>
          </div>
          <div className="team-card">
            <div className="field-label">Opening serve</div>
            <div className="segmented" role="radiogroup" aria-label="Opening serving team">
              {([0, 1] as const).map((side) => (
                <button
                  key={side}
                  type="button"
                  role="radio"
                  aria-checked={opening === side}
                  className={opening === side ? 'on' : ''}
                  onClick={() => setOpening(side)}
                >
                  Team {side === 0 ? 'A' : 'B'}
                </button>
              ))}
            </div>
            <p className="rule-hint">Opening team appears left on desktop and top on mobile.</p>
            <p className="serve-preview">{rotation.map((slot) => playerName(slot)).join(' → ')}</p>
          </div>
          {!session && doubles && (!players[1].trim() || !players[3].trim()) && (
            <p className="rule-hint">Doubles needs two players on each team.</p>
          )}
        </div>
        <div className="form-footer">
          <Button type="submit" className="btn-lg" disabled={!ready}>
            Start match
          </Button>
        </div>
      </form>
    </div>
  )
}
