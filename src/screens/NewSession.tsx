import { useState } from 'react'
import type { Session } from '../types'
import { createSession, validTarget } from '../sessions'
import { Button, Icon } from '../components/ui'

export default function NewSession({
  session,
  onBack,
  onCreate,
}: {
  session?: Session
  onBack: () => void
  onCreate: (session: Session) => void
}) {
  const [name, setName] = useState(session?.name ?? '')
  const [location, setLocation] = useState(session?.location ?? '')
  const [target, setTarget] = useState(String(session?.gamesTarget ?? 4))
  const [end, setEnd] = useState(
    session?.courtEndsAt
      ? new Date(session.courtEndsAt - new Date(session.courtEndsAt).getTimezoneOffset() * 60000)
          .toISOString()
          .slice(0, 16)
      : '',
  )
  const locked = !!session && session.nextMatchNumber > 1
  const ready =
    name.trim().length > 0 &&
    validTarget(Number(target)) &&
    (!end || Number.isFinite(new Date(end).getTime()))
  return (
    <div className="screen new-match">
      <header className="topbar">
        <button className="icon-btn" onClick={onBack} aria-label="Back">
          <Icon.Back />
        </button>
        <h1 className="topbar-title">{session ? 'Session settings' : 'Create session'}</h1>
      </header>
      <form
        className="form-body"
        onSubmit={(e) => {
          e.preventDefault()
          if (ready) {
            const courtEndsAt = end ? new Date(end).getTime() : null
            onCreate(
              session
                ? {
                    ...session,
                    name: name.trim(),
                    location: location.trim(),
                    gamesTarget: locked ? session.gamesTarget : Number(target),
                    courtEndsAt,
                    reminderDismissed:
                      courtEndsAt === session.courtEndsAt ? session.reminderDismissed : false,
                  }
                : createSession(name, location, Number(target), courtEndsAt),
            )
          }
        }}
      >
        <div className="form-scroll">
          <div className="team-card">
            <label className="field">
              <span className="field-label">Session name</span>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Sunday social tennis"
                maxLength={80}
                required
              />
            </label>
            <label className="field">
              <span className="field-label">Location · optional</span>
              <input
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="Court or venue"
                maxLength={120}
              />
            </label>
          </div>
          <div className="team-card">
            <span className="field-label">First to N games</span>
            <div
              className="target-presets segmented"
              role="group"
              aria-label="Games target presets"
            >
              {[4, 6, 8].map((n) => (
                <button
                  type="button"
                  disabled={locked}
                  key={n}
                  className={Number(target) === n ? 'on' : ''}
                  onClick={() => setTarget(String(n))}
                >
                  {n} games
                </button>
              ))}
            </div>
            <label className="field">
              <span className="field-label">Games to win</span>
              <input
                type="number"
                disabled={locked}
                inputMode="numeric"
                min="1"
                step="1"
                value={target}
                onChange={(e) => setTarget(e.target.value)}
                required
              />
            </label>
            <p className="rule-hint">
              First to the target wins, even by one game. The target stays fixed after the first
              match starts.
            </p>
          </div>
          <div className="team-card">
            <label className="field">
              <span className="field-label">Court end time · optional</span>
              <input type="datetime-local" value={end} onChange={(e) => setEnd(e.target.value)} />
            </label>
            <p className="rule-hint">
              Local time. A reminder banner appears when time is up; you can keep playing.
            </p>
          </div>
        </div>
        <div className="form-footer">
          <Button type="submit" className="btn-lg" disabled={!ready}>
            {session ? 'Save settings' : 'Create session & add players'}
          </Button>
        </div>
      </form>
    </div>
  )
}
