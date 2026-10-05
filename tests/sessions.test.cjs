const { test } = require('node:test')
const assert = require('node:assert/strict')
const {
  createSession,
  addPlayers,
  makeTeams,
  standings,
  participationCounts,
  correctResult,
  validTarget,
} = require('../.cache/tests/sessions.js')
const { createMatch, addPoint } = require('../.cache/tests/scoring.js')

function roster(count = 5) {
  return addPlayers(
    createSession('Social tennis', '', 4, null),
    Array.from({ length: count }, (_, i) => `Player ${i + 1}`),
  )
}
function completed(s, indices = [0, 1, 2, 3], games = [4, 2]) {
  const teams = makeTeams(
    s,
    indices.map((i) => s.players[i].id),
    ['', ''],
  )
  let m = createMatch(teams, false, {
    sessionId: s.id,
    gamesTarget: s.gamesTarget,
    matchNumber: s.matches.length + 1,
  })
  for (const side of [...Array(games[1]).fill(1), ...Array(games[0]).fill(0)])
    for (let p = 0; p < 4; p++) m = addPoint(m, side).match
  return m
}

for (const count of [1, 3, 4, 5, 20, 100])
  test(`session accepts ${count} players without a four-player cap`, () => {
    assert.equal(roster(count).players.length, count)
  })

test('adding players trims names, rejects ambiguous duplicates and is atomic', () => {
  const s = roster()
  assert.throws(() => addPlayers(s, ['New player', 'player 1']), /already/)
  assert.equal(s.players.length, 5)
  assert.throws(() => addPlayers(s, ['Alice', ' alice ']), /already/)
  assert.throws(() => addPlayers(s, [' ']), /at least one/)
  assert.equal(addPlayers(s, [' Alice ']).players.at(-1).name, 'Alice')
})

test('matches require four distinct players from the full roster', () => {
  const s = roster(100)
  assert.deepEqual(
    makeTeams(
      s,
      [0, 8, 40, 99].map((i) => s.players[i].id),
      ['', ''],
    ).flatMap((t) => t.players),
    ['Player 1', 'Player 9', 'Player 41', 'Player 100'],
  )
  assert.throws(
    () =>
      makeTeams(s, [s.players[0].id, s.players[0].id, s.players[2].id, s.players[3].id], ['', '']),
    /distinct/,
  )
  assert.throws(
    () =>
      makeTeams(
        s,
        s.players.slice(0, 3).map((p) => p.id),
        ['', ''],
      ),
    /four/,
  )
  assert.throws(
    () => makeTeams(s, ['missing', ...s.players.slice(0, 3).map((p) => p.id)], ['', '']),
    /roster/,
  )
})

test('a 4–2 match counts as one participation, not six tennis games', () => {
  let s = roster()
  s = { ...s, matches: [completed(s)] }
  for (const p of s.players.slice(0, 4)) assert.equal(participationCounts(s).get(p.id), 1)
  assert.equal(participationCounts(s).get(s.players[4].id), 0)
  const a = standings(s).find((p) => p.id === s.players[0].id)
  assert.deepEqual(
    [a.played, a.wins, a.losses, a.gamesWon, a.gamesLost, a.difference, a.rank],
    [1, 1, 0, 4, 2, 2, 1],
  )
})

test('rotating partners, sitting out and late arrivals receive their own results', () => {
  let s = roster()
  s.matches = [completed(s), completed(s, [0, 4, 1, 2], [4, 3])]
  s = addPlayers(s, ['Late arrival'])
  const rows = standings(s)
  assert.equal(rows.find((p) => p.id === s.players[0].id).wins, 2)
  assert.equal(rows.find((p) => p.id === s.players[1].id).losses, 1)
  assert.equal(rows.find((p) => p.id === s.players[3].id).played, 1)
  assert.equal(rows.find((p) => p.id === s.players[5].id).rank, null)
})

test('equal wins and game difference share rank; zero-played players remain unranked', () => {
  const s = roster()
  s.matches = [completed(s)]
  const rows = standings(s)
  assert.equal(rows[0].rank, 1)
  assert.equal(rows[1].rank, 1)
  assert.equal(rows[2].rank, 3)
  assert.equal(rows[3].rank, 3)
  assert.equal(rows[4].rank, null)
})

test('unfinished matches do not affect counts or standings', () => {
  const s = roster()
  s.matches = [{ ...completed(s), finishedAt: null }]
  assert.ok(standings(s).every((p) => p.played === 0 && p.wins === 0))
})

test('score and lineup corrections recalculate wins and participation while retaining original scoring', () => {
  const s = roster()
  const original = completed(s)
  const corrected = correctResult(
    s,
    original,
    makeTeams(
      s,
      [4, 1, 2, 3].map((i) => s.players[i].id),
      ['', ''],
    ),
    [1, 4],
  )
  assert.deepEqual(original.games, [4, 2])
  assert.deepEqual(corrected.revisions[0].before.games, [4, 2])
  assert.deepEqual(corrected.revisions[0].before.teams, original.teams)
  assert.strictEqual(corrected.history, original.history)
  assert.strictEqual(corrected.gameLog, original.gameLog)
  s.matches = [corrected]
  const rows = standings(s)
  assert.equal(rows.find((p) => p.id === s.players[0].id).played, 0)
  assert.equal(rows.find((p) => p.id === s.players[4].id).played, 1)
  assert.equal(rows.find((p) => p.id === s.players[2].id).wins, 1)
  const next = correctResult(s, corrected, original.teams, [4, 0])
  assert.equal(next.revisions.length, 2)
  assert.deepEqual(next.revisions[1].before.games, [1, 4])
})

test('corrections reject draws, negative, fractional and above-target scores', () => {
  const s = roster()
  const m = completed(s)
  for (const scores of [
    [3, 2],
    [4, 4],
    [5, 3],
    [-1, 4],
    [4, 1.5],
  ])
    assert.throws(() => correctResult(s, m, m.teams, scores))
  assert.throws(() => correctResult(s, { ...m, finishedAt: null }, m.teams, [4, 1]), /completed/)
})

test('games target must be a positive safe whole number', () => {
  for (const n of [0, -1, 0.5, Infinity, NaN, Number.MAX_SAFE_INTEGER + 1])
    assert.equal(validTarget(n), false)
  for (const n of [1, 4, 6, 8, 9]) assert.equal(validTarget(n), true)
})

test('roster IDs work on HTTP LAN previews without randomUUID', () => {
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'crypto')
  Object.defineProperty(globalThis, 'crypto', { configurable: true, value: {} })
  try {
    const s = roster(100)
    assert.equal(new Set(s.players.map((p) => p.id)).size, 100)
    assert.ok(s.id)
  } finally {
    Object.defineProperty(globalThis, 'crypto', descriptor)
  }
})

test('total wins take precedence over game difference, which breaks equal-win ties', () => {
  const s = roster()
  s.matches = [completed(s, [0, 1, 2, 3], [4, 0]), completed(s, [0, 4, 1, 2], [4, 3])]
  const rows = standings(s)
  assert.deepEqual(
    rows.slice(0, 3).map((p) => p.id),
    [s.players[0].id, s.players[1].id, s.players[4].id],
  )
})
