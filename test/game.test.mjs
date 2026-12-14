import { test } from 'node:test'
import assert from 'node:assert/strict'
import { setup, moves, move, score, viewGame } from '../game.mjs'
import { roles } from '../public/data.js'

function room(n = 6) {
  const players = Array.from({ length: n }, (_, i) => ({
    id: String(i + 1), name: '甲乙丙丁戊己'[i], hand: [], avatar: i, ready: true
  }))
  const r = { players, log: [], seq: 0 }
  setup(r)
  return r
}

const active = r => r.players.find(p => p.id === r.active)
const byRole = (r, role) => r.players.find(p => p.role === role)
const card = (kind, id = kind) => ({ kind, id: 'test-' + id })
const legal = (r, p, op, args = {}) => moves(r, p).find(m =>
  m.op === op && Object.entries(args).every(([key, value]) => m[key] === value)
)
function play(r, p, op, args) {
  const m = legal(r, p, op, args)
  assert.ok(m, `${r.phase}: ${p.role} cannot ${op} ${JSON.stringify(args || {})}`)
  move(r, p, m)
}

// Begin with normal setup and distribution. Replace random hands so that
// reactions in the rest of the test are independent of the shuffle.
function actions() {
  const r = room()
  for (let i = 0; r.phase === 'supply' && i < 6; ++i) play(r, active(r), 'supply')
  assert.equal(r.phase, 'action')
  for (const p of r.players) p.hand = []
  return r
}
function putOnTop(r, ...ids) {
  const selected = ids.map(id => r.nav.find(c => c.id === id))
  assert.ok(selected.every(Boolean))
  r.nav = selected.concat(r.nav.filter(c => !ids.includes(c.id)))
}
function passUntil(r, role) {
  const day = r.day
  for (let i = 0; i < 6 && r.day === day && r.phase === 'action' && active(r).role !== role; ++i) {
    play(r, active(r), 'pass')
  }
}
function sail(r, id) {
  putOnTop(r, id)
  passUntil(r)
  if (r.phase === 'navigate') play(r, active(r), 'nav')
}
function finish(r, phase) {
  // A single confirmation may suffice if no other player can react.
  for (let i = 0; i < 6 && r.phase === phase; ++i) {
    const p = r.players.find(player => legal(r, player, 'done'))
    assert.ok(p, 'No one can finish ' + phase)
    play(r, p, 'done')
  }
  assert.notEqual(r.phase, phase)
}

test('setup for 4, 5 and 6 uses the same roles for the seats and both secret decks', () => {
  for (const n of [4, 5, 6]) {
    const r = room(n)
    const seats = r.players.map(p => p.role)
    assert.equal(r.day, 1)
    assert.equal(r.phase, 'supply')
    assert.equal(active(r), r.players[0])
    assert.deepEqual(seats, [...'LSCMFK'].filter(x => seats.includes(x)))
    for (const field of ['love', 'hate']) {
      assert.deepEqual(r.players.map(p => p[field]).sort(), [...seats].sort())
    }
    assert.ok(r.players.every(p => p.hand.length === 1))
    assert.equal(r.pool.length, n)
    const all = [...r.pool, ...r.pile, ...r.players.flatMap(p => p.hand)]
    assert.equal(all.length, 42)
    assert.equal(new Set(all.map(c => c.id)).size, 42)
    assert.equal(all.filter(c => c.kind === 'water').length, 16)
    assert.equal(r.nav.length, 24)
    assert.equal(new Set(r.nav.map(c => c.id)).size, 24)
    assert.equal(r.nav.filter(c => c.bird === 1).length, 7)
    assert.equal(r.nav.filter(c => c.bird === -1).length, 1)
  }
})

test('only the chooser sees the supply pool, picks one and passes the rest without trading', () => {
  const r = room()
  const [a, b] = r.players
  const offered = r.pool.at(-1)
  const privateView = JSON.stringify(viewGame(r, b))
  assert.ok(!privateView.includes(JSON.stringify(offered.id)))
  assert.ok(!privateView.includes(JSON.stringify(a.hand[0].id)))
  assert.ok(!legal(r, b, 'supply'))
  assert.ok(!legal(r, a, 'give'))
  play(r, a, 'supply', { card: offered.id })
  assert.equal(active(r), b)
  assert.equal(r.pool.length, 5)
  assert.ok(a.hand.some(c => c.id === offered.id))
  assert.ok(!r.pool.some(c => c.id === offered.id))
  for (let i = 0; r.phase === 'supply' && i < 5; i++) play(r, active(r), 'supply')
  assert.ok(r.players.every(p => p.hand.length === 2))
  assert.equal(r.phase, 'action')
  assert.equal(active(r), a)
})

