import { test, afterEach } from 'node:test'
import assert from 'node:assert/strict'
import { request, rooms } from '../table.mjs'
import { choose } from '../bot.mjs'

afterEach(() => rooms.clear())

function openRoom(count = 1, practice = false) {
  const owner = request({op:'create', name:'渔火', avatar:0, practice})
  const {code} = owner.state
  const join = name => request({op:'join', code, name, avatar:1})
  const seats = [owner]
  for (let i = 1; i < count; i++) seats.push(join('船客' + i))
  const send = (seat, op, data = {}) => request({code, op, ...data}, seat.token)
  const run = (seat, op = 'sync', data) => send(seat, op, data).state
  const play = (seat, state, move) => run(seat, 'play', {step:state.step, move})
  const byId = id => seats.find(s => s.state.self === id)
  const start = () => {
    for (const seat of seats.slice(1)) run(seat, 'ready')
    return run(owner, 'start')
  }
  return {owner, code, seats, join, send, run, play, byId, start}
}

test('lobby requires 4–6 seats, unique names, a host and ready guests', () => {
  const {owner, seats, join, run} = openRoom(3)
  const [,a,b] = seats
  assert.throws(() => join('  渔火  '), /昵称/)
  assert.throws(() => run(owner, 'ready'))
  assert.throws(() => run(a, 'start'), /房主/)
  assert.throws(() => run(a, 'addBot'))
  assert.throws(() => run(owner, 'start'), /准备/)
  run(a, 'ready')
  run(b, 'ready')
  assert.throws(() => run(owner, 'start'), /4 至 6/)
  const bot = run(owner, 'addBot').players.find(p => p.bot)
  assert.ok(bot.ready)
  assert.throws(() => run(a, 'removeBot', {target:bot.id}))
  assert.equal(run(owner, 'removeBot', {target:bot.id}).players.length, 3)
  for (let i = 0; i < 3; i++) run(owner, 'addBot')
  assert.throws(() => join('第七人'), /满员/)
  assert.throws(() => run(owner, 'addBot'), /满员/)
  run(a, 'ready')
  assert.throws(() => run(owner, 'start'), /准备/)
  run(a, 'ready')
  const state = run(owner, 'start')
  assert.equal(state.players.length, 6)
  assert.ok(state.started)
  assert.throws(() => join('迟到'), /中途/)
  assert.throws(() => run(a, 'ready'))
  assert.throws(() => run(owner, 'again'), /结算/)
})

test('rejoining needs the original token; only the active seat sees supplies and routes', () => {
  const {owner, seats, code, start, run, play, byId} = openRoom(4)
  const otherRoom = openRoom()
  assert.throws(() => run(otherRoom.owner), {status:401})
  assert.throws(() => request({op:'sync', code}), {status:401})
  let state = start()
  const first = byId(state.active)
  const peer = seats.find(seat => seat !== first)
  const initial = run(first)
  assert.equal(initial.pool.length, 4)
  const visible = run(peer)
  assert.deepEqual(visible.pool, [])
  assert.equal(visible.hand.length, 1)
  for (const p of visible.players) {
    for (const field of ['token','hand','love','hate']) assert.ok(!(field in p))
  }
  for (const field of ['nav','pile','discard']) assert.ok(!(field in visible))
  const serialized = JSON.stringify(visible)
  for (const s of seats) assert.ok(!serialized.includes(s.token))
  for (const c of [...initial.hand, ...initial.pool]) assert.ok(!serialized.includes(c.id))
  const reconnect = run(first)
  assert.deepEqual(reconnect.hand, initial.hand)
  assert.deepEqual(reconnect.pool, initial.pool)
  assert.equal(reconnect.love, initial.love)
  assert.equal(reconnect.hate, initial.hate)
  assert.equal(reconnect.self, initial.self)
  for (let i = 0; i < 4; i++) {
    const seat = byId(state.active)
    const view = run(seat)
    state = play(seat, view, view.moves.find(m => m.op === 'supply'))
  }
  assert.equal(state.active, first.state.self)
  const row = play(first, state, {op:'row'})
  assert.equal(row.options.length, 2)
  assert.deepEqual(run(first).options, row.options)
  assert.deepEqual(run(peer).options, [])
  assert.throws(() => play(peer, row, {op:'steer', mask:1}), {status:409})
  const action = play(first, row, {op:'steer', mask:1})
  const card = action.hand[0]
  const receiver = peer.state.self
  const observer = seats.find(s => s !== first && s !== peer)
  const after = play(first, action, {op:'give', card:card.id, target:receiver})
  const received = run(peer).hand.at(-1)
  assert.equal(received.kind, card.kind)
  assert.notEqual(received.id, card.id)
  for (const snapshot of [after, run(observer)]) {
    assert.ok(!JSON.stringify(snapshot).includes(received.id))
    assert.ok(!JSON.stringify(snapshot).includes(card.id))
  }
  assert.equal(run(owner).step, after.step)
})

