const { test } = require('node:test')
const assert = require('node:assert/strict')
const {
  createMatch,
  addPoint,
  undo,
  servingPlayer,
  isDeuce,
  resultKey,
} = require('../.cache/tests/scoring.js')

const teams = [
  { name: '', players: ['Alice', 'Bob'] },
  { name: '', players: ['Chris', 'Dana'] },
]
const game = (m, side) => {
  for (let i = 0; i < 4; i++) m = addPoint(m, side).match
  return m
}

test('doubles opening team becomes panel 0 and the selected players rotate', () => {
  let m = createMatch(teams, false, { openingTeam: 1, firstServers: [1, 0] })
  assert.deepEqual(m.teams[0].players, ['Chris', 'Dana'])
  for (const name of ['Chris', 'Bob', 'Dana', 'Alice', 'Chris']) {
    assert.equal(servingPlayer(m), name)
    assert.equal(m.server, m.gameLog.length % 2)
    m = game(m, 0)
  }
})

test('all doubles first-server choices establish the correct rotation', () => {
  for (const openingTeam of [0, 1])
    for (const a of [0, 1])
      for (const b of [0, 1]) {
        let m = createMatch(teams, false, { openingTeam, firstServers: [a, b] })
        const first = openingTeam === 0 ? a : b
        const second = openingTeam === 0 ? b : a
        const expected = [
          m.teams[0].players[first],
          m.teams[1].players[second],
          m.teams[0].players[1 - first],
          m.teams[1].players[1 - second],
        ]
        for (const name of expected) {
          assert.equal(servingPlayer(m), name)
          m = game(m, 1)
        }
      }
})

for (const target of [1, 4, 6, 8, 9])
  test(`first to ${target} ends without a two-game margin and freezes scoring`, () => {
    let m = createMatch(teams, false, { gamesTarget: target })
    for (let i = 0; i < target - 1; i++) {
      m = game(m, 0)
      m = game(m, 1)
    }
    m = game(m, 1)
    assert.deepEqual(m.games, [target - 1, target])
    assert.notEqual(m.finishedAt, null)
    assert.strictEqual(addPoint(m, 0).match, m)
  })

test('winning-point undo reopens play and restores server, game log and scores', () => {
  const m = game(createMatch(teams, false, { gamesTarget: 1, firstServers: [1, 1] }), 0)
  const resumed = undo(m)
  assert.equal(resumed.finishedAt, null)
  assert.deepEqual(resumed.games, [0, 0])
  assert.deepEqual(resumed.points, [3, 0])
  assert.deepEqual(resumed.gameLog, [])
  assert.equal(servingPlayer(resumed), 'Bob')
  assert.deepEqual(addPoint(resumed, 0).match.games, [1, 0])
})

test('Advantage returns to deuce when the opposing team scores', () => {
  let m = createMatch(teams, false)
  for (let i = 0; i < 3; i++) {
    m = addPoint(m, 0).match
    m = addPoint(m, 1).match
  }
  assert.equal(isDeuce(m), true)
  m = addPoint(m, 0).match
  assert.deepEqual(m.points, [4, 3])
  m = addPoint(m, 1).match
  assert.equal(isDeuce(m), true)
  m = addPoint(addPoint(m, 1).match, 1).match
  assert.deepEqual(m.games, [0, 1])
})

test('Golden point wins directly at deuce', () => {
  let m = createMatch(teams, true)
  for (let i = 0; i < 3; i++) {
    m = addPoint(m, 0).match
    m = addPoint(m, 1).match
  }
  m = addPoint(m, 0).match
  assert.deepEqual(m.games, [1, 0])
  assert.deepEqual(m.points, [0, 0])
})

test('quick match remains manually finished and singles server alternates', () => {
  let m = createMatch(
    [
      { name: '', players: ['A'] },
      { name: '', players: ['B'] },
    ],
    false,
    { openingTeam: 1 },
  )
  assert.equal(servingPlayer(m), 'B')
  m = game(m, 0)
  assert.equal(servingPlayer(m), 'A')
  for (let i = 0; i < 10; i++) m = game(m, 0)
  assert.equal(m.finishedAt, null)
})

test('legacy matches keep team service without inventing a serving player', () => {
  const m = createMatch(teams, false)
  delete m.servingOrder
  assert.equal(servingPlayer(m), null)
  assert.equal(game(m, 0).server, 1)
})

test('media cache key changes when effective score or players change', () => {
  const m = createMatch(teams, false)
  assert.notEqual(resultKey(m), resultKey({ ...m, games: [4, 2] }))
  assert.notEqual(
    resultKey(m),
    resultKey({ ...m, teams: [{ ...teams[0], players: ['E', 'F'] }, teams[1]] }),
  )
})