test('an accepted exchange changes the helmsman but not today’s action order', () => {
  const r = actions()
  const [a, b, , , , k] = r.players
  play(r, a, 'swap', { target: k.id })
  play(r, k, 'accept')
  assert.equal(active(r), b)
  assert.equal(r.players.at(-1), a)
  play(r, b, 'row')
  play(r, b, 'steer', { mask: 3 })
  for (const role of 'CMFK') {
    assert.equal(active(r), byRole(r, role))
    play(r, active(r), 'pass')
  }
  assert.equal(r.phase, 'navigate')
  assert.equal(active(r), a)
  assert.ok(!legal(r, k, 'nav'))
})

test('Kid takes one random hand card without a vote but can be refused an exposed item', () => {
  for (const hidden of [true, false]) {
    const r = actions()
    const [a, , , , , k] = r.players
    const item = card('cash')
    a[hidden ? 'hand' : 'face'].push(item)
    putOnTop(r, 22)
    passUntil(r, 'K')
    play(r, k, 'mug', { target: a.id, card: hidden ? 'hidden' : item.id })
    if (hidden) {
      assert.ok(k.hand.some(c => c.id === item.id))
      assert.ok(!legal(r, a, 'refuse'))
    } else {
      assert.equal(r.phase, 'respond')
      assert.ok(legal(r, a, 'refuse'))
    }
  }
})

test('unconscious and dead passengers cannot resist or act but can still be robbed on board', () => {
  for (const extra of [0, 1]) {
    const r = actions()
    const [a, b, c] = r.players
    b.wounds = roles[b.role].size + extra
    b.hand = [card('water')]
    play(r, a, 'mug', { target: b.id, card: 'hidden' })
    assert.equal(active(r), c)
    assert.equal(a.hand[0].kind, 'water')
    assert.equal(b.hand.length, 0)
    assert.ok(!legal(r, b, 'refuse'))
  }
})

test('medical kit can revive an unconscious passenger, never a dead one', () => {
  const r = actions()
  const [a, b, c] = r.players
  a.hand.push(card('medical'))
  b.wounds = roles.S.size
  c.wounds = roles.C.size + 1
  assert.ok(!legal(r, a, 'special', { target: c.id }))
  play(r, a, 'special', { card: a.hand[0].id, target: b.id })
  assert.equal(b.wounds, roles.S.size - 1)
  assert.equal(a.hand.length + a.face.length, 0)
  assert.equal(active(r), b)
})

test('tie goes to defense, an exposed oar stays in play and fighting costs no extra action', () => {
  const r = actions()
  const [a, b] = r.players
  a.hand.push(card('oars'), card('cash'))
  play(r, a, 'swap', { target: b.id })
  play(r, b, 'refuse')
  assert.equal(r.phase, 'fight')
  assert.ok(!legal(r, a, 'give'))
  play(r, a, 'show', { card: a.hand[0].id })
  finish(r, 'fight')
  assert.deepEqual(r.players.slice(0, 2).map(p => p.role), ['L', 'S'])
  assert.equal(a.wounds, 1)
  assert.equal(b.wounds, 0)
  assert.equal(a.face[0].kind, 'oars')
  assert.ok(a.fought && b.fought)
  assert.equal(active(r), b)
})

test('support is binding, all losing supporters are wounded and the attacker gets the demanded card', () => {
  const r = actions()
  const [a, b, c, , , k] = r.players
  b.face = [card('cash')]
  play(r, a, 'mug', { target: b.id, card: b.face[0].id })
  play(r, b, 'refuse')
  play(r, c, 'attack')
  assert.ok(!legal(r, c, 'defend'))
  play(r, k, 'defend')
  finish(r, 'fight')
  assert.equal(a.face[0].kind, 'cash')
  assert.equal(a.hand.length, 0)
  assert.equal(b.face.length, 0)
  assert.deepEqual(r.players.map(p => p.wounds), [0, 1, 0, 0, 0, 1])
  assert.deepEqual(r.players.filter(p => p.fought).map(p => p.role), [...'LSCK'])
})