test('chat changes rev only; competing moves require a fresh step; clients cannot score', () => {
  const {owner, seats, start, run, send, play} = openRoom(5)
  const peer = seats[1]
  const state = start()
  const other = run(peer)
  assert.equal(state.players.length, 5)
  const chat = run(peer, 'chat', {text:'  分享淡水  '})
  assert.equal(chat.step, state.step)
  assert.ok(chat.rev > state.rev)
  assert.equal(run(owner).log.at(-1).text, '分享淡水')
  assert.deepEqual(send(owner, 'sync', {rev:chat.rev}).online.sort(), state.players.map(p => p.id).sort())
  const reveal = s => ({op:'show', card:s.hand[0].id})
  assert.throws(() => play(peer, state, reveal(state)), {status:409})
  const updated = play(owner, state, reveal(state))
  assert.equal(updated.step, state.step + 1)
  assert.throws(() => play(peer, other, reveal(other)), {status:409})
  assert.deepEqual(run(peer).hand, other.hand)
  const fresh = play(peer, updated, reveal(other))
  assert.equal(fresh.hand.length, 0)
  for (const seat of [owner, peer]) {
    assert.throws(() => run(seat, 'score', {delta:100}), /无效操作/)
    assert.throws(() => play(seat, fresh, {op:'score', delta:100}), {status:409})
  }
  assert.equal(run(owner).step, fresh.step)
  assert.equal(run(owner).results, null)
  for (let i = 0; i < 125; i++) run(peer, 'chat', {text:'消息' + i})
  const last = run(owner)
  assert.equal(last.step, fresh.step)
  assert.equal(last.log.length, 120)
  assert.equal(last.log.at(-1).text, '消息124')
})

test('offline seats require 30 seconds and host approval, then recover on reconnect', () => {
  const {owner, seats, code, start, run, byId} = openRoom(4)
  const initial = start()
  const target = initial.active
  const offline = byId(target)
  const newHost = seats.find(s => s !== owner && s !== offline)
  const other = seats.find(s => s !== newHost && s !== offline)
  const raw = id => rooms.get(code).players.find(p => p.id === id)
  assert.throws(() => run(newHost, 'claim'), /30 秒/)
  raw(owner.state.self).seen = Date.now() - 31000
  assert.equal(run(newHost, 'claim').host, newHost.state.self)
  raw(target).seen = Date.now() - 20000
  assert.equal(run(newHost).players.find(p => p.id === target).online, false)
  assert.throws(() => run(newHost, 'auto', {target}), /30 秒/)
  raw(target).seen = Date.now() - 31000
  assert.throws(() => run(other, 'auto', {target}), /房主/)
  const managed = run(newHost, 'auto', {target})
  assert.equal(managed.players.find(p => p.id === target).auto, true)
  assert.notEqual(managed.active, target)
  const back = run(offline)
  const me = back.players.find(p => p.id === target)
  assert.equal(back.self, target)
  assert.equal(me.auto, false)
  assert.equal(me.online, true)
  assert.equal(back.hand.length, 2)
})

test('leaving forfeits the seat, transfers host and deletes the last-human room', () => {
  const {owner, seats, code, send, run, start} = openRoom(4)
  start()
  assert.deepEqual(send(owner, 'leave'), {left:true})
  assert.throws(() => run(owner), {status:401})
  const state = run(seats[1])
  assert.notEqual(state.host, owner.state.self)
  assert.ok(state.players.find(p => p.id === owner.state.self).bot)
  for (const seat of seats.slice(1)) send(seat, 'leave')
  assert.ok(!rooms.has(code))
  assert.throws(() => run(owner), {status:404})
})

test('one human using legal bot decisions can finish practice, score and restart', () => {
  const {owner, run, play} = openRoom(1, true)
  let s = owner.state
  assert.equal(s.players.filter(p => p.bot).length, 5)
  for (let i = 0; i < 300 && !s.results; i++) {
    const move = choose(s)
    assert.ok(move, 'waiting for a human move in ' + s.phase)
    s = play(owner, s, move)
  }
  assert.equal(s.phase, 'end')
  assert.equal(s.birds, 4)
  assert.equal(s.results.length, 6)
  assert.deepEqual(s.moves, [])
  assert.deepEqual(run(owner).results, s.results)
  for (const [i, p] of s.results.entries()) {
    assert.equal(p.total, p.survival + p.love + p.hate + p.loot)
    if (i) assert.ok(s.results[i - 1].total >= p.total)
  }
  const lobby = run(owner, 'again')
  assert.equal(lobby.started, false)
  assert.equal(lobby.players.length, 6)
  for (const field of ['hand','results','love','hate']) assert.ok(!(field in lobby))
  const fresh = run(owner, 'start')
  assert.equal(fresh.started, true)
  assert.equal(fresh.results, null)
  assert.equal(fresh.self, s.self)
  assert.equal(fresh.code, s.code)
  assert.ok(fresh.step > s.step)
})

test('an offline lobby seat can be released and simultaneous acknowledgements commute', () => {
  const {owner,seats,code,run,start,byId,play}=openRoom(5)
  const old=seats.pop()
  const r=rooms.get(code)
  const target=old.state.self
  assert.throws(()=>run(owner,'removeOffline',{target}))
  r.players.find(p=>p.id===target).seen-=32000
  run(owner,'removeOffline',{target})
  assert.throws(()=>run(old,'sync'))
  let s=start()
  function act(op,extra={}) {
    const p=byId(s.active),v=run(p)
    s=play(p,v,v.moves.find(m=>m.op===op&&Object.keys(extra).every(key=>m[key]===extra[key])))
  }
  while(s.phase==='supply')act('supply')
  act('swap')
  act('refuse')
  const same=seats.map(seat=>run(seat))
  for(const [i,seat] of seats.entries())s=play(seat,same[i],{op:'done'})
  assert.notEqual(s.phase,'fight')
})
