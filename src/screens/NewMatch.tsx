import { useState } from 'react'
import type { Team } from '../types'
import { Button, Icon } from '../components/ui'

interface Props {
  onBack: () => void
  onStart: (teams: [Team, Team], goldenPoint: boolean) => void
}

interface Draft {
  name: string
  p1: string
  p2: string
}

const empty = (): Draft => ({ name: '', p1: '', p2: '' })

function toTeam(d: Draft, fallback: string): Team {
  const players = [d.p1.trim(), d.p2.trim()].filter(Boolean)
  return { name: d.name.trim() || (players.length ? '' : fallback), players }
}

export default function NewMatch({ onBack, onStart }: Props) {
  const [teams, setTeams] = useState<[Draft, Draft]>([empty(), empty()])
  const [golden, setGolden] = useState(false)

  const update = (i: 0 | 1, patch: Partial<Draft>) =>
    setTeams((t) => {
      const next: [Draft, Draft] = [{ ...t[0] }, { ...t[1] }]
      next[i] = { ...next[i], ...patch }
      return next
    })

  const ready = teams[0].p1.trim().length > 0 && teams[1].p1.trim().length > 0
  const isDoubles = teams.some((t) => t.p2.trim().length > 0)

  const start = () => {
    if (!ready) return
    onStart([toTeam(teams[0], 'Team A'), toTeam(teams[1], 'Team B')], golden)
  }

  return (
    <div className="screen new-match">
      <header className="topbar">
        <button className="icon-btn" onClick={onBack} aria-label="Back">
          <Icon.Back />
        </button>
        <div className="topbar-title">New match</div>
        <span className={`format-chip ${isDoubles ? 'doubles' : ''}`}>{isDoubles ? 'Doubles' : 'Singles'}</span>
      </header>

      <form
        className="form-body"
        onSubmit={(e) => {
          e.preventDefault()
          start()
        }}
      >
        <div className="form-scroll">
          <div className="team-cards">
            {([0, 1] as const).map((i) => (
              <div key={i} className={`team-card team-${i === 0 ? 'a' : 'b'}`} role="group" aria-labelledby={`team-legend-${i}`}>
                <div className="team-legend" id={`team-legend-${i}`}>
                  <span className={`dot ${i === 0 ? 'dot-a' : 'dot-b'}`} />
                  Team {i === 0 ? 'A' : 'B'}
                </div>
                <label className="field">
                  <span className="field-label">Team name</span>
                  <input
                    value={teams[i].name}
                    onChange={(e) => update(i, { name: e.target.value })}
                    placeholder="Optional — e.g. Smash Bros"
                    maxLength={28}
                    autoComplete="off"
                  />
                </label>
                <label className="field">
                  <span className="field-label">Player 1</span>
                  <input
                    value={teams[i].p1}
                    onChange={(e) => update(i, { p1: e.target.value })}
                    placeholder="Required"
                    maxLength={24}
                    autoComplete="off"
                    required
                  />
                </label>
                <label className="field">
                  <span className="field-label">Player 2</span>
                  <input
                    value={teams[i].p2}
                    onChange={(e) => update(i, { p2: e.target.value })}
                    placeholder="Leave empty for singles"
                    maxLength={24}
                    autoComplete="off"
                  />
                </label>
              </div>
            ))}
          </div>

          <div className="rule-card">
            <div className="rule-text">
              <div className="field-label">At deuce</div>
              <div className="rule-hint">{golden ? 'Next point wins the game.' : 'Win by two: advantage then game.'}</div>
            </div>
            <div className="segmented" role="radiogroup" aria-label="Deuce rule">
              <button type="button" role="radio" aria-checked={!golden} className={!golden ? 'on' : ''} onClick={() => setGolden(false)}>
                Advantage
              </button>
              <button type="button" role="radio" aria-checked={golden} className={golden ? 'on' : ''} onClick={() => setGolden(true)}>
                Golden point
              </button>
            </div>
          </div>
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