test('a single-use combat bonus reverses the result and is discarded', () => {
  const r = actions()
  const [a, , , m] = r.players
  a.hand = [card('flare')]
  play(r, a, 'swap', { target: m.id })
  play(r, m, 'refuse')
  play(r, a, 'boost', { card: a.hand[0].id })
  finish(r, 'fight')
  assert.equal(r.players[0].role, 'M')
  assert.equal(m.wounds, 1)
  assert.equal(a.hand.length + a.face.length, 0)
})

test('a requested card may be handed on before answering, and retains its visibility', () => {
  for (const hidden of [true, false]) {
    const r = actions()
    const [a, b, c] = r.players
    const item = card('cash')
    const oldId = item.id
    b[hidden ? 'hand' : 'face'].push(item)
    play(r, a, 'mug', { target: b.id, card: hidden ? 'hidden' : item.id })
    play(r, b, 'give', { card: item.id, target: c.id })
    assert.equal(r.phase, 'respond')
    assert.equal(active(r), b)
    assert.notEqual(item.id, oldId)
    assert.deepEqual(c.hand, hidden ? [item] : [])
    assert.deepEqual(c.face, hidden ? [] : [item])
    play(r, b, 'accept')
    assert.equal(r.phase, 'action')
    assert.equal(active(r), b)
    assert.equal(a.hand.length + a.face.length + b.hand.length + b.face.length, 0)
  }
})

test('a passenger can expose their last hidden card before accepting a random demand', () => {
  const r = actions()
  const [a, b] = r.players
  const item = card('cash')
  b.hand = [item]
  play(r, a, 'mug', { target: b.id, card: 'hidden' })
  play(r, b, 'show', { card: item.id })
  play(r, b, 'accept')
  assert.deepEqual(b.face, [item])
  assert.equal(b.hand.length + a.hand.length + a.face.length, 0)
  assert.equal(active(r), b)
})

test('a contested flare can be spent in the fight, leaving nothing for the winning attackers', () => {
  for (const hidden of [true, false]) {
    const r = actions()
    const [a, b, c, m] = r.players
    const item = card('flare')
    b[hidden ? 'hand' : 'face'].push(item)
    play(r, a, 'mug', { target: b.id, card: hidden ? 'hidden' : item.id })
    play(r, b, 'refuse')
    play(r, b, 'done')
    assert.ok(!legal(r, b, 'done'))
    play(r, c, 'attack')
    assert.ok(legal(r, b, 'done'))
    play(r, a, 'done')
    play(r, b, 'boost', { card: item.id })
    assert.ok(legal(r, a, 'done'))
    assert.equal(viewGame(r, a).fight.d, roles.S.size + 8)
    play(r, m, 'attack')
    finish(r, 'fight')
    assert.equal(b.wounds, 1)
    assert.deepEqual(r.discard, [item])
    assert.equal(a.hand.length + a.face.length, 0)
    assert.equal(b.face.length + b.hand.length, 0)
    assert.equal(active(r), b)
  }
})

test('rowing accepts all subsets, including keeping both cards or returning both', () => {
  for (const mask of [0, 1, 2, 3]) {
    const r = actions()
    const [a, b] = r.players
    const top = r.nav.slice(0, 2)
    play(r, a, 'row')
    assert.deepEqual(r.options.map(c => c.id), top.map(c => c.id))
    assert.ok(!legal(r, b, 'steer'))
    play(r, a, 'steer', { mask })
    const keep = top.filter((_, i) => mask & (1 << i))
    const bottom = top.filter(c => !keep.includes(c))
    assert.deepEqual(r.stack.map(c => c.id), keep.map(c => c.id))
    assert.deepEqual(r.nav.slice(r.nav.length - bottom.length).map(c => c.id), bottom.map(c => c.id))
    assert.ok(a.rowed)
    assert.equal(active(r), b)
  }
})

