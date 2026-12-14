import test from 'node:test'
import assert from 'node:assert/strict'
import { setup, score } from '../game.mjs'
import { baseRoles as roles, baseStock as items, crew } from '../public/data.js'
import { navigation } from '../public/navigation.js'

// The uploaded two-page English rules specify component counts and the order
// of the seats. Numerical card data are checked against the inventory at
// https://mj9981168.pixnet.net/blog/posts/8199086933 (base game only).
const seats = [
  ['L', 'Lady Lauren', 4, 8],
  ['S', 'Sir Stephen', 5, 7],
  ['C', 'Captain', 7, 5],
  ['M', 'Mate', 8, 4],
  ['F', 'Frenchy', 6, 6],
  ['K', 'Kid', 3, 9]
]
const keys = seats.map(([key]) => key)
const stock = {
  cash: 6, jewels: 3, painting: 3, oars: 2, club: 1, knife: 1, hook: 1, flare: 1,
  ring: 1, parasol: 1, medical: 3, water: 16, chum: 2, compass: 1
}

// Independent notation in the source's row order. Characters are identified
// by their INITIAL seats (1..6). * = everyone. - = nobody / no icon.
// Columns: overboard, named thirst, bird, row thirst, fight thirst.
const manifest = `
3 2     - R F
6 34256 + R F
1 12345 x R -
4 35    - R F
2 345   - R F
5 3425  - R F
6 3451  - - -
2 31    - - F
6 3456  - - F
2 36    + R -
5 341   - - F
5 346   - R -
6 34251 - R -
4 34    - R -
3 4     + - F
4 6     + - F
5 342   + - -
2 32    - - -
4 1     - - -
3 5     - - -
3 3     - - -
- -     + - -
* *     - - F
* *     + R F
`.trim().split('\n').map(line => line.split(/\s+/))

function persons(spec) {
  if (spec === '*') return keys.join('')
  if (spec === '-') return ''
  return spec.split('').sort().map(n => keys[Number(n) - 1]).join('')
}

function checkNavigation(deck) {
  assert.equal(deck.length, 24)
  assert.equal(manifest.length, 24)
  for (const [i, [wet, thirsty, bird, row, fight]] of manifest.entries()) {
    const id = i + 1
    const c = deck.find(card => card.id === id)
    assert.ok(c, 'missing navigation card ' + id)
    assert.equal(c.over, persons(wet), 'overboard ' + id)
    assert.equal(c.thirst, persons(thirsty), 'named thirst ' + id)
    assert.equal(c.bird, ({ '+': 1, '-': 0, x: -1 })[bird], 'bird ' + id)
    assert.equal(c.row, row === 'R', 'rowing ' + id)
    assert.equal(c.fight, fight === 'F', 'fighting ' + id)
  }
}

function deal(n) {
  const players = Array.from({length:n}, (_,i) => ({id:String(i+1), name:'玩家' + (i+1)}))
  const r = {players, seq:0, log:[]}
  setup(r)
  return r
}

function provisions(r) {
  return [...r.players.flatMap(p => p.hand), ...r.pool, ...r.pile]
}

test('all six role names, initial seat positions, sizes and survival values match', () => {
  assert.deepEqual(crew, keys)
  assert.deepEqual(Object.keys(roles), keys)
  for (const [key,en,size,vp] of seats) {
    assert.deepEqual([roles[key].en, roles[key].size, roles[key].vp], [en,size,vp])
  }
})

test('all 24 navigation cards match the five printed attributes by row', () => {
  checkNavigation(navigation)
})

test('14 provision kinds have their own printed counts, action flags and fight modifiers', () => {
  const counts = Object.fromEntries(Object.entries(items).map(([key, c]) => [key,c.count]))
  const powers = Object.fromEntries(Object.entries(items).filter(([, c]) => c.power).map(([k,c]) => [k,c.power]))
  assert.deepEqual(counts, stock)
  assert.deepEqual(powers, {oars:1, club:2, knife:3, hook:4, flare:8})
  assert.deepEqual(Object.keys(items).filter(k => items[k].action).sort(), ['flare','medical','parasol'])
})

for (const n of [4,5,6]) {
  test(n + ' players: actual shuffled stock, navigation cards, roles, seats, love and hate', () => {
    const r = deal(n)
    const selected = r.players.map(p => p.role)
    assert.equal(selected.length, n)
    assert.deepEqual(selected, keys.filter(key => selected.includes(key)))
    assert.deepEqual(r.order.map(id => r.players.find(p => p.id === id).role), selected)
    for (const field of ['love','hate']) {
      assert.deepEqual(r.players.map(p => p[field]).sort(), [...selected].sort(), field)
    }
    checkNavigation(r.nav)
    assert.ok(r.players.every(p => p.hand.length === 1 && !p.face.length))
    assert.equal(r.pool.length, n)
    assert.equal(r.pile.length, 42 - 2*n)
    const all = provisions(r)
    assert.equal(all.length, 42)
    assert.equal(new Set(all.map(c => c.id)).size, 42)
    for (const [kind, count] of Object.entries(stock)) {
      assert.equal(all.filter(c => c.kind === kind).length, count, kind)
    }
    assert.deepEqual(all.filter(c => c.kind === 'painting').map(c => c.value).sort(), [2,3,3])
    const total = all.length + r.nav.length + selected.length + r.order.length + 2*r.players.length
    assert.equal(total, ({4:82, 5:86, 6:90})[n])
  })
}

test('score every physical treasure card and all three jewel sets for each collector', () => {
  const r = deal(6)
  const all = provisions(r)
  for (const p of r.players) {
    for (const c of all) {
      p.hand = [c]
      const expected = ({cash:p.role === 'C' ? 2 : 1, jewels:p.role === 'L' ? 2 : 1,
        painting:c.value * (p.role === 'S' ? 2 : 1)})[c.kind] ?? 0
      assert.equal(score(r, p).loot, expected, p.role + ' / ' + c.kind)
    }
    const jewels = all.filter(c => c.kind === 'jewels')
    for (const [n, value] of [0,1,4,8].entries()) {
      p.hand = jewels.slice(0,n)
      assert.equal(score(r, p).loot, value * (p.role === 'L' ? 2 : 1))
    }
  }
})

test('the in-game reference lists every printed variant and public navigation number', async () => {
  const { guide } = await import('../public/guide.js')
  const text = guide()
  for (const { name, count } of Object.values(items)) assert.ok(text.includes(name + ' × ' + count))
  for (const n of navigation) assert.ok(text.includes('<strong>' + String(n.id).padStart(2, '0') + '　'))
  assert.ok(text.includes('没有船桨也能划船'))
})
