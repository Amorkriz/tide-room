import test from 'node:test'
import assert from 'node:assert/strict'
import { score, setup } from '../game.mjs'
import { roles } from '../public/data.js'

test('self-hate follows the original FAQ example for Frenchy loving Captain', () => {
  const r = { players: Array.from({length: 6}, (_, i) => ({ id: String(i) })), log: [], seq: 0 }
  setup(r)
  const p = r.players.find(q => q.role === 'F')
  p.love = 'C'
  p.hate = 'F'
  p.hand = []
  assert.equal(score(r, p).total, 5)
  for (const q of r.players) q.wounds = roles[q.role].size + 1
  assert.equal(score(r, p).hate, 4 + 5 + 8 + 3)
  assert.equal(score(r, p).total, 20)
  p.lost = true
  assert.equal(score(r, p).total, 20)
  p.love = 'F'
  assert.equal(score(r, p).total, 27)
})