test('oar and compass add choices, unused choices go back before the resolved card', () => {
  const r = actions()
  const [a, , , , , k] = r.players
  a.face.push(card('oars'))
  k.hand.push(card('compass'))
  putOnTop(r, 1, 2, 3, 22)
  play(r, a, 'row')
  assert.equal(r.options.length, 3)
  play(r, a, 'steer', { mask: 7 })
  passUntil(r)
  play(r, k, 'compass', { card: k.hand[0].id })
  assert.ok(!legal(r, k, 'compass'))
  play(r, k, 'nav', { card: 22 })
  assert.equal(r.day, 2)
  assert.equal(r.nav.length, 24)
  assert.equal(r.nav.at(-1).id, 22)
  assert.deepEqual(r.nav.slice(-4, -1).map(c => c.id).sort(), [1, 2, 3])
  assert.equal(r.birds, 1)
  assert.ok(!a.rowed)
})

test('the compass cannot draw from an empty deck when all remaining cards were kept by rowers', () => {
  const r = actions()
  const [a, , , , , k] = r.players
  a.face = [card('oars', 1), card('oars', 2)]
  k.hand = [card('compass')]
  for (const [i, p] of r.players.entries()) {
    play(r, p, 'row')
    assert.equal(r.options.length, 4)
    play(r, p, 'steer', { mask: 15 })
    if (p !== k) {
      for (const oar of [...p.face]) play(r, p, 'give', { card: oar.id, target: r.players[i + 1].id })
    }
  }
  assert.equal(r.options.length, 24)
  assert.equal(r.nav.length, 0)
  assert.ok(!legal(r, k, 'compass'))
  assert.ok(!legal(r, k, 'nav', { card: 0 }))
  play(r, k, 'nav', { card: 22 })
  assert.equal(new Set(r.nav.map(c => c.id)).size, 24)
  assert.equal(r.nav.at(-1).id, 22)
  assert.equal(k.hand[0].kind, 'compass')
})

test('the private rowing choices pass to the pilot without exposing hand cards or relationships', () => {
  const r = actions()
  const [a, b, , , , k] = r.players
  a.hand = [card('cash')]
  play(r, a, 'row')
  const choices = viewGame(r, a).options.map(c => c.id)
  assert.equal(choices.length, 2)
  assert.deepEqual(viewGame(r, b).options, [])
  play(r, a, 'steer', { mask: 3 })
  passUntil(r)
  assert.equal(r.phase, 'navigate')
  assert.deepEqual(viewGame(r, a).options, [])
  const pilot = viewGame(r, k)
  assert.deepEqual(pilot.options.map(c => c.id), choices)
  assert.equal(pilot.love, k.love)
  assert.equal(pilot.hate, k.hate)
  for (const p of pilot.players) {
    for (const key of ['hand', 'love', 'hate']) assert.ok(!(key in p))
  }
  assert.ok(!JSON.stringify(pilot).includes(a.hand[0].id))
})

test('the fourth bird immediately ends play even if everyone would otherwise fall overboard and thirst', () => {
  const r = actions()
  r.birds = 3
  sail(r, 24)
  assert.equal(r.birds, 4)
  assert.equal(r.phase, 'end')
  assert.ok(r.players.every(p => p.wounds === 0 && !p.lost))
})

test('a special action can rescue the boat before subsequent bird losses or navigation hazards', () => {
  const r = actions()
  const a = active(r)
  r.birds = 3
  a.hand.push(card('flare'))
  putOnTop(r, 24, 3, 1)
  play(r, a, 'special', { card: a.hand[0].id })
  assert.equal(r.phase, 'end')
  assert.equal(r.birds, 4)
  assert.equal(a.hand.length + a.face.length, 0)
  assert.ok(r.players.every(p => p.wounds === 0))
})

test('overboard removes exposed items only, ring persists, chum also hurts the swimmer', () => {
  const r = actions()
  const [a, b, c, , f, k] = r.players
  a.face = [card('ring'), card('parasol')]
  a.hand = [card('cash')]
  b.face = [card('chum')]
  c.wounds = roles.C.size
  c.hand = [card('water')]
  k.wounds = roles.K.size - 1
  sail(r, 23)
  finish(r, 'over')
  assert.equal(a.wounds, 1)
  assert.deepEqual(a.face.map(c => c.kind), ['ring'])
  assert.equal(a.hand[0].kind, 'cash')
  assert.equal(b.wounds, 2)
  assert.equal(f.wounds, 1)
  assert.ok(c.lost && k.lost)
  assert.equal(c.hand.length + c.face.length, 0)
})

