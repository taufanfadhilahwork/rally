import { useState } from 'react'
import type { Match, Session } from '../types'
import { correctResult, makeTeams, participationCounts } from '../sessions'
import { Button, Icon, Sheet } from '../components/ui'
import PlayerPicker from '../components/PlayerPicker'

export default function EditResult({
  session,
  match,
  onBack,
  onSave,
}: {
  session: Session
  match: Match
  onBack: () => void
  onSave: (match: Match) => void
}) {
  const [ids, setIds] = useState(match.teams.flatMap((t) => t.playerIds ?? []))
  const [names, setNames] = useState<[string, string]>([match.teams[0].name, match.teams[1].name])
  const [scores, setScores] = useState<[string, string]>(
    match.games.map(String) as [string, string],
  )
  const [preview, setPreview] = useState<Match | null>(null)
  const [error, setError] = useState<string | null>(null)
  const counts = participationCounts(session)
  return (
    <div className="screen new-match">
      <header className="topbar">
        <button className="icon-btn" onClick={onBack} aria-label="Back">
          <Icon.Back />
        </button>
        <h1 className="topbar-title">Correct match {match.matchNumber}</h1>
      </header>
      <form
        className="form-body"
        onSubmit={(e) => {
          e.preventDefault()
          try {
            if (scores.some((s) => s.trim() === '')) throw new Error('Enter both final scores.')
            const teams = makeTeams(session, ids, names)
            const games = scores.map(Number) as [number, number]
            if (JSON.stringify([teams, games]) === JSON.stringify([match.teams, match.games]))
              throw new Error('No changes to save.')
            setPreview(correctResult(session, match, teams, games))
            setError(null)
          } catch (err) {
            setError(err instanceof Error ? err.message : 'Check the correction.')
          }
        }}
      >
        <div className="form-scroll">
          <p className="rule-hint">
            Original entries are retained. Corrections update the leaderboard and participation
            counts.
          </p>
          <div className="team-cards">
            {([0, 1] as const).map((side) => (
              <div className={`team-card team-${side === 0 ? 'a' : 'b'}`} key={side}>
                <div className="team-legend">Team {side === 0 ? 'A' : 'B'}</div>
                <label className="field">
                  <span className="field-label">Team name · optional</span>
                  <input
                    value={names[side]}
                    maxLength={28}
                    onChange={(e) =>
                      setNames((prev) =>
                        side === 0 ? [e.target.value, prev[1]] : [prev[0], e.target.value],
                      )
                    }
                  />
                </label>
                {[0, 1].map((player) => (
                  <PlayerPicker
                    key={player}
                    label={`Team ${side === 0 ? 'A' : 'B'} · Player ${player + 1}`}
                    players={session.players}
                    counts={counts}
                    selected={ids}
                    value={ids[side * 2 + player]}
                    onChange={(value) =>
                      setIds((prev) =>
                        prev.map((id, index) => (index === side * 2 + player ? value : id)),
                      )
                    }
                  />
                ))}
                <label className="field">
                  <span className="field-label">Final games</span>
                  <input
                    type="number"
                    min="0"
                    max={match.gamesTarget}
                    step="1"
                    value={scores[side]}
                    required
                    onChange={(e) =>
                      setScores((prev) =>
                        side === 0 ? [e.target.value, prev[1]] : [prev[0], e.target.value],
                      )
                    }
                  />
                </label>
              </div>
            ))}
          </div>
          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
          <p className="rule-hint">
            One team must have {match.gamesTarget} games; the other must have fewer.
          </p>
        </div>
        <div className="form-footer">
          <Button type="submit">Review correction</Button>
        </div>
      </form>
      <Sheet open={!!preview} onClose={() => setPreview(null)}>
        {preview && (
          <>
            <h2 className="sheet-title">Save this correction?</h2>
            <div className="correction-preview">
              {preview.teams.map((t, i) => (
                <p key={i}>
                  <strong>{t.players.join(' & ')}</strong>
                  <span>{preview.games[i]} games</span>
                </p>
              ))}
              <p className="rule-hint">
                Previously: {match.teams[0].players.join(' & ')} {match.games[0]} – {match.games[1]}{' '}
                {match.teams[1].players.join(' & ')}
              </p>
            </div>
            <div className="sheet-actions">
              <Button onClick={() => onSave(preview)}>Save correction</Button>
              <Button variant="secondary" onClick={() => setPreview(null)}>
                Keep editing
              </Button>
            </div>
          </>
        )}
      </Sheet>
    </div>
  )
}
