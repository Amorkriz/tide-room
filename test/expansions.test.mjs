import test from 'node:test'
import assert from 'node:assert/strict'
import {setup,move,moves,viewGame,score} from '../game.mjs'
import {roles,strength,awake,alive} from '../public/data.js'
import {formatFor,countCards} from '../public/formats.js'
import {guide} from '../public/guide.js'

const item=(kind,id=kind)=>({id,kind})
function room(format,n){
  const players=Array.from({length:n},(_,i)=>({id:String(i+1),name:'旅客'+i}))
  const r={format,players,log:[],seq:0}
  setup(r)
  return r
}
const view=(r,p)=>structuredClone(viewGame(r,p))
const has=(r,p,op)=>moves(r,p).some(m=>m.op===op)
const act=(r,p,op,card,target)=>move(r,p,{op,card,target:target?.id})
function scene(start='L'){
  const r=room('both',8)
  const cast=Object.fromEntries(r.players.map(p=>[p.role,p]))
  const active=cast[start].id
  Object.assign(r,{phase:'action',active,turn:r.order.indexOf(active),pool:[]})
  for(const p of r.players)p.hand=[]
  return {r,...cast}
}
function finish(r){
  const phase=r.phase
  for(let i=0;i<8&&r.phase===phase;i++){
    const p=r.players.find(q=>has(r,q,'done'))
    assert.ok(p,phase)
    act(r,p,'done')
  }
  assert.notEqual(r.phase,phase)
}
function sail(r,attributes){
  const pilot=r.players.at(-1)
  Object.assign(r,{phase:'navigate',active:pilot.id,options:[{id:99,over:'',thirst:'',bird:0,row:false,fight:false,...attributes}]})
  act(r,pilot,'nav',r.options[0].id)
}
for(const [format,order,nav,stock,total] of [
  ['base','LSCMFK',24,42,90],['cannibal','LSCMFDK',28,44,100],
  ['courage','LSCMWFK',27,45,100],['both','LSCMWFDK',31,47,110]
]){
  test(format+' deals exactly its own roles, relationships, provisions and navigation at every player count',()=>{
    const f=formatFor(format)
    assert.equal(countCards(f),total)
    assert.equal(f.order.join(''),order)
    assert.equal(guide(format).includes('跟饮'),order.includes('W'))
    assert.equal(guide(format).includes('人吃人'),order.includes('D'))
    for(let n=4;n<=order.length;n++){
      const r=room(format,n)
      const seated=r.players.map(p=>p.role)
      assert.deepEqual(seated,[...order].filter(key=>seated.includes(key)))
      for(const k of ['love','hate'])assert.deepEqual(r.players.map(p=>p[k]).sort(),[...seated].sort())
      const all=[...r.pile,...r.pool,...r.players.flatMap(p=>p.hand)]
      assert.equal(all.length,stock)
      assert.equal(new Set(all.map(c=>c.id)).size,stock)
      for(const [k,count] of [['wine',order.includes('W')?3:0],['cannibal',+order.includes('D')],['medical',order.includes('D')?4:3]]){
        assert.equal(all.filter(c=>c.kind===k).length,count)
      }
      assert.equal(r.nav.length,nav)
      assert.equal(new Set(r.nav.map(c=>c.id)).size,nav)
      assert.ok(r.nav.every(c=>[...c.thirst,...c.over].every(k=>order.includes(k))))
      assert.equal(r.nav.find(c=>c.id===24).over,order)
      assert.equal(r.nav.find(c=>c.id===23).thirst,order)
    }
  })
}
test('doctor can keep or discard a kit, cannot revive the dead, loses exposed kit overboard',()=>{
  for(const op of ['special','discardKit']){
    const {r,D,K,S}=scene('D')
    K.wounds=roles.K.size
    S.wounds=roles.S.size+1
    D.hand=[item('medical'),item('medical','spare')]
    assert.throws(()=>act(r,D,op,'medical',S))
    act(r,D,op,'medical',K)
    assert.ok(awake(K))
    assert.equal(D.face.length,Number(op==='special'))
    assert.equal(r.active,K.id)
    sail(r,{over:'D',thirst:'L'})
    finish(r)
    assert.equal(D.face.length,0)
    assert.equal(D.hand[0].id,'spare')
    assert.equal(r.discard.filter(c=>c.kind==='medical').length,1)
  }
})
test('consumption removes only a dead seat and heals unconscious survivors before the next turn',()=>{
  const {r,L,C,S,D,K,M}=scene()
  S.wounds=roles.S.size
  K.wounds=roles.K.size+1
  M.lost=true
  D.wounds=roles.D.size+1
  L.wounds=2
  L.hand=[item('cannibal')]
  K.face=[item('cash')]
  K.hand=[item('jewels')]
  assert.deepEqual(moves(r,L).filter(m=>m.op==='special').map(m=>m.target).sort(),[K.id,D.id].sort())
  act(r,L,'special','cannibal',K)
  assert.equal(r.phase,'object')
  assert.equal(has(r,L,'oppose'),false)
  assert.equal(has(r,S,'oppose'),false)
  assert.equal(has(r,C,'oppose'),true)
  finish(r)
  assert.equal(r.active,S.id)
  assert.equal(L.wounds,1)
  assert.equal(C.wounds,0)
  assert.ok(awake(S)&&K.lost&&!alive(D)&&!D.lost)
  assert.equal(score(r,K).loot,0)
  assert.equal(r.discard.length,3)
})
test('opponent attacks, ties favor the user, and combat injuries precede recovery',()=>{
  for(const wins of [true,false]){
    const {r,L,C,S,D,K}=scene()
    L.hand=[item('cannibal')]
    K.wounds=4
    S.wounds=1
    const attacker=wins?C:D
    act(r,L,'special','cannibal',K)
    act(r,attacker,'oppose')
    assert.deepEqual(r.fight,{attack:[attacker.id],defend:[L.id]})
    finish(r)
    assert.equal(K.lost,!wins)
    assert.equal(S.wounds,wins?1:0)
    assert.equal(L.wounds,wins?1:0)
    assert.equal(attacker.wounds,0)
    assert.ok(attacker.fought&&L.fought)
    assert.equal(r.discard.filter(c=>c.kind==='cannibal').length,1)
  }
})
test('sole conscious user can resolve without waiting for an opponent',()=>{
  const {r,L,K}=scene()
  for(const p of r.players)if(p!==L)p.wounds=roles[p.role].size
  K.wounds++
  L.hand=[item('cannibal')]
  act(r,L,'special','cannibal',K)
  assert.equal(r.phase,'action')
  assert.ok(K.lost)
  assert.equal(r.players.filter(awake).length,7)
})
test('exposure is optional, a sip persists across transfers and does not count as a wound',()=>{
  const {r,L,C,W}=scene()
  L.hand=[item('wine'),item('wine','second')]
  act(r,L,'show','wine')
  assert.equal(strength(L),4)
  act(r,L,'drink','wine')
  assert.equal(strength(L),7)
  assert.equal(L.wounds,0)
  assert.equal(r.active,W.id)
  assert.deepEqual(moves(r,L),[])
  act(r,W,'share')
  assert.equal(strength(W),6)
  assert.equal(has(r,L,'drink'),false)
  act(r,L,'give','wine',C)
  assert.equal(strength(L),7)
  assert.equal(strength(C),7)
  act(r,C,'drink',C.face[0].id)
  assert.equal(r.phase,'action')
  assert.equal(strength(C),10)
  sail(r,{drinkers:true})
  assert.deepEqual(r.over,[L.id,C.id,W.id])
  finish(r)
  assert.equal(C.face.length,0)
  assert.equal(C.need,1)
  assert.equal(W.need,1)
  assert.equal(L.need,1)
  finish(r)
  assert.equal(L.wounds,2)
  assert.equal(L.drank,false)
  assert.equal(strength(W),3)
  assert.ok(has(r,L,'drink'))
})
test('following a drink never exposes a private supply pool or routes to Wong',()=>{
  for(const phase of ['row','navigate','supply']){
    const {r,L,W,C}=scene()
    r.phase=phase
    const prop=phase==='supply'?'pool':'options'
    r[prop]=[{id:'secret'}]
    C.hand=[item('wine')]
    act(r,C,'drink','wine')
    assert.equal(r.phase,'follow')
    assert.deepEqual(view(r,W)[prop],[])
    assert.deepEqual(view(r,W).moves,[{op:'share'},{op:'decline'}])
    assert.equal(JSON.stringify(view(r,W)).includes('secret'),false)
    act(r,W,'decline')
    assert.equal(r.active,L.id)
    assert.equal(r.phase,phase)
    assert.deepEqual(view(r,L)[prop],[{id:'secret'}])
  }
})
test('a fight reopens confirmations for drinks, no card exchange during fight',()=>{
  const {r,L,W,D}=scene()
  L.hand=[item('wine')]
  act(r,L,'swap',undefined,D)
  act(r,D,'refuse')
  act(r,D,'done')
  assert.equal(has(r,L,'give'),false)
  act(r,L,'drink','wine')
  act(r,W,'share')
  assert.deepEqual(r.done,[])
  assert.equal(view(r,L).fight.a,7)
  act(r,W,'defend')
  assert.equal(view(r,W).fight.d,10)
  finish(r)
  assert.equal(L.wounds,1)
  assert.ok(L.drank&&W.drank)
})
test('four thirst sources, immediate repeated water sharing, no extra card cost',()=>{
  const {r,W,C,S}=scene()
  W.drank=W.fought=W.rowed=true
  C.hand=[item('water','one'),item('water','two')]
  sail(r,{thirst:'WCS',row:true,fight:true})
  assert.equal(W.need,4)
  act(r,W,'done')
  act(r,C,'water','one',C)
  assert.equal(r.phase,'follow')
  assert.equal(C.need,0)
  act(r,W,'share')
  assert.equal(W.need,3)
  assert.deepEqual(r.done,[W.id])
  act(r,C,'water','two',S)
  act(r,W,'share')
  assert.equal(W.need,2)
  assert.equal(S.need,0)
  assert.equal(r.discard.length,2)
  finish(r)
  assert.equal(W.wounds,2)
  assert.equal(r.day,2)
})
test('last shared water closes the day, a direct gift cannot double its effect',()=>{
  const {r,W,C}=scene()
  W.drank=true
  C.hand=[item('water','one'),item('water','two')]
  sail(r,{thirst:'WC'})
  act(r,C,'water','one',W)
  assert.equal(W.need,1)
  assert.equal(r.phase,'thirst')
  act(r,C,'water','two',C)
  act(r,W,'share')
  assert.equal(r.day,2)
  assert.equal(r.follow,null)
  assert.equal(W.need,0)
  assert.equal(W.wounds,0)
})