test('a ring may be fitted to an unconscious passenger on board, but ordinary gifts are forbidden', () => {
  const r = actions()
  const [a, b, c, m] = r.players
  const ring = card('ring')
  a.hand = [ring, card('cash')]
  c.wounds = roles.C.size
  m.wounds = roles.M.size + 1
  assert.ok(!legal(r, a, 'give', { target: c.id }))
  assert.ok(!legal(r, a, 'protect', { target: c.id, card: 'test-cash' }))
  assert.ok(!legal(r, a, 'protect', { target: m.id }))
  assert.ok(!legal(r, a, 'protect', { target: b.id }))
  play(r, a, 'protect', { target: c.id, card: ring.id })
  assert.equal(active(r), a)
  assert.deepEqual(c.face, [ring])
  sail(r, 1)
  finish(r, 'over')
  assert.equal(c.wounds, roles.C.size)
  assert.ok(!c.lost)
  assert.deepEqual(c.face, [ring])
})

test('a thrown ring can rescue a conscious passenger but not someone unconscious before the fall', () => {
  const r = actions()
  const [a, b, c] = r.players
  a.hand = [card('ring')]
  c.wounds = roles.C.size
  sail(r, 23)
  assert.ok(!legal(r, a, 'protect', { target: c.id }))
  assert.ok(!legal(r, a, 'save', { target: c.id }))
  play(r, a, 'save', { card: a.hand[0].id, target: b.id })
  finish(r, 'over')
  assert.ok(c.lost)
  assert.equal(b.wounds, 0)
  assert.equal(b.face[0].kind, 'ring')
})

test('revealing a ring while falling resets confirmations and revealed water is usable during thirst', () => {
  const r = actions()
  const [a, b, c] = r.players
  const ring = card('ring'), cash = card('cash'), water = card('water')
  c.hand = [ring, cash]
  a.hand = [water]
  sail(r, 1)
  play(r, a, 'done')
  play(r, c, 'show', { card: ring.id })
  assert.ok(legal(r, a, 'done'))
  play(r, c, 'show', { card: cash.id })
  finish(r, 'over')
  assert.equal(c.wounds, 0)
  assert.deepEqual(c.face, [ring])
  assert.deepEqual(r.discard, [cash])
  assert.equal(r.phase, 'thirst')
  assert.equal(b.need, 1)
  play(r, a, 'show', { card: water.id })
  play(r, a, 'water', { card: water.id, target: b.id })
  assert.equal(r.day, 2)
  assert.equal(b.wounds, 0)
  assert.deepEqual(r.discard, [cash, water])
})

test('both chum buckets stack once each and new hazards reopen overboard confirmations', () => {
  for (const second of ['show', 'chum']) {
    const r = actions()
    const [a, b, c, , f] = r.players
    const firstBucket = card('chum', 1), secondBucket = card('chum', 2)
    a.face = [firstBucket, card('ring')]
    b.hand = [secondBucket]
    sail(r, 23)
    assert.equal(r.chum, 1)
    assert.deepEqual(r.discard, [firstBucket])
    assert.ok(!legal(r, a, 'chum'))
    play(r, c, 'done')
    play(r, b, second, { card: secondBucket.id })
    assert.equal(viewGame(r, c).chum, 2)
    assert.ok(legal(r, c, 'done'))
    assert.ok(!legal(r, b, 'chum'))
    assert.deepEqual(r.discard, [firstBucket, secondBucket])
    finish(r, 'over')
    assert.equal(a.wounds, 2)
    assert.equal(f.wounds, 2)
    assert.equal(b.wounds, 3)
    assert.equal(c.wounds, 3)
    assert.equal(r.chum, 0)
  }
})

test('rowing, fighting and a named thirst add independently, helpers may spend their own water', () => {
  const r = actions()
  const [a, , c, , f] = r.players
  a.hand = [card('water')]
  c.fought = c.rowed = true
  f.face = [{ ...card('parasol'), open: true }]
  sail(r, 4)
  finish(r, 'over')
  assert.equal(r.phase, 'thirst')
  assert.equal(c.need, 3)
  assert.equal(f.need, 0)
  play(r, a, 'water', { card: a.hand[0].id, target: c.id })
  finish(r, 'thirst')
  assert.equal(c.wounds, 2)
  assert.equal(f.wounds, 0)
  assert.equal(a.hand.length, 0)
  assert.ok(!c.rowed && !c.fought)
})

