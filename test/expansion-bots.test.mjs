import test from 'node:test'
import assert from 'node:assert/strict'
import { choose } from '../bot.mjs'
import { setup, move, viewGame } from '../game.mjs'
import { request, rooms } from '../table.mjs'
import { roles } from '../public/data.js'

const item = (kind, id = kind) => ({kind, id})

// The engine creates the seats. Only replace the cards and relationships that
// would otherwise make a particular tactical situation depend on the shuffle.
function scenario(phase, role) {
  const players = Array.from({length:8}, (_,i) => ({id:String(i+1),name:'玩家'+i}))
  const r = {format:'both',players,log:[],seq:0}
  setup(r)
  for (const p of players) Object.assign(p,{hand:[],love:p.role,hate:'F'})
  const seats = Object.fromEntries(players.map(p => [p.role,p]))
  Object.assign(r,{phase,active:seats[role]?.id ?? null,pool:[],turn:phase === 'action' ? players.indexOf(seats[role]) : 0})
  function play(p, op) {
    const state = viewGame(r,p)
    const action = choose(state)
    assert.ok(state.moves.includes(action), p.role+' must choose its own legal move during '+state.phase)
    assert.equal(action.op,op)
    move(r,p,action)
    return action
  }
  return {r,play,...seats}
}

test('doctor picks a reusable kit, revives a loved one and keeps the kit', () => {
  const {r,D,K,play} = scenario('supply','D')
  D.love = K.role
  r.pool = [item('water'),item('medical')]
  assert.equal(play(D,'supply').card,'medical')
  play(K,'supply')
  for(const p of r.players.slice(0,r.players.indexOf(D))) move(r,p,{op:'pass'})
  K.wounds = roles.K.size
  assert.equal(play(D,'special').target,K.id)
  assert.equal(K.wounds,roles.K.size-1)
  assert.equal(D.face[0].kind,'medical')
})

test('bots weigh group healing, opposition and support in a contested action', () => {
  const {r,L,M,C,K,S,play} = scenario('action','L')
  K.wounds = roles.K.size + 1
  S.wounds = roles.S.size
  L.hand.push(item('cannibal'))
  L.love = S.role
  C.love = S.role
  M.hate = S.role
  assert.equal(play(L,'special').target,K.id)
  assert.equal(r.phase,'object')
  play(C,'done')
  play(M,'oppose')
  assert.equal(r.phase,'fight')
  play(C,'defend')
})

test('wine breaks a tied attack and Wong can share it to restore a defensive tie', () => {
  const {r,C,L,M,W,play} = scenario('fight')
  r.offer = {from:C.id,to:M.id,card:'seat'}
  r.fight = {attack:[C.id,L.id],defend:[M.id,W.id]}
  C.hand.push(item('wine'))
  play(C,'drink')
  assert.equal(r.phase,'follow')
  play(W,'share')
  assert.equal(r.phase,'fight')
  assert.ok(C.drank && W.drank)
  play(W,'done')
  play(C,'done')
})

test('bots avoid futile drinking and decline an unrelated wine offer', () => {
  const {r,K,M,W,play} = scenario('fight')
  r.offer = {from:K.id,to:M.id,card:'seat'}
  r.fight = {attack:[K.id],defend:[M.id]}
  K.hand.push(item('wine'))
  play(K,'done')
  assert.ok(!K.drank)
  move(r,K,{op:'drink',card:'wine'})
  play(W,'decline')
  assert.ok(!W.drank)
})

test('Wong shares water once per use, including after drinking wine', () => {
  const {r,C,W,M,play} = scenario('thirst')
  W.drank = true
  M.need = 1
  W.need = C.need = 2
  C.hand.push(item('water','a'),item('water','b'))
  for (const left of [1,0]) {
    play(C,'water')
    play(W,'share')
    assert.equal(W.need,left)
    assert.equal(C.need,left)
    assert.equal(r.phase,'thirst')
  }
})

test('a navigator who had wine avoids a route that puts drinkers overboard', () => {
  const {r,D,play} = scenario('navigate','D')
  D.drank = true
  const safe = {id:2,bird:0,thirst:'',over:'',row:false,fight:false}
  r.options = [{...safe,id:1,drinkers:true},safe]
  assert.equal(play(D,'nav').card,2)
})

for (const [format,count] of [['cannibal',7],['courage',7],['both',8]]) {
  test(format + ' practice progresses through every bot decision and scores', t => {
    const {token,state} = request({op:'create',name:'海岬',avatar:0,practice:true,format})
    const {code} = state
    t.after(() => rooms.delete(code))
    let s = state
    for (let i=0; i<500 && !s.results; i++) {
      const action = choose(s)
      assert.ok(s.moves.includes(action),'stuck at '+s.phase+' on day '+s.day)
      s = request({op:'play',code,step:s.step,move:action},token).state
    }
    assert.equal(s.phase,'end')
    assert.equal(s.results.length,count)
    assert.equal(s.birds,4)
  })
}
