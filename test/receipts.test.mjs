import test from 'node:test'
import assert from 'node:assert/strict'
import { request, rooms } from '../table.mjs'
import { roles } from '../public/data.js'

// Use six independent in-memory sessions so every role is present and the
// same privacy checks cover both immediate replies and subsequent syncs.
function table(t) {
  const host = request({op:'create', name:'船客0', avatar:0})
  const {code} = host.state
  t.after(() => rooms.delete(code))
  const seats = [host]
  for (let i=1; i<6; i++) seats.push(request({op:'join', code, name:'船客'+i, avatar:i}))
  const r = rooms.get(code)
  const send = (seat,op,data) => request({code,op,...data},seat.token).state
  const start = () => {
    for (const seat of seats.slice(1)) send(seat,'ready')
    send(host,'start')
  }
  start()
  const seat = p => seats.find(s => s.state.self === p.id)
  const sync = p => send(seat(p),'sync')
  const play = (p,op,data) => send(seat(p),'play',{step:r.step,move:{op,...data}})
  const active = () => r.players.find(p => p.id === r.active)
  const passTo = p => { while (r.phase === 'action' && active() !== p) play(active(),'pass') }
  while (r.phase === 'supply') play(active(),'supply',{card:r.pool[0].id})
  for (const p of r.players) {
    assert.deepEqual(sync(p).receipts,[])
    p.hand = []
  }
  return {r,sync,play,passTo,active,rematch:() => { send(host,'again'); start() }}
}

const painting = () => ({kind:'painting',id:'original-private-id',value:3})
const demand = p => ({target:p.id,card:'hidden'})

function privateReceipt({r,sync},recipient,from,method) {
  const view = sync(recipient)
  const card = view.hand.at(-1)
  assert.notEqual(card.id,'original-private-id')
  const event = view.log.find(entry => entry.text.includes('一张暗牌'))
  assert.ok(event)
  assert.deepEqual(view.receipts,[{n:event.n,day:1,from:from.role,method,card}])
  assert.equal(card.value,3)
  assert.doesNotMatch(JSON.stringify(view.log),/画作|painting|original-private-id/)
  assert.ok(!JSON.stringify(view.log).includes(card.id))
  for (const p of r.players) {
    if (p === recipient) continue
    const other = sync(p)
    assert.deepEqual(other.receipts,[])
    assert.deepEqual(other.log,view.log)
    assert.doesNotMatch(JSON.stringify(other),/画作|painting|original-private-id/)
    assert.ok(!JSON.stringify(other).includes(card.id))
  }
  return view.receipts
}

test('Kid sees the stolen card immediately, even when the same response advances to navigation',t=>{
  const room = table(t)
  const [victim,,,,,kid] = room.r.players
  victim.hand = [painting()]
  room.passTo(kid)
  const result = room.play(kid,'mug',demand(victim))
  assert.equal(result.phase,'navigate')
  assert.deepEqual(result.receipts,privateReceipt(room,kid,victim,'steal'))
})

test('accepted random mug produces a single private receipt on sync, cleared on the next deal',t=>{
  const room = table(t)
  const [a,b] = room.r.players
  b.hand = [painting()]
  assert.deepEqual(room.play(a,'mug',demand(b)).receipts,[])
  assert.deepEqual(room.play(b,'accept').receipts,[])
  const saved = privateReceipt(room,a,b,'mug')
  assert.deepEqual(room.sync(a).receipts,saved)
  room.passTo()
  room.r.birds = 3
  room.r.nav.unshift(room.r.nav.splice(room.r.nav.findIndex(c=>c.bird===1),1)[0])
  room.play(room.active(),'nav',{card:0})
  room.rematch()
  for (const p of room.r.players) assert.deepEqual(room.sync(p).receipts,[])
})

test('only a winning attacker receives a private receipt when a mug is contested', t=>{
  for (const win of [false,true]) {
    const room = table(t)
    const [a,b,c] = room.r.players
    b.hand = [painting()]
    room.play(a,'mug',demand(b))
    room.play(b,'refuse')
    if (win) room.play(c,'attack')
    for (const p of room.r.players) room.play(p,'done')
    if (win) privateReceipt(room,a,b,'mug')
    else {
      assert.deepEqual(room.sync(a).hand,[])
      assert.deepEqual(room.sync(a).receipts,[])
    }
  }
})

test('an unopposed mug on an unconscious passenger produces the same private notice',t=>{
  const room = table(t)
  const [a,b] = room.r.players
  b.hand = [painting()]
  b.wounds = roles[b.role].size
  const result = room.play(a,'mug',demand(b))
  assert.equal(result.phase,'action')
  assert.deepEqual(result.receipts,privateReceipt(room,a,b,'mug'))
})

test('a depleted hidden target or a face-up transfer never generates a hidden receipt', t=>{
  const {r,play,sync} = table(t)
  const [a,b,c] = r.players
  b.hand = [painting()]
  play(a,'mug',demand(b))
  play(b,'show',{card:b.hand[0].id})
  play(b,'accept')
  play(b,'give',{card:b.face[0].id,target:c.id})
  play(b,'mug',{card:c.face[0].id,target:c.id})
  play(c,'accept')
  assert.equal(b.face[0].kind,'painting')
  for (const p of r.players) assert.deepEqual(sync(p).receipts,[])
})

test('private gifts retain the original snapshot across later transfers and trim to 60 events', t=>{
  const room = table(t)
  const [a,b,c] = room.r.players
  b.hand = [painting()]
  const give = (p,q) => room.play(p,'give',{target:q.id,card:p.hand[0].id})
  give(b,a)
  const first = privateReceipt(room,a,b,'give')
  give(a,b)
  assert.deepEqual(room.sync(a).receipts,first)
  assert.notEqual(first[0].card.id,b.hand[0].id)
  for (let i=0; i<60; i++) { give(b,a); give(a,b) }
  const history = room.sync(a).receipts
  assert.equal(history.length,60)
  assert.equal(new Set(history.map(x=>x.card.id)).size,60)
  assert.ok(history[0].n > first[0].n)
  assert.ok(history.every((x,i) => !i || x.n > history[i-1].n))
  assert.deepEqual(room.sync(c).receipts,[])
})
