import test from 'node:test'
import assert from 'node:assert/strict'
import {request,rooms} from '../table.mjs'

function create() {
  const a=request({op:'create',name:'渔火',avatar:0})
  const code=a.state.code
  const b=request({op:'join',code,name:'青屿',avatar:1})
  const run=(who,op,opts={})=>request({code,op,...opts},who.token).state
  return {a,b,code,run}
}
test('private hands, room isolation, reconnect and private transfer',()=>{
  const {a,b,code,run}=create()
  const owner=run(a,'deal',{count:1,custom:'甲\n乙\n丙'})
  const peer=run(b,'sync')
  const c=owner.hand[0]
  assert.ok(!JSON.stringify(peer).includes(c.label))
  assert.ok(!JSON.stringify(peer).includes(c.id))
  assert.ok(!JSON.stringify(peer).includes(a.token))
  assert.ok(!JSON.stringify(peer).includes(b.token))
  assert.ok(!('pile' in peer))
  assert.throws(()=>run(b,'play',{card:c.id}),/移走/)
  assert.throws(()=>request({code,op:'sync'},create().a.token),/座位/)
  assert.deepEqual(run(a,'sync').hand,owner.hand)
  run(a,'give',{target:peer.self,card:c.id})
  assert.equal(run(b,'sync').hand.at(-1).label,c.label)
  assert.ok(!JSON.stringify(run(a,'sync')).includes(c.label))
  assert.throws(()=>run(a,'give',{target:peer.self,card:c.id}),/移走/)
})
test('only the host can deal and failed deals leave existing hands intact',()=>{
  const {a,b,run}=create()
  const first=run(a,'deal',{count:5})
  assert.throws(()=>run(b,'deal',{count:1}),/房主/)
  assert.throws(()=>run(a,'deal',{count:2,custom:'一'}),/不够/)
  assert.deepEqual(run(a,'sync').hand,first.hand)
  run(a,'delegate',{target:b.state.self})
  assert.equal(run(b,'deal',{count:0}).host,b.state.self)
})
test('discard, take back, sweep and recycle preserve card counts',()=>{
  const {a,b,run}=create()
  const first=run(a,'deal',{custom:'一\n二\n三\n四',count:2})
  const [c,d]=first.hand
  run(a,'play',{card:c.id})
  const taken=run(b,'pick',{card:c.id})
  assert.equal(taken.hand.length,3)
  assert.notEqual(taken.hand.at(-1).id,c.id)
  run(a,'hide',{card:d.id})
  run(b,'play',{card:taken.hand[0].id})
  assert.equal(run(b,'sweep').discarded,2)
  assert.throws(()=>run(b,'recycle'))
  assert.equal(run(a,'recycle').remaining,2)
  assert.equal(run(a,'draw').remaining,1)
})
test('room capacity and nickname checks, host succession and invalidated seat',()=>{
  const {a,b,code,run}=create()
  const join=name=>request({op:'join',code,name,avatar:1})
  assert.throws(()=>join('青屿'),/昵称/)
  for(let n=0;n<6;n++)join('船客'+n)
  assert.throws(()=>join('满员'),/坐满/)
  run(a,'leave')
  assert.equal(run(b,'sync').host,b.state.self)
  assert.throws(()=>run(a,'sync'),/座位/)
})
test('claim requires a disconnected host and chat history stays bounded',()=>{
  const {a,b,run,code}=create()
  assert.throws(()=>run(b,'claim'))
  rooms.get(code).players[0].seen=Date.now()-31000
  assert.equal(run(b,'claim').host,b.state.self)
  for(let i=0;i<90;i++)run(a,'chat',{text:'消息'+i})
  assert.equal(run(b,'sync').log.length,80)
  assert.equal(run(b,'sync').log.at(-1).text,'消息89')
})
