import { useEffect, useRef, useState, type SetStateAction } from 'react'
import type { Match, RallyState, Session } from './types'
import { finishMatch, undo } from './scoring'
import { addPlayers } from './sessions'
import { loadState, saveState } from './storage'
import { Button, Sheet } from './components/ui'
import RosterForm from './components/RosterForm'
import Home from './screens/Home'
import NewSession from './screens/NewSession'
import SessionDashboard from './screens/SessionDashboard'
import NewMatch from './screens/NewMatch'
import Scoreboard from './screens/Scoreboard'
import Result from './screens/Result'
import EditResult from './screens/EditResult'

type Screen = 'home' | 'new-session' | 'session' | 'settings' | 'new' | 'play' | 'result' | 'edit'

export default function App() {
  const [initial] = useState(loadState)
  const [data, setData] = useState(initial.state)
  const latestData = useRef(initial.state)
  const [storageError, setStorageError] = useState(initial.error)
  const [readBlocked, setReadBlocked] = useState(initial.error !== null)
  const [sessionId, setSessionId] = useState<string | null>(() =>
    initial.state.current
      ? (initial.state.current.sessionId ?? null)
      : (initial.state.sessions.find((s) => s.endedAt === null)?.id ?? null),
  )
  const [screen, setScreen] = useState<Screen>(() =>
    initial.state.current
      ? 'play'
      : initial.state.sessions.some((s) => s.endedAt === null)
        ? 'session'
        : 'home',
  )
  const [viewingId, setViewingId] = useState<string | null>(null)
  const [rosterOpen, setRosterOpen] = useState(false)
  const [now, setNow] = useState(Date.now)
  const session = data.sessions.find((s) => s.id === sessionId)
  const viewing =
    session?.matches.find((m) => m.id === viewingId) ?? data.history.find((m) => m.id === viewingId)
  const active = data.sessions.find((s) => s.endedAt === null)
  const reminder =
    active && active.courtEndsAt !== null && now >= active.courtEndsAt && !active.reminderDismissed

  // Save in the event handler before navigating. The ref also preserves sequential
  // updates within a single batched React event without side effects in an updater.
  const updateData = (action: SetStateAction<RallyState>) => {
    const next = typeof action === 'function' ? action(latestData.current) : action
    latestData.current = next
    setData(next)
    if (!readBlocked) setStorageError(saveState(next))
  }

  useEffect(() => {
    const tick = () => setNow(Date.now())
    const id = window.setInterval(tick, 1000)
    document.addEventListener('visibilitychange', tick)
    window.addEventListener('focus', tick)
    return () => {
      window.clearInterval(id)
      document.removeEventListener('visibilitychange', tick)
      window.removeEventListener('focus', tick)
    }
  }, [])

  const replaceSession = (updated: Session) =>
    updateData((prev) => ({
      ...prev,
      sessions: prev.sessions.map((s) => (s.id === updated.id ? updated : s)),
    }))
  const dashboard = () => setScreen(session ? 'session' : 'home')
  const openSession = (s: Session) => {
    setSessionId(s.id)
    setScreen('session')
  }
  const quickMatch = () => {
    if (data.current) {
      setSessionId(data.current.sessionId ?? null)
      setScreen('play')
      return
    }
    setSessionId(null)
    setScreen('new')
  }
  const start = (m: Match) => {
    if (data.current) return
    updateData((prev) => ({
      ...prev,
      current: m,
      undoableMatchId: null,
      sessions: prev.sessions.map((s) =>
        s.id === m.sessionId
          ? { ...s, nextMatchNumber: s.nextMatchNumber + 1, lastGoldenPoint: m.goldenPoint }
          : s,
      ),
    }))
    setSessionId(m.sessionId ?? null)
    setScreen('play')
  }
  const finish = (m: Match) => {
    const done = m.finishedAt !== null ? m : finishMatch(m)
    updateData((prev) => ({
      ...prev,
      current: null,
      undoableMatchId: done.sessionId ? done.id : null,
      history: done.sessionId
        ? prev.history
        : [done, ...prev.history.filter((x) => x.id !== done.id)].slice(0, 30),
      sessions: prev.sessions.map((s) =>
        s.id === done.sessionId
          ? { ...s, matches: [...s.matches.filter((x) => x.id !== done.id), done] }
          : s,
      ),
    }))
    setViewingId(done.id)
    setSessionId(done.sessionId ?? null)
    setScreen('result')
  }
  const canUndoResult =
    !!viewing &&
    !!session &&
    session.endedAt === null &&
    !data.current &&
    data.undoableMatchId === viewing.id &&
    !viewing.revisions?.length &&
    viewing.history.length > 0
  const undoResult = () => {
    if (!viewing || !canUndoResult) return
    const resumed = undo(viewing)
    updateData((prev) => ({
      ...prev,
      current: resumed,
      undoableMatchId: null,
      sessions: prev.sessions.map((s) =>
        s.id === resumed.sessionId
          ? { ...s, matches: s.matches.filter((m) => m.id !== resumed.id) }
          : s,
      ),
    }))
    setScreen('play')
  }
  const discard = () => {
    updateData((prev) => ({ ...prev, current: null }))
    dashboard()
  }
  const retry = () => {
    if (readBlocked) {
      const loaded = loadState()
      if (loaded.error) {
        setStorageError(loaded.error)
        return
      }
      if (
        data !== initial.state &&
        !window.confirm(
          'Loading saved data will replace the new changes currently held only in memory. Continue?',
        )
      )
        return
      setReadBlocked(false)
      updateData(loaded.state)
      setStorageError(null)
      setSessionId(
        loaded.state.current
          ? (loaded.state.current.sessionId ?? null)
          : (loaded.state.sessions.find((s) => s.endedAt === null)?.id ?? null),
      )
      setScreen(
        loaded.state.current
          ? 'play'
          : loaded.state.sessions.some((s) => s.endedAt === null)
            ? 'session'
            : 'home',
      )
    } else setStorageError(saveState(data))
  }

  return (
    <div className="frame">
      {storageError && (
        <div className="app-banner storage-banner" role="alert">
          <span>
            {storageError}
            {readBlocked && ' New changes stay in memory until your saved data can be read.'}
          </span>
          <Button variant="secondary" className="compact-btn" onClick={retry}>
            {readBlocked ? 'Retry loading' : 'Retry saving'}
          </Button>
        </div>
      )}
      {reminder && (
        <div className="app-banner court-banner" role="status">
          <span>
            <strong>Court time is over.</strong> You can keep playing.
          </span>
          <button
            className="icon-btn"
            aria-label="Dismiss court reminder"
            onClick={() => replaceSession({ ...active, reminderDismissed: true })}
          >
            ×
          </button>
        </div>
      )}
      <div className="app-content">
        {screen === 'home' && (
          <Home
            ongoing={data.current}
            history={data.history}
            sessions={data.sessions}
            onCreateSession={() => {
              if (active) openSession(active)
              else if (data.current) {
                setSessionId(data.current.sessionId ?? null)
                setScreen('play')
              } else setScreen('new-session')
            }}
            onOpenSession={openSession}
            onNew={quickMatch}
            onResume={() => {
              setSessionId(data.current?.sessionId ?? null)
              setScreen('play')
            }}
            onView={(m) => {
              setSessionId(null)
              setViewingId(m.id)
              setScreen('result')
            }}
          />
        )}
        {(screen === 'new-session' || screen === 'settings') && (
          <NewSession
            key={screen}
            session={screen === 'settings' ? session : undefined}
            onBack={() => setScreen(screen === 'settings' ? 'session' : 'home')}
            onCreate={(s) => {
              if (screen === 'settings') replaceSession(s)
              else {
                if (active || data.current) return
                updateData((prev) => ({ ...prev, sessions: [s, ...prev.sessions] }))
                setSessionId(s.id)
                setRosterOpen(true)
              }
              setScreen('session')
            }}
          />
        )}
        {screen === 'session' && session && (
          <SessionDashboard
            session={session}
            current={data.current?.sessionId === session.id ? data.current : null}
            otherMatchActive={!!data.current && data.current.sessionId !== session.id}
            onHome={() => setScreen('home')}
            onNew={() => setScreen('new')}
            onResume={() => setScreen('play')}
            onAddPlayers={() => setRosterOpen(true)}
            onSettings={() => setScreen('settings')}
            onEnd={() => {
              if (!data.current) {
                replaceSession({ ...session, endedAt: Date.now() })
                updateData((prev) => ({ ...prev, undoableMatchId: null }))
              }
            }}
            onReopen={() => {
              if (data.current || (active && active.id !== session.id)) {
                window.alert(
                  'Finish the active session or quick match before reopening this session.',
                )
                return
              }
              replaceSession({ ...session, endedAt: null })
            }}
            onView={(m) => {
              setViewingId(m.id)
              setScreen('result')
            }}
            onEdit={(m) => {
              setViewingId(m.id)
              setScreen('edit')
            }}
          />
        )}
        {screen === 'new' && (
          <NewMatch
            session={session}
            onBack={dashboard}
            onStart={start}
            onAddPlayers={() => setRosterOpen(true)}
          />
        )}
        {screen === 'play' && data.current && (
          <Scoreboard
            match={data.current}
            onChange={(m) => {
              if (m.finishedAt !== null) finish(m)
              else updateData((prev) => ({ ...prev, current: m }))
            }}
            onFinish={finish}
            onDiscard={discard}
            onDashboard={dashboard}
            onAddPlayers={session ? () => setRosterOpen(true) : undefined}
          />
        )}
        {screen === 'result' && viewing && (
          <Result
            key={viewing.id}
            match={viewing}
            sessionMode={!!session}
            onNew={() => setScreen('new')}
            onHome={dashboard}
            onUndo={canUndoResult ? undoResult : undefined}
            onEdit={session ? () => setScreen('edit') : undefined}
            canStartNext={!data.current && (!session || session.endedAt === null)}
          />
        )}
        {screen === 'edit' && viewing && session && (
          <EditResult
            session={session}
            match={viewing}
            onBack={dashboard}
            onSave={(m) => {
              replaceSession({
                ...session,
                matches: session.matches.map((old) => (old.id === m.id ? m : old)),
              })
              updateData((prev) => ({
                ...prev,
                undoableMatchId: prev.undoableMatchId === m.id ? null : prev.undoableMatchId,
              }))
              setScreen('session')
            }}
          />
        )}
        <Sheet open={rosterOpen && !!session} onClose={() => setRosterOpen(false)}>
          {session && (
            <RosterForm
              onAdd={(names) => replaceSession(addPlayers(session, names))}
              onClose={() => setRosterOpen(false)}
            />
          )}
        </Sheet>
      </div>
    </div>
  )
}
