import type { Match } from '../types'
import { durationMs, formatDate, formatDuration, teamLabel, winner } from '../scoring'
import { Button, Icon, Wordmark } from '../components/ui'

interface Props {
  ongoing: Match | null
  history: Match[]
  onNew: () => void
  onResume: () => void
  onView: (m: Match) => void
}

export default function Home({ ongoing, history, onNew, onResume, onView }: Props) {
  return (
    <div className="screen home">
      <header className="home-header">
        <Wordmark />
        <span className="tagline">Tennis scoreboard</span>
      </header>

      <div className="home-body">
        <section className="home-hero">
          <div className="hero-card">
            <div className="hero-kicker">Court side</div>
            <h1 className="hero-title">
              Keep the score.
              <br />
              Share the win.
            </h1>
            <p className="hero-sub">Points, games and match time — then a story-ready result card.</p>
            <Button onClick={onNew} className="btn-lg">
              <Icon.Plus /> New match
            </Button>
          </div>

          {ongoing && (
            <button className="ongoing-card" onClick={onResume}>
              <div>
                <div className="ongoing-kicker">
                  <span className="live-dot" /> Match in progress
                </div>
                <div className="ongoing-title">
                  {teamLabel(ongoing.teams[0])} <span className="muted">vs</span> {teamLabel(ongoing.teams[1])}
                </div>
                <div className="ongoing-score">
                  {ongoing.games[0]} – {ongoing.games[1]} <span className="muted">games</span>
                </div>
              </div>
              <span className="ongoing-cta">
                Resume <Icon.Chevron />
              </span>
            </button>
          )}
        </section>

        <section className="home-recent">
          <h2 className="section-title">Recent matches</h2>
          {history.length === 0 ? (
            <div className="empty">No matches yet. Your finished matches will show up here.</div>
          ) : (
            <ul className="match-list">
              {history.map((m) => {
                const win = winner(m)
                return (
                  <li key={m.id}>
                    <button className="match-row" onClick={() => onView(m)}>
                      <div className="match-row-main">
                        <div className={`match-row-team ${win === 0 ? 'won' : ''}`}>
                          <span className="dot dot-a" />
                          {teamLabel(m.teams[0])}
                        </div>
                        <div className={`match-row-team ${win === 1 ? 'won' : ''}`}>
                          <span className="dot dot-b" />
                          {teamLabel(m.teams[1])}
                        </div>
                      </div>
                      <div className="match-row-score">
                        <span className={win === 0 ? 'won' : ''}>{m.games[0]}</span>
                        <span className={win === 1 ? 'won' : ''}>{m.games[1]}</span>
                      </div>
                      <div className="match-row-meta">
                        <span>{formatDate(m.finishedAt ?? m.startedAt)}</span>
                        <span>{formatDuration(durationMs(m))}</span>
                      </div>
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
        </section>
      </div>
    </div>
  )
}