test('a crossed-out bird cannot take the count below zero', () => {
  const r = actions()
  sail(r, 3)
  assert.equal(r.birds, 0)
})

test('short supply reaches the first conscious seats only and never recycles discarded items', () => {
  const r = actions()
  const [a, b, c, m] = r.players
  c.wounds = roles.C.size + 1
  r.pile = [card('cash'), card('water')]
  r.discard = [card('chum')]
  putOnTop(r, 22)
  play(r, a, 'pass')
  a.wounds = roles.L.size
  passUntil(r)
  if (r.phase === 'navigate') play(r, active(r), 'nav')
  assert.equal(r.phase, 'supply')
  assert.equal(active(r), b)
  assert.equal(r.pool.length, 2)
  play(r, b, 'supply', { card: 'test-cash' })
  if (r.phase === 'supply') play(r, m, 'supply')
  assert.equal(r.phase, 'action')
  assert.equal(active(r), b)
  assert.equal(m.hand[0].kind, 'water')
  assert.equal(r.pile.length, 0)
  sail(r, 22)
  assert.equal(r.day, 3)
  assert.equal(r.phase, 'action')
  assert.equal(r.pile.length, 0)
  assert.equal(r.pool.length, 0)
})

test('the game cannot stall waiting for an eliminated player when the last conscious passenger drowns', () => {
  const r = actions()
  for (const p of r.players) p.wounds = roles[p.role].size
  const a = active(r)
  a.wounds--
  putOnTop(r, 23, 2, 10, 15, 16)
  play(r, a, 'pass')
  play(r, a, "nav", { card: 0 })
  finish(r, 'over')
  assert.ok(r.players.every(p => p.lost))
  assert.equal(r.phase, 'end')
  assert.equal(r.birds, 4)
  assert.equal(r.results.length, 6)
  for (const p of r.players) assert.deepEqual(moves(r, p), [])
})

test('scoring covers love and hate of self, ambivalence, unconscious survival and removed bodies', () => {
  const r = actions()
  const [a, b, c, m] = r.players
  a.love = a.role
  a.hate = c.role
  a.wounds = roles.L.size
  assert.equal(score(r, a).total, 16)
  a.love = a.hate = b.role
  assert.equal(score(r, a).total, 8 + 7)
  b.wounds = roles.S.size + 1
  assert.equal(score(r, a).total, 8 + 5)
  m.lost = true
  a.love = a.hate = a.role
  assert.equal(score(r, a).total, 8 + 5 + 8)
  a.love = c.role
  assert.equal(score(r, a).total, 5 + 5 + 8)
  a.wounds++
  assert.equal(score(r, a).total, 5 + 5 + 8)
})

test('treasures count on a body aboard, stop counting once lost, and use the correct collector bonuses', () => {
  const r = actions()
  const [a, b, c] = r.players
  a.hand = [card('jewels', 1), card('jewels', 2)]
  a.face = [card('jewels', 3)]
  a.wounds = roles.L.size + 1
  assert.equal(score(r, a).loot, 16)
  a.face = []
  assert.equal(score(r, a).loot, 8)
  a.lost = true
  assert.equal(score(r, a).loot, 0)
  b.hand = [{ ...card('painting'), value: 3 }, card('cash')]
  assert.equal(score(r, b).loot, 7)
  c.face = [card('cash'), card('jewels')]
  assert.equal(score(r, c).loot, 3)
})

test('the empty row stack does not disclose that the helmsman has a hidden compass', () => {
  const r = actions()
  passUntil(r)
  assert.equal(r.phase,'navigate')
  const pilot=active(r), viewer=r.players[0]
  pilot.hand=[card('water')]
  const a=viewGame(r,viewer)
  pilot.hand=[card('compass')]
  assert.deepEqual(viewGame(r,viewer),a)
  assert.ok(legal(r,pilot,'compass'))
  assert.ok(legal(r,pilot,'nav',{card:0}))
})

test('an open parasol remains exposed when traded or taken', () => {
  const r=actions()
  const [a,b]=r.players
  const c={...card('parasol'),open:true}
  a.face.push(c)
  play(r,a,'give',{card:c.id,target:b.id})
  assert.equal(b.face[0]?.open,true)
  play(r,a,'mug',{card:b.face[0].id,target:b.id})
  play(r,b,'accept')
  assert.equal(a.face[0]?.open,true)
})
