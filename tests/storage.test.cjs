const { test, beforeEach } = require('node:test')
const assert = require('node:assert/strict')
const { emptyState, loadState, saveState } = require('../.cache/tests/storage.js')
const { createMatch } = require('../.cache/tests/scoring.js')
const { createSession, addPlayers, makeTeams } = require('../.cache/tests/sessions.js')

let stored
beforeEach(() => {
  stored = new Map()
  global.localStorage = {
    getItem: (key) => stored.get(key) ?? null,
    setItem: (key, value) => stored.set(key, value),
  }
})
const legacy = () => {
  const m = createMatch(
    [
      { name: '', players: ['A'] },
      { name: '', players: ['B'] },
    ],
    false,
  )
  delete m.servingOrder
  return m
}

test('empty storage starts a new versioned state', () =>
  assert.deepEqual(loadState(), { state: emptyState(), error: null }))

test('legacy ongoing matches and results migrate without inventing serving players', () => {
  const current = legacy(),
    past = { ...legacy(), finishedAt: Date.now() }
  stored.set('rally:current', JSON.stringify(current))
  stored.set('rally:history', JSON.stringify([past]))
  const loaded = loadState()
  assert.equal(loaded.error, null)
  assert.equal(loaded.state.current.id, current.id)
  assert.equal(loaded.state.current.servingOrder, undefined)
  assert.equal(loaded.state.history[0].id, past.id)
  assert.equal(stored.has('rally:state:v2'), false)
  assert.equal(saveState(loaded.state), null)
  assert.equal(stored.has('rally:current'), true)
  assert.equal(loadState().state.version, 2)
})

test('roster, active scoring, completed results and undo permission survive reload together', () => {
  const s = addPlayers(createSession('Session', 'Court', 4, null), ['A', 'B', 'C', 'D', 'E'])
  const m = createMatch(
    makeTeams(
      s,
      s.players.slice(0, 4).map((p) => p.id),
      ['', ''],
    ),
    true,
    { sessionId: s.id, gamesTarget: 4, matchNumber: 1, firstServers: [1, 0] },
  )
  const state = { ...emptyState(), current: m, sessions: [s], undoableMatchId: 'previous' }
  assert.equal(saveState(state), null)
  assert.deepEqual(loadState().state, JSON.parse(JSON.stringify(state)))
})

test('session results are retained beyond 30 matches', () => {
  const s = createSession('Long session', '', 4, null)
  s.matches = Array.from({ length: 100 }, () => ({
    ...legacy(),
    sessionId: s.id,
    finishedAt: Date.now(),
  }))
  saveState({ ...emptyState(), sessions: [s] })
  assert.equal(loadState().state.sessions[0].matches.length, 100)
})

test('failed writes return a visible error and do not overwrite stored results', () => {
  saveState(emptyState())
  const original = stored.get('rally:state:v2')
  global.localStorage.setItem = () => {
    throw new Error('Quota exceeded')
  }
  assert.match(saveState({ ...emptyState(), history: [legacy()] }), /only in memory/)
  assert.equal(stored.get('rally:state:v2'), original)
})

test('malformed or unsupported storage is reported and left untouched', () => {
  for (const raw of [
    '{bad',
    JSON.stringify({ version: 9 }),
    JSON.stringify({ ...emptyState(), current: { id: 'invalid' } }),
  ]) {
    stored.set('rally:state:v2', raw)
    assert.match(loadState().error, /not been overwritten/)
    assert.equal(stored.get('rally:state:v2'), raw)
  }
})

test('malformed scoring snapshots and serving rotations are rejected before rendering', () => {
  const m = legacy()
  for (const current of [
    { ...m, history: [{}] },
    {
      ...m,
      servingOrder: [
        { team: 0, player: 9 },
        { team: 1, player: 0 },
      ],
    },
  ]) {
    stored.set('rally:state:v2', JSON.stringify({ ...emptyState(), current }))
    assert.match(loadState().error, /not been overwritten/)
  }
})
