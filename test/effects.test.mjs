import test from 'node:test'
import assert from 'node:assert/strict'
import { changes } from '../public/effects.js'
import { vignette } from '../public/voyage.js'

function state(rev, more = {}) {
  return {
    code:'TEST', self:'p', started:true, day:1, phase:'action',
    rev, step:rev, active:'p', birds:0, options:[], hand:[],
    players:['p','q'].map((id,i) => ({id,role:i?'M':'L',wounds:0,need:0})),
    ...more
  }
}

test('sound and motion ignore reconnects, stale views, chat and confirmation-only syncs', () => {
  const s = state(3)
  assert.equal(changes(null,s,'sync'),undefined)
  assert.equal(changes(s,state(2),'sync'),undefined)
  assert.equal(changes(s,state(3),'sync'),undefined)
  assert.equal(changes(s,state(4,{self:'q'}),'sync'),undefined)
  assert.equal(changes(s,state(4,{code:'NEXT'}),'sync'),undefined)
  assert.equal(changes(s,state(4,{step:3,done:['p']}),'sync'),undefined)
  assert.equal(changes(s,state(4,{step:3,log:[{text:'第 4 只海鸟出现',who:'船长'}]}),'chat'),undefined)
  assert.equal(changes(s,state(4,{log:[{text:'落水'}]}),'sync'),undefined)
})

test('an active deal, a new turn, and drawing two routes have distinct cues', () => {
  const deal = state(1,{phase:'supply',hand:[{id:'fresh'}]})
  const open = changes(null,deal,'create')
  assert.deepEqual(open.cards,['fresh'])
  assert.equal(open.cue,'deal')
  const action = state(2,{hand:deal.hand})
  assert.equal(changes(deal,action,'play').cue,'turn')
  const row = state(3,{phase:'row',options:[{},{}]})
  const event = changes(action,row,'play',{op:'row'})
  assert.equal(event.routes,2)
  assert.equal(event.cue,'row')
  assert.equal(changes(row,{...row,rev:4,step:4,options:row.options},'sync'),undefined)
  assert.equal(changes(action,state(3,{phase:'action',active:'q'}),'sync').cue,undefined)
  assert.equal(changes(action,state(3,{phase:'action',day:2}),'sync').cue,'turn')
})

test('track seat changes and damage by player, never by position or hidden card type', () => {
  const prior = state(5,{phase:'fight',active:null})
  const next = state(6)
  next.players.reverse()
  next.players[0].wounds = 1
  const plan = changes(prior,next,'sync')
  assert.deepEqual(plan.HP,[['q',-1]])
  assert.deepEqual(plan.swaps,['q','p'])
  assert.equal(plan.cue,'hit')
  const received = state(7,{hand:[{id:'card',kind:'water'}]})
  assert.deepEqual(changes(next,received,'sync'),changes(next,{...received,hand:[{id:'card',kind:'cash'}]},'sync'))
})

test('a batch of computer moves ends in one scene and rescue takes precedence', () => {
  const prior = state(1)
  const fight = state(2,{phase:'fight',active:null})
  assert.equal(changes(prior,fight,'play').cue,'fight')
  const fall = state(3,{phase:'over',birds:1,over:['q'],active:null})
  assert.equal(changes(fight,fall,'sync').cue,'splash')
  assert.deepEqual(changes(fight,fall,'sync').wet,['q'])
  const thirsty = state(4,{phase:'thirst',active:null})
  thirsty.players[0].need = 1
  assert.equal(changes(thirsty,state(5,{day:2}),'play',{op:'water',target:'p'}).cue,'water')
  assert.equal(changes(prior,state(2,{birds:1}),'sync').cue,'gull')
  const end = state(6,{phase:'end',birds:4,results:[],active:null})
  assert.deepEqual(changes(fall,end,'play'),{arrive:true,cue:'rescue'})
  assert.equal(changes(end,{...end,rev:7,step:7},'sync'),undefined)
})

test('stage art is local, decorative, and only drawn in four relevant phases', () => {
  for (const phase of ['row','over','navigate','end']) {
    const art = vignette(phase)
    assert.match(art,/^<svg .*aria-hidden="true"/)
    assert.doesNotMatch(art,/href=|<script|<image/)
  }
  assert.equal(vignette('fight'),'')
})

test('wine has its own cue, sharing water animates only the person who followed',()=>{
  const start=state(1)
  const prompt=state(2,{phase:'follow',follow:{kind:'wine'}})
  prompt.players[1].drank=true
  const plan=changes(start,prompt,'sync')
  assert.equal(plan.cue,'wine')
  assert.deepEqual(plan.wine,['q'])
  const water=state(3,{phase:'follow',follow:{kind:'water'}})
  water.players[0].need=2
  const after=state(4,{phase:'thirst'})
  after.players[0].need=1
  const shared=changes(water,after,'play',{op:'share'})
  assert.deepEqual(shared.drink,['p'])
  assert.equal(shared.cue,'water')
})
