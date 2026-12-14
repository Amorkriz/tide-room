import { test } from 'node:test'
import assert from 'node:assert/strict'
import { moves, setup, move, viewGame } from '../game.mjs'

function start(n) {
  const players = Array.from({ length: n }, (_, i) => ({ name: String(i), id: String(i) }))
  const r = { log: [], seq: 0, players }
  setup(r)
  const current = () => r.players.find(p => p.id === r.active)
  while (r.phase === 'supply') {
    assert.ok(r.players.every(p => !moves(r, p).some(m => m.op === 'row')))
    move(r, current(), { op: 'supply', card: r.pool[0].id })
  }
  return r
}

test('84 rowing choices across all table sizes and zero, one or two exposed oars', () => {
  let count = 0
  for (const n of [4, 5, 6]) {
    for (let oars = 0; oars <= 2; oars++) {
      for (let mask = 0; mask < 2 ** (2 + oars); mask++) {
        const r = start(n)
        const p = r.players[0]
        p.face = Array.from({ length: oars }, (_, i) => ({ id: 'oar' + i, kind: 'oars' }))
        p.hand = oars < 2 ? [{ id: 'down', kind: 'oars' }] : []
        assert.deepEqual(r.players.filter(q => moves(r, q).some(m => m.op === 'row')), [p])
        const top = r.nav.slice(0, 2 + oars)
        move(r, p, { op: 'row' })
        assert.equal(r.options.length, 2 + oars)
        for (const q of r.players) assert.deepEqual(viewGame(r, q).options, q === p ? top : [])
        move(r, p, { op: 'steer', mask })
        const kept = top.filter((c, i) => mask & (1 << i))
        const bottom = top.filter((c, i) => !(mask & (1 << i)))
        assert.deepEqual(r.stack, kept)
        if (bottom.length) assert.deepEqual(r.nav.slice(-bottom.length), bottom)
        assert.equal(new Set([...r.stack, ...r.nav]).size, 24)
        assert.ok(p.rowed)
        assert.equal(r.active, r.players[1].id)
        assert.ok(!moves(r, p).some(m => m.op === 'row'))
        count++
      }
    }
  }
  assert.equal(count, 84)
})

test('all 24 navigation cards resolve bird, overboard, named, row and fight effects independently', () => {
  for (let id = 1; id <= 24; id++) {
    const r = start(6)
    // Queue a single candidate. Mark everyone for both sources of thirst.
    r.birds = 2
    r.nav.unshift(r.nav.splice(r.nav.findIndex(c => c.id === id), 1)[0])
    const card = r.nav[0]
    for (const p of r.players) {
      p.fought = true
      move(r, p, { op: 'row' })
      move(r, p, { op: 'steer', mask: p === r.players[0] ? 1 : 0 })
    }
    move(r, r.players.at(-1), { op: 'nav', card: id })
    assert.equal(r.birds, 2 + card.bird)
    if (card.over) {
      assert.equal(r.phase, 'over')
      assert.deepEqual(r.over, r.players.filter(p => card.over.includes(p.role)).map(p => p.id))
      for (const p of r.players) move(r, p, { op: 'done' })
    }
    const need = p => Number(card.thirst.includes(p.role)) + Number(card.row) + Number(card.fight)
    for (const p of r.players) assert.equal(p.need, need(p))
    if (r.phase === 'thirst') for (const p of r.players) move(r, p, { op: 'done' })
    for (const p of r.players) {
      const fall = Number(card.over.includes(p.role) && p.role !== 'F')
      assert.equal(p.wounds, need(p) + fall)
      assert.ok(!p.rowed && !p.fought)
    }
    assert.equal(r.nav.at(-1), card)
    assert.equal(r.day, 2)
  }
})
