import test from 'node:test'
import assert from 'node:assert/strict'
import { request,rooms } from '../table.mjs'
import { roles,crew } from '../public/data.js'
import { formats,formatFor,rangeLabel,countCards } from '../public/formats.js'
import { guide } from '../public/guide.js'
import { choose } from '../bot.mjs'

// Temporary neutral seats for testing room capacity. No variant is selectable
// in the app until an actual definition is registered in public/formats.js.
function fixture(t,...keys) {
  const id = 'test'+keys.join('')
  const order=[...crew,...keys]
  for(const key of keys) roles[key] = {name:'测试位'+key, short:key, en:'Test', size:5, vp:5, skill:''}
  formats[id] = {
    ...formats.base, title:'测试桌'+keys.join(''), min:order.length, order,
    routes:Array.from({length:30},(_,i)=>({id:i+1,bird:1,over:'',thirst:'',row:false,fight:false}))
  }
  t.after(()=>{
    for(const key of keys) delete roles[key]
    delete formats[id]
    rooms.clear()
  })
  return id
}

const create = (format,practice=false) => request({op:'create',name:'测试房主',avatar:1,format,practice})
function send(seat, op, options={}) {
  return request({code:seat.state.code,op,...options}, seat.token).state
}

test('the default table remains 4–6 and the client cannot register a format or choose capacity', () => {
  assert.equal(formatFor().order.length,6)
  assert.equal(countCards(formatFor()),90)
  assert.equal(rangeLabel(formatFor()),'4 — 6')
  for(const invalid of [null,'not-installed','constructor','__proto__',{},['base']]){
    assert.throws(()=>create(invalid),/未开放/)
  }
  const host=create()
  assert.equal(host.state.format,'base')
  for(let i=1;i<=5;i++) send(host,'addBot')
  assert.throws(()=>send(host,'addBot',{max:7,format:'testX'}),/满员/)
  rooms.clear()
})

test('two seven-seat configurations stay separate, including private views, reconnects and rematches',t=>{
  const keys=['X','Y']
  const hosts=keys.map(key=>create(fixture(t,key)))
  for(const [i,host] of hosts.entries()){
    const {code,format}=host.state
    const seats=[host]
    for(let j=1;j<=6;j++){
      if(j===6)assert.throws(()=>send(host,'start'),/需要 7 名玩家/)
      const p=request({op:'join',code,avatar:j%6,name:'测试'+j,format:'base'})
      assert.equal(p.state.format,format)
      seats.push(p)
      send(p,'ready')
    }
    assert.throws(()=>request({op:'join',name:'第八位',avatar:0,code}),/满员/)
    assert.throws(()=>send(host,'addBot'),/满员/)
    const s=send(host,'start',{format:'base'})
    assert.equal(s.players.length,7)
    assert.deepEqual(s.players.map(p=>p.role),[...crew,keys[i]])
    assert.equal(s.format,format)
    const seen=seats.map(seat=>send(seat,'sync'))
    for (const field of ['love','hate']) {
      assert.deepEqual(new Set(seen.map(view=>view[field])),new Set([...crew,keys[i]]))
    }
    assert.equal(seen.filter(q=>q.pool.length===7).length,1)
    assert.ok(seen.every(q=>q.hand.length===1 && q.players.every(p=>!('hand' in p || 'love' in p || 'hate' in p))))
    const again=send(seats.at(-1),'sync')
    assert.deepEqual(again.hand,seen.at(-1).hand)
    assert.equal(again.format,format)
    assert.equal(again.self,seen.at(-1).self)
    assert.match(guide(format),new RegExp('测试位'+keys[i]))
    assert.doesNotMatch(guide(format),new RegExp('测试位'+keys[1-i]))
    // Exercise all seven seats through a complete match, including a reset.
    let current=s
    for (let turn=0;turn<350&&!current.results;turn++) {
      const actor=seats.find(seat=>seat.state.self===current.active) ||
        seats.find(seat=>send(seat,'sync').moves.some(m=>m.op==='done'))
      assert.ok(actor)
      const view=send(actor,'sync')
      const move=['supply','row','steer','nav','done'].map(op=>view.moves.find(m=>m.op===op)).find(Boolean)
      assert.ok(move)
      current=send(actor,'play',{step:view.step,move})
    }
    assert.equal(current.results.length,7)
    assert.equal(current.birds,4)
    const lobby=send(host,'again')
    assert.equal(lobby.started,false)
    assert.equal(lobby.format,format)
    assert.equal(lobby.players.length,7)
  }
})

function playPractice(host,count){
  let state=host.state
  assert.equal(state.players.filter(p=>p.bot).length,count-1)
  assert.equal(new Set(state.players.map(p=>p.name)).size,count)
  assert.ok(state.players.every(p=>Number.isInteger(p.avatar)&&p.avatar>=0&&p.avatar<8))
  assert.equal(new Set(state.players.map(p=>p.avatar)).size,count)
  for(let i=0;i<500&&!state.results;i++){
    const move=choose(state)
    assert.ok(move)
    state=send(host,'play',{step:state.step,move})
  }
  assert.equal(state.results.length,count)
  assert.equal(state.format,host.state.format)
}

test('seventh seat works when a single human fills all other seats with bots',t=>{
  playPractice(create(fixture(t,'X'),true),7)
})

test('eight human seats have distinct private views and can rejoin their own seat',t=>{
  const format=fixture(t,'X','Y')
  const host=create(format)
  const {code}=host.state
  const seats=[host]
  for(let i=1;i<8;i++){
    if(i===7)assert.throws(()=>send(host,'start'),/需要 8 名玩家/)
    const seat=request({op:'join',code,avatar:i%6,name:'测试'+i})
    send(seat,'ready')
    seats.push(seat)
  }
  send(host,'start')
  const views=seats.map(seat=>send(seat,'sync'))
  assert.equal(new Set(views.map(v=>v.self)).size,8)
  assert.equal(new Set(views.map(v=>v.hand[0].id)).size,8)
  assert.equal(views.filter(v=>v.pool.length===8).length,1)
  assert.ok(views.every(v=>v.players.every(p=>!('hand' in p || 'love' in p || 'hate' in p))))
  const rejoined=send(seats.at(-1),'sync')
  assert.equal(rejoined.self,views.at(-1).self)
  assert.deepEqual(rejoined.hand,views.at(-1).hand)
})

test('eight-seat practice finishes even when the human uses a default bot name',t=>{
  const format=fixture(t,'X','Y')
  const host=request({op:'create',format,practice:true,name:'海岬',avatar:0})
  assert.equal(host.state.format,format)
  assert.deepEqual(new Set(host.state.players.map(p=>p.role)),new Set([...crew,'X','Y']))
  playPractice(host,8)
  const lobby=send(host,'again')
  assert.equal(lobby.players.length,8)
  assert.throws(()=>send(host,'addBot'),/满员/)
  assert.throws(()=>request({op:'join',code:lobby.code,name:'第九位',avatar:0}),/满员/)
})
