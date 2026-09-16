import { useEffect, useState } from 'react'
import type { Match, Team } from './types'
import { createMatch, finishMatch } from './scoring'
import { loadCurrent, loadHistory, pushHistory, saveCurrent } from './storage'
import Home from './screens/Home'
import NewMatch from './screens/NewMatch'
import Scoreboard from './screens/Scoreboard'
import Result from './screens/Result'

type Screen = 'home' | 'new' | 'play' | 'result'

export default function App() {
  const [current, setCurrent] = useState<Match | null>(() => loadCurrent())
  const [history, setHistory] = useState<Match[]>(() => loadHistory())
  const [viewing, setViewing] = useState<Match | null>(null)
  const [screen, setScreen] = useState<Screen>(() => (loadCurrent() ? 'play' : 'home'))

  useEffect(() => {
    saveCurrent(current)
  }, [current])

  const startMatch = (teams: [Team, Team], goldenPoint: boolean) => {
    setCurrent(createMatch(teams, goldenPoint))
    setScreen('play')
  }

  const finish = (m: Match) => {
    const done = finishMatch(m)
    setHistory(pushHistory(done))
    setCurrent(null)
    setViewing(done)
    setScreen('result')
  }

  const discard = () => {
    setCurrent(null)
    setScreen('home')
  }

  return (
    <div className="frame">
      {screen === 'home' && (
        <Home
          ongoing={current}
          history={history}
          onNew={() => setScreen('new')}
          onResume={() => setScreen('play')}
          onView={(m) => {
            setViewing(m)
            setScreen('result')
          }}
        />
      )}
      {screen === 'new' && <NewMatch onBack={() => setScreen('home')} onStart={startMatch} />}
      {screen === 'play' && current && <Scoreboard match={current} onChange={setCurrent} onFinish={finish} onDiscard={discard} />}
      {screen === 'play' && !current && <Home ongoing={null} history={history} onNew={() => setScreen('new')} onResume={() => {}} onView={() => {}} />}
      {screen === 'result' && viewing && (
        <Result
          match={viewing}
          onNew={() => setScreen('new')}
          onHome={() => setScreen('home')}
        />
      )}
    </div>
  )
}