test('seven printed expansion routes and their smaller pack variants resolve the indicated symbols',()=>{
  const doctor=[
    ['D','SF',0,false,false],['D','CD',0,true,false],
    ['D','CM',1,true,true],['D','MD',0,false,true]
  ]
  const wong=[
    ['drinkers','CWFDK',0,false,true],['W','LSMF',0,false,false],['W','CMFD',1,true,false]
  ]
  for(const key of ['cannibal','courage','both']){
    const f=formatFor(key)
    const printed=[...(key!=='courage'?doctor:[]),...(key!=='cannibal'?wong:[])]
    const removeMissing=s=>[...s].filter(k=>f.order.includes(k)).join('')
    const third=f.routes[2]
    assert.equal(third.thirst,f.order.filter(k=>k!=='K').join(''))
    assert.equal(third.bird,-1)
    printed.forEach(([wet,thirst,bird,row,fight],i)=>{
      const n=f.routes[i+24]
      assert.equal(n.id,i+25)
      assert.deepEqual([n.drinkers?'drinkers':n.over,n.thirst,n.bird,n.row,n.fight],
                       [wet,removeMissing(thirst),bird,row,fight])
      const r=room(key,f.order.length)
      for(const p of r.players)Object.assign(p,{fought:true,rowed:true,drank:p.role==='W'})
      sail(r,n)
      assert.equal(r.birds,bird)
      assert.deepEqual(r.over,r.players.filter(p=>wet==='drinkers'?p.drank:wet===p.role).map(p=>p.id))
      finish(r)
      for(const p of r.players)assert.equal(p.need,+thirst.includes(p.role)+ +row+ +fight+ +p.drank)
    })
  }
})
