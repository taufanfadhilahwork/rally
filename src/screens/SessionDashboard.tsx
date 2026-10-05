import { useState } from 'react'
import type { Match, Session } from '../types'
import { durationMs, formatDate, formatDuration, winner } from '../scoring'
import { standings } from '../sessions'
import { Button, Icon, Sheet } from '../components/ui'

interface Props {
  session: Session
  current: Match | null
  otherMatchActive: boolean
  onHome: () => void
  onNew: () => void
  onResume: () => void
  onAddPlayers: () => void
  onSettings: () => void
  onEnd: () => void
  onReopen: () => void
  onView: (match: Match) => void
  onEdit: (match: Match) => void
}

export default function SessionDashboard({
  session,
  current,
  otherMatchActive,
  onHome,
  onNew,
  onResume,
  onAddPlayers,
  onSettings,
  onEnd,
  onReopen,
  onView,
  onEdit,
}: Props) {
  const [tab, setTab] = useState<'matches' | 'standings' | 'players'>(
    session.endedAt ? 'standings' : 'matches',
  )
  const [query, setQuery] = useState('')
  const [confirm, setConfirm] = useState(false)
  const rows = standings(session)
  const active = session.endedAt === null
  return (
    <div className="screen session-dashboard">
      <header className="topbar">
        <button className="icon-btn" onClick={onHome} aria-label="Home">
          <Icon.Back />
        </button>
        <h1 className="topbar-title">{session.name}</h1>
        <span className="format-chip">{active ? 'Session' : 'Finished'}</span>
      </header>
      <div className="session-body">
        <div className="session-summary team-card">
          <div className="hero-kicker">{active ? 'Court side' : 'Session summary'}</div>
          <p>
            {session.location || 'Social tennis'} · First to {session.gamesTarget} games
          </p>
          <p className="rule-hint">
            {formatDate(session.createdAt)} · {session.players.length} players ·{' '}
            {session.matches.length} completed {session.matches.length === 1 ? 'match' : 'matches'}
            {session.courtEndsAt !== null &&
              ` · Court ends ${new Date(session.courtEndsAt).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' })}`}
          </p>
          <div className="session-actions">
            {active ? (
              <>
                <Button
                  onClick={current ? onResume : onNew}
                  disabled={otherMatchActive || (!current && session.players.length < 4)}
                >
                  {current ? 'Resume match' : 'Create match'}
                </Button>
                <Button variant="secondary" onClick={onAddPlayers}>
                  <Icon.Plus /> Add players
                </Button>
                <Button variant="ghost" onClick={onSettings}>
                  Session settings
                </Button>
                <Button
                  variant="ghost"
                  onClick={() => setConfirm(true)}
                  disabled={!!current || otherMatchActive}
                >
                  End session
                </Button>
              </>
            ) : (
              <Button variant="secondary" onClick={onReopen}>
                Reopen session
              </Button>
            )}
          </div>
          {active && session.players.length < 4 && (
            <p className="rule-hint">
              Add at least four players to start doubles. Your roster has no player limit.
            </p>
          )}
          {otherMatchActive && (
            <p className="rule-hint">
              A quick match is in progress. Return home to resume or finish it before starting
              another match or ending this session.
            </p>
          )}
          {current && (
            <p className="rule-hint">
              Match {current.matchNumber}: {current.teams[0].players.join(' & ')} vs{' '}
              {current.teams[1].players.join(' & ')} · {current.games[0]}–{current.games[1]}.
              Complete or discard it before ending the session.
            </p>
          )}
        </div>
        <div className="session-tabs segmented" role="tablist" aria-label="Session information">
          {(['matches', 'standings', 'players'] as const).map((value) => (
            <button
              key={value}
              id={`tab-${value}`}
              role="tab"
              tabIndex={tab === value ? 0 : -1}
              aria-selected={tab === value}
              aria-controls={`panel-${value}`}
              className={tab === value ? 'on' : ''}
              onClick={() => setTab(value)}
              onKeyDown={(e) => {
                const tabs = ['matches', 'standings', 'players'] as const
                const index = tabs.indexOf(value)
                const next =
                  e.key === 'ArrowRight'
                    ? tabs[(index + 1) % 3]
                    : e.key === 'ArrowLeft'
                      ? tabs[(index + 2) % 3]
                      : e.key === 'Home'
                        ? tabs[0]
                        : e.key === 'End'
                          ? tabs[2]
                          : null
                if (next) {
                  e.preventDefault()
                  setTab(next)
                  document.getElementById(`tab-${next}`)?.focus()
                }
              }}
            >
              {value === 'matches'
                ? 'Match history'
                : value === 'standings'
                  ? 'Leaderboard'
                  : `Players (${session.players.length})`}
            </button>
          ))}
        </div>
        <section role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`}>
          {tab === 'matches' && (
            <>
              <p className="rule-hint section-note">
                All players and final scores, ready to enter manually into Reclub.
              </p>
              {session.matches.length === 0 ? (
                <div className="empty">
                  No completed matches yet. Choose four players from the roster to begin.
                </div>
              ) : (
                <ol className="session-matches">
                  {[...session.matches]
                    .sort((a, b) => (a.matchNumber ?? 0) - (b.matchNumber ?? 0))
                    .map((m) => {
                      const win = winner(m)
                      return (
                        <li className="team-card history-card" key={m.id}>
                          <div className="history-heading">
                            <strong>Match {m.matchNumber}</strong>
                            <span className="muted">
                              {m.revisions?.length ? 'Edited · ' : ''}
                              {new Date(m.finishedAt!).toLocaleString([], {
                                dateStyle: 'medium',
                                timeStyle: 'short',
                              })}{' '}
                              · {formatDuration(durationMs(m))}
                            </span>
                          </div>
                          {m.teams.map((t, side) => (
                            <div
                              key={side}
                              className={`history-team ${win === side ? 'history-winner' : ''}`}
                            >
                              <div>
                                <span className={`dot dot-${side === 0 ? 'a' : 'b'}`} />
                                {t.name && <strong className="history-team-name">{t.name}</strong>}
                                <span>{t.players.join(' & ')}</span>
                                {win === side && <span className="winner-label">Winner</span>}
                              </div>
                              <strong className={side === 0 ? 'team-a-text' : 'team-b-text'}>
                                {m.games[side]}
                              </strong>
                            </div>
                          ))}
                          <div className="history-footer">
                            <span className="rule-hint">
                              {m.goldenPoint ? 'Golden point' : 'Advantage'} · First to{' '}
                              {m.gamesTarget}
                            </span>
                            <div className="session-actions">
                              <Button
                                variant="secondary"
                                className="compact-btn"
                                onClick={() => onView(m)}
                              >
                                View &amp; share
                              </Button>
                              <Button
                                variant="ghost"
                                className="compact-btn"
                                onClick={() => onEdit(m)}
                              >
                                Correct result
                              </Button>
                            </div>
                          </div>
                          {!!m.revisions?.length && (
                            <details className="revision-history">
                              <summary>Original result &amp; corrections</summary>
                              <p>
                                Original: {m.revisions[0].before.teams[0].players.join(' & ')}{' '}
                                {m.revisions[0].before.games[0]} – {m.revisions[0].before.games[1]}{' '}
                                {m.revisions[0].before.teams[1].players.join(' & ')}
                              </p>
                              {m.revisions.map((r, i) => (
                                <p key={i}>
                                  {new Date(r.changedAt).toLocaleString()}:{' '}
                                  {r.after.teams[0].players.join(' & ')} {r.after.games[0]} –{' '}
                                  {r.after.games[1]} {r.after.teams[1].players.join(' & ')}
                                </p>
                              ))}
                            </details>
                          )}
                        </li>
                      )
                    })}
                </ol>
              )}
            </>
          )}
          {tab === 'standings' && (
            <>
              <p className="rule-hint section-note">
                Ranked by match wins, then game difference. Total wins reward participation.
              </p>
              <div className="table-scroll">
                <table className="leaderboard">
                  <thead>
                    <tr>
                      <th>Rank</th>
                      <th>Player</th>
                      <th>Played</th>
                      <th>Wins</th>
                      <th>Losses</th>
                      <th>Games won</th>
                      <th>Games lost</th>
                      <th>Diff</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((p) => (
                      <tr key={p.id}>
                        <td>{p.rank ?? '—'}</td>
                        <th scope="row">
                          {p.name}
                          {!p.played && <small>Unranked</small>}
                        </th>
                        <td>{p.played}</td>
                        <td>{p.wins}</td>
                        <td>{p.losses}</td>
                        <td>{p.gamesWon}</td>
                        <td>{p.gamesLost}</td>
                        <td>
                          {p.difference > 0 ? '+' : ''}
                          {p.difference}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {!rows.length && (
                <div className="empty">Add players to build your session leaderboard.</div>
              )}
            </>
          )}
          {tab === 'players' && (
            <>
              <label className="field roster-search">
                <span className="field-label">Search roster</span>
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search players…"
                />
              </label>
              <ul className="roster-list">
                {[...rows]
                  .sort((a, b) => a.name.localeCompare(b.name))
                  .filter((p) => p.name.toLocaleLowerCase().includes(query.toLocaleLowerCase()))
                  .map((p) => (
                    <li key={p.id}>
                      <strong>{p.name}</strong>
                      <span>
                        {p.played} {p.played === 1 ? 'game' : 'games'}
                      </span>
                    </li>
                  ))}
              </ul>
              <p className="rule-hint">
                Counts show completed matches in this session. Add players at any time while the
                session is active.
              </p>
            </>
          )}
        </section>
      </div>
      <Sheet open={confirm} onClose={() => setConfirm(false)}>
        <h2 className="sheet-title">End this session?</h2>
        <p className="sheet-sub">
          Your leaderboard and all {session.matches.length} match results stay available. You can
          correct results or reopen the session later.
        </p>
        <div className="sheet-actions">
          <Button
            onClick={() => {
              setConfirm(false)
              setTab('standings')
              onEnd()
            }}
          >
            End session &amp; see summary
          </Button>
          <Button variant="secondary" onClick={() => setConfirm(false)}>
            Keep session open
          </Button>
        </div>
      </Sheet>
    </div>
  )
}
