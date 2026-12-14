import {randomInt, randomBytes} from 'node:crypto'
import {roles, items, cardName, alive, awake, strength, affected} from './public/data.js'
import {formatFor,rangeLabel} from './public/formats.js'

export function check(ok,message='无法进行这项操作',status=400){
  if(!ok) throw Object.assign(new Error(message),{status})
}
export function log(r,text,who){
  r.log.push({n:++r.seq,text,who})
  if(r.log.length>120)r.log.shift()
}
function shuffle(a){
  for(let i=a.length-1;i>0;i--){
    const j=randomInt(i+1)
    ;[a[i],a[j]]=[a[j],a[i]]
  }
  return a
}
const find=(r,id)=>r.players.find(p=>p.id===id)
const name=p=>roles[p.role].name
const cards=p=>[...p.hand,...p.face]
const has=(p,kind)=>p.face.some(c=>c.kind===kind)
const conscious=r=>r.players.filter(awake)
const ids=ps=>ps.map(p=>p.id)
const byRole=(r,k)=>r.players.find(p=>p.role===k)
const take=(p,id)=>{
  for(const a of [p.hand,p.face]){
    const i=a.findIndex(c=>c.id===id)
    if(i>=0)return a.splice(i,1)[0]
  }
  check(false,'这张牌已经不在原位',409)
}
const discard=(r,p,id)=>r.discard.push(take(p,id))
function transfer(p,t,c,expose=false){
  const up=expose||p.face.includes(c)
  take(p,c.id)
  // Hidden cards must not be traceable between seats. Exposed ones stay up.
  c.id=randomBytes(6).toString('hex')
  if(up)t.face.push(c)
  else t.hand.push(c)
}
// Keep private transfer details off the room log. The sequence links each
// receipt to its public event, even if several bots act before the next sync.
function receipt(r,to,from,method,card){
  to.receipts.push({n:r.seq,day:r.day,from:from.role,method,card:{...card}})
  if(to.receipts.length>60)to.receipts.shift()
}
function wounds(r,p,n){
  if(!n)return
  p.wounds+=n
  log(r,name(p)+' 受到 '+n+' 点伤害'+(!alive(p)?'，死亡':!awake(p)?'，昏迷':''))
}
function step(r,phase,active=null){
  r.phase=phase
  r.active=active
  r.done=[]
}
export function setup(r){
  const format=formatFor(r.format)
  check(format,'未开放这个版本')
  const {order,stock,routes,min}=format
  check(r.players.length>=min&&r.players.length<=order.length,'需要 '+rangeLabel(format,' 至 ')+' 名玩家')
  check(new Set(order).size===order.length&&order.every(k=>Object.hasOwn(roles,k)),'角色表不完整')
  const chosen=shuffle([...order]).slice(0,r.players.length)
  const loves=shuffle([...chosen]), hates=shuffle([...chosen])
  const pile=shuffle(Object.entries(stock).flatMap(([kind,spec])=>
    Array.from({length:spec.count},(_,i)=>({id:randomBytes(6).toString('hex'),kind,...(kind==='painting'?{value:i===0?2:3}:{})}))))
  Object.assign(r,{started:true,birds:0,day:0,pile,discard:[],nav:shuffle([...routes]),stack:[],
    options:[],pool:[],over:[],chum:0,current:null,previous:null,offer:null,fight:null,follow:null,results:null})
  for(const [i,p] of r.players.entries()){
    Object.assign(p,{role:chosen[i],love:loves[i],hate:hates[i],wounds:0,receipts:[],face:[],hand:[r.pile.shift()],lost:false})
  }
  r.players.sort((a,b)=>order.indexOf(a.role)-order.indexOf(b.role))
  log(r,'登船完毕，每人收到一张物资。爱恨关系仅本人可见。')
  beginDay(r)
}
export function score(r,p){
  const lover=byRole(r,p.love),enemy=byRole(r,p.hate)
  const survival=alive(p)&&enemy!==p?roles[p.role].vp:0
  const love=alive(lover)?roles[lover.role].vp:0
  // The designer's scoring example excludes the loved one from self-hate.
  const hate=(enemy===p?r.players.filter(x=>x!==p&&x!==lover):[enemy]).reduce((n,x)=>n+(!alive(x)?roles[x.role].size:0),0)
  const goods=p.lost?[]:cards(p)
  const count=k=>goods.filter(c=>c.kind===k).length
  const cash=count('cash')*(p.role==='C'?2:1)
  const gems=[0,1,4,8][count('jewels')]*(p.role==='L'?2:1)
  const art=goods.reduce((n,c)=>n+(c.value||0),0)*(p.role==='S'?2:1)
  const loot=cash+gems+art
  return {survival,love,hate,loot,total:survival+love+hate+loot}
}
function finish(r){
  step(r,'end')
  r.results=r.players.map(p=>({id:p.id,role:p.role,loved:p.love,hated:p.hate,...score(r,p)})).sort((a,b)=>b.total-a.total)
  const top=r.results[0].total
  log(r,'第 4 只海鸟出现，立即获救！'+r.results.filter(q=>q.total===top).map(q=>find(r,q.id).name).join('、')+' 获胜。')
}
function birds(r,n){
  r.birds=Math.max(0,r.birds+n)
  if(r.birds===4)finish(r)
}
function beginDay(r){
  r.day++
  for(const p of r.players)Object.assign(p,{rowed:false,fought:false,need:0,drank:false})
  r.order=ids(r.players.filter(p=>!p.lost)) // locked before any seat exchanges
  r.turn=0
  r.pool=r.pile.splice(0,conscious(r).length)
  log(r,'第 '+r.day+' 天 · '+(r.pool.length?'分配 '+r.pool.length+' 张补给':'没有可分配的补给'))
  if(r.pool.length)step(r,'supply',conscious(r)[0].id)
  else action(r)
}
function action(r){
  r.offer=r.fight=null
  while(r.turn<r.order.length && !awake(find(r,r.order[r.turn])))r.turn++
  if(r.turn<r.order.length)return step(r,'action',r.order[r.turn])
  const pilot=conscious(r).at(-1)
  r.compass=false
  r.options=r.stack.splice(0)
  if(pilot){
    step(r,'navigate',pilot.id)
    log(r,name(pilot)+' 在船尾掌舵')
  }else resolveNavigation(r,r.nav.shift() || r.options.shift())
}
function next(r){r.turn++;action(r)}
function resolveNavigation(r,card){
  r.nav.push(...r.options.splice(0))
  r.current=card
  log(r,'航海 '+String(card.id).padStart(2,'0')+' · '+(card.bird===1?'海鸟 +1':card.bird===-1?'海鸟 −1':'未见海鸟'))
  birds(r,card.bird)
  if(r.results)return
  r.ringThrown=false
  r.over=ids(card.drinkers?r.players.filter(p=>p.drank&&!p.lost):affected(card.over,r.players))
  r.chum=0
  const falling=r.over.map(id=>find(r,id))
  if(falling.length){
    log(r,falling.map(name).join('、')+' 落水')
    for(const p of falling)for(const c of p.face.filter(c=>c.kind==='chum'))chum(r,p,c.id)
    if(conscious(r).length){step(r,'over');return}
  }
  resolveOver(r)
}
function chum(r,p,id){
  discard(r,p,id)
  r.chum++
  r.done=[]
  log(r,name(p)+' 的鱼饵桶引来鲨鱼，所有落水者累计额外受 '+r.chum+' 伤')
}
function resolveOver(r){
  for(const id of r.over){
    const p=find(r,id),ring=has(p,'ring')
    if(alive(p))wounds(r,p,Number(!ring && p.role!=='F')+r.chum)
    if(!awake(p)&&!ring)p.wounds=Math.max(p.wounds,roles[p.role].size+1)
    if(!alive(p)){
      r.discard.push(...p.face.splice(0),...p.hand.splice(0))
      p.lost=true
      log(r,name(p)+' 葬身海中，移除座位和全部物资')
    }else{
      const dropped=p.face.filter(c=>c.kind!=='ring')
      r.discard.push(...dropped)
      p.face=p.face.filter(c=>c.kind==='ring')
      if(dropped.length)log(r,name(p)+' 失去明牌 '+dropped.map(cardName).join('、'))
    }
  }
  r.over=[]
  r.chum=0
  const c=r.current
  for(const p of r.players.filter(alive)){
    const amount=Number(c.thirst.includes(p.role))+Number(c.row&&p.rowed)+Number(c.fight&&p.fought)+Number(p.drank)
    const shade=p.face.some(x=>x.kind==='parasol'&&x.open)
    p.need=Math.max(0,amount-Number(shade))
  }
  const thirsty=r.players.filter(p=>p.need)
  if(thirsty.length)log(r,'口渴 · '+thirsty.map(p=>name(p)+' ×'+p.need).join('、'))
  if(thirsty.length&&conscious(r).length)return step(r,'thirst')
  endDay(r)
}
function endDay(r){
  for(const p of r.players)if(p.need)wounds(r,p,p.need)
  r.previous=r.current
  r.nav.push(r.current)
  r.current=null
  beginDay(r)
}
// Only the player drinks. The marker isn't part of the card and cannot be
// stolen, passed along with it or washed away during navigation.
function drink(r,p){
  p.drank=true
  log(r,name(p)+' 喝了一口酒，本轮战力 +3，轮末多渴 1 次')
  if(r.phase==='fight')r.done=[]
}
function promptFollow(r,from,kind){
  const wong=byRole(r,'W')
  if(!wong||wong===from||!awake(wong)||(kind==='wine'?wong.drank:!wong.need))return
  // Save the interrupted turn privately. Never transfer the original seat's
  // hand, supply selection or route choices to the responding player.
  r.follow={kind,from:from.id,phase:r.phase,active:r.active,done:r.done}
  step(r,'follow',wong.id)
}
function finishFollow(r,p,share){
  const {phase,active,done,kind}=r.follow
  Object.assign(r,{phase,active,done,follow:null})
  if(!share)log(r,'黄夫人选择不跟饮')
  else if(kind==='wine')drink(r,p)
  else{
    p.need--
    log(r,'黄夫人跟饮淡水，解除了 1 次口渴')
    if(!r.players.some(q=>q.need))endDay(r)
  }
}
function resolveCannibal(r,success){
  const target=find(r,r.offer.to)
  if(success){
    target.lost=true
    r.discard.push(...target.hand.splice(0),...target.face.splice(0))
    const healed=r.players.filter(p=>alive(p)&&p.wounds>0)
    for(const p of healed)p.wounds--
    log(r,'移除'+name(target)+'及其座位。'+(healed.length?healed.map(name).join('、')+' 各恢复 1 点体力':'存活者均无伤'))
  }else log(r,'人吃人被阻止，'+name(target)+'仍在船上，无人获得治疗')
  next(r)
}
function grant(r){
  const {from,to,card}=r.offer
  const a=find(r,from),b=find(r,to)
  if(card==='seat'){
    const i=r.players.indexOf(a),j=r.players.indexOf(b)
    ;[r.players[i],r.players[j]]=[b,a]
    log(r,name(a)+' 与 '+name(b)+' 交换了座位')
  }else{
    const c=card==='hidden'?(b.hand.length?b.hand[randomInt(b.hand.length)]:null):b.face.find(x=>x.id===card)
    if(c){
      transfer(b,a,c)
      log(r,name(a)+' 从 '+name(b)+' 拿走了 '+(card==='hidden'?'一张暗牌':cardName(c)))
      if(card==='hidden')receipt(r,a,b,a.role==='K'?'steal':'mug',c)
    }else log(r,'被索要的物资已不在原处，'+name(a)+' 没有拿到牌')
  }
  next(r)
}
function power(r,side){
  const f=r.fight
  return f[side].reduce((n,id)=>n+strength(find(r,id)),0)+(f.boost===side?8:0)
}
function resolveFight(r){
  const f=r.fight,a=power(r,'attack'),d=power(r,'defend'),win=a>d
  log(r,'打斗 '+a+' 对 '+d+'，'+(win?'进攻方胜':a===d?'平局，防守方胜':'防守方胜'))
  for(const id of [...f.attack,...f.defend])find(r,id).fought=true
  for(const id of f[win?'defend':'attack'])wounds(r,find(r,id),1)
  if(r.offer.card==='cannibal')resolveCannibal(r,!win)
  else if(win)grant(r)
  else next(r)
}
function reveal(r,p,id){
  const c=take(p,id)
  p.face.push(c)
  log(r,name(p)+' 亮出 '+cardName(c))
  if(r.phase==='fight'&&items[c.kind].power)r.done=[]
  if(r.phase==='over'&&r.over.includes(p.id)){
    if(c.kind==='chum')chum(r,p,c.id)
    if(c.kind==='ring')r.done=[]
  }
}
function special(r,p,b){
  const c=take(p,b.card)
  log(r,name(p)+' 使用了 '+cardName(c))
  if(c.kind==='cannibal'){
    r.discard.push(c)
    const t=find(r,b.target)
    r.offer={from:p.id,to:t.id,card:'cannibal'}
    log(r,name(p)+' 指定了已死亡的'+name(t)+'，其余清醒者可发起打斗阻止')
    if(conscious(r).length===1)return resolveCannibal(r,true)
    step(r,'object')
    r.done.push(p.id)
    return
  }
  if(c.kind==='parasol'){
    c.open=true
    p.face.push(c)
  }else{
    if(c.kind==='medical'&&p.role==='D'&&b.op==='special'){
      p.face.push(c)
      log(r,'哈特医生保留了面前的医疗箱')
    }else r.discard.push(c)
    if(c.kind==='medical'){
      const t=find(r,b.target)
      t.wounds--
      log(r,name(t)+' 恢复 1 点体力')
    }else if(c.kind==='flare'){
      for(let i=0;i<3;i++){
        const hit=r.nav.shift()
        r.nav.push(hit)
        log(r,'信号 · '+(hit.bird>0?'海鸟 +1':hit.bird<0?'海鸟 −1':'未见海鸟'))
        birds(r,hit.bird)
        if(r.results)return
      }
    }
  }
  next(r)
}
// Both the browser and the bots receive only their own legal choices.
// Clients never send the result of a draw, a roll, or a score.
export function moves(r,p){
  const a=[], turn=p.id===r.active, hand=cards(p), phase=r.phase
  const add=(op,opts={})=>a.push({op,...opts})
  if(phase==='end'||!awake(p))return a
  if(phase==='follow'){
    if(turn){add('share');add('decline')}
    return a
  }
  const others=r.players.filter(t=>t!==p&&!t.lost)
  const usable=k=>hand.filter(c=>c.kind===k)
  // Kid's hidden theft resolves immediately, with no opportunity to respond.
  for(const c of p.hand)add('show',{card:c.id})
  if(phase==='supply'&&turn)for(const c of r.pool)add('supply',{card:c.id})
  if(!p.drank&&['supply','action','row','respond','fight','navigate','object'].includes(phase)){
    for(const c of usable('wine'))add('drink',{card:c.id})
  }
  if(!['fight','over'].includes(phase)){
    const tradable=['action','row','respond'].includes(phase)?hand:usable('wine')
    for(const c of tradable)for(const t of others.filter(alive)){
      if(awake(t))add('give',{card:c.id,target:t.id})
      else if(c.kind==='ring')add('protect',{card:c.id,target:t.id})
    }
  }
  if(phase==='action'&&turn){
    add('pass')
    if(r.nav.length)add('row')
    for(const t of others){
      add('swap',{target:t.id})
      if(t.hand.length)add('mug',{target:t.id,card:'hidden'})
      for(const c of t.face)add('mug',{target:t.id,card:c.id})
    }
    for(const c of hand){
      if(c.kind==='medical'){
        for(const t of r.players)if(alive(t)&&t.wounds){
          add('special',{card:c.id,target:t.id})
          if(p.role==='D')add('discardKit',{card:c.id,target:t.id})
        }
      }else if(c.kind==='cannibal'){
        for(const t of others)if(!alive(t))add('special',{card:c.id,target:t.id})
      }else if((c.kind==='flare'&&r.nav.length)||(c.kind==='parasol'&&!c.open))add('special',{card:c.id})
    }
  }
  if(phase==='row'&&turn){
    for(let mask=0;mask<(1<<r.options.length);mask++)add('steer',{mask})
  }
  if(phase==='respond'&&turn){add('accept');add('refuse')}
  if(phase==='navigate'&&turn){
    for(const c of r.options)add('nav',{card:c.id})
    if(!r.options.length)add('nav',{card:0})
    if(!r.compass&&r.nav.length)for(const c of usable('compass'))add('compass',{card:c.id})
  }
  if(phase==='fight'){
    const f=r.fight
    if(!f.attack.includes(p.id)&&!f.defend.includes(p.id)){add('attack');add('defend')}
    else for(const c of usable('flare'))add('boost',{card:c.id})
  }
  if(phase==='over'){
    if(!r.ringThrown)for(const c of usable('ring')){
      for(const id of r.over)if(awake(find(r,id))&&!(id===p.id&&p.face.includes(c)))add('save',{card:c.id,target:id})
    }
    for(const c of usable('chum'))add('chum',{card:c.id})
  }
  if(phase==='thirst'){
    for(const c of usable('water'))for(const t of r.players)if(t.need)add('water',{card:c.id,target:t.id})
  }
  if(phase==='object'&&!r.done.includes(p.id))add('oppose')
  if(['fight','over','thirst','object'].includes(phase)&&!r.done.includes(p.id))add('done')
  return a
}
export function move(r,p,cmd){
  const b=moves(r,p).find(m=>['op','target','card','mask'].every(k=>m[k]===cmd[k]))
  check(b,'牌局已变化，请重新选择',409)
  const t=find(r,b.target)
  switch(b.op){
    case 'supply':{
      p.hand.push(r.pool.splice(r.pool.findIndex(c=>c.id===b.card),1)[0])
      log(r,name(p)+' 选取了补给')
      if(r.pool.length)r.active=conscious(r)[conscious(r).indexOf(p)+1].id
      else action(r)
      break
    }
    case 'show':reveal(r,p,b.card);break
    case 'protect':case 'give':{
      const c=cards(p).find(c=>c.id===b.card)
      const open=p.face.includes(c)||b.op==='protect'
      transfer(p,t,c,open)
      log(r,name(p)+' 递给 '+name(t)+' '+(open?cardName(c):'一张暗牌'))
      if(!open)receipt(r,t,p,'give',c)
      break
    }
    case 'pass':log(r,name(p)+' 休息');next(r);break
    case 'row':{
      p.rowed=true
      const extra=p.face.filter(c=>c.kind==='oars').length
      r.options=r.nav.splice(0,2+extra)
      step(r,'row',p.id)
      log(r,name(p)+' 划船，查看 '+r.options.length+' 张航海牌')
      break
    }
    case 'steer':
      r.options.forEach((c,i)=>(b.mask&(1<<i)?r.stack:r.nav).push(c))
      r.options=[]
      next(r)
      break
    case 'special':case 'discardKit':special(r,p,b);break
    case 'oppose':
      r.fight={attack:[p.id],defend:[r.offer.from]}
      log(r,name(p)+' 发起打斗，试图阻止人吃人')
      step(r,'fight')
      break
    case 'drink':
      if(!p.face.some(c=>c.id===b.card))reveal(r,p,b.card)
      drink(r,p)
      promptFollow(r,p,'wine')
      break
    case 'share':case 'decline':finishFollow(r,p,b.op==='share');break
    case 'swap':case 'mug':{
      r.offer={from:p.id,to:t.id,card:b.card||'seat'}
      if(b.card&&b.card!=='hidden')r.offer.label=cardName(t.face.find(c=>c.id===b.card))
      const ask=b.op==='swap'?'交换座位':'索要'+(b.card==='hidden'?'随机暗牌':cardName(t.face.find(c=>c.id===b.card)))
      log(r,name(p)+' 向 '+name(t)+' 提出'+ask)
      if(!awake(t)||(p.role==='K'&&b.card==='hidden'))grant(r)
      else step(r,'respond',t.id)
      break
    }
    case 'accept':grant(r);break
    case 'refuse':
      r.fight={attack:[r.offer.from],defend:[p.id]}
      log(r,name(p)+' 拒绝，打斗开始')
      step(r,'fight')
      break
    case 'attack':case 'defend':
      r.fight[b.op].push(p.id)
      r.done=[]
      log(r,name(p)+' 加入'+(b.op==='attack'?'进攻':'防守')+'方')
      break
    case 'boost':
      discard(r,p,b.card)
      r.fight.boost=r.fight.attack.includes(p.id)?'attack':'defend'
      r.done=[]
      log(r,name(p)+' 打出信号枪，战力 +8')
      break
    case 'compass':
      if(!has(p,'compass'))reveal(r,p,b.card)
      r.compass=true
      r.options.push(r.nav.shift())
      log(r,name(p)+' 用指南针增加了一个航向')
      break
    case 'nav':
      resolveNavigation(r,b.card?r.options.splice(r.options.findIndex(c=>c.id===b.card),1)[0]:r.nav.shift())
      break
    case 'save':
      r.ringThrown=true
      t.face.push(take(p,b.card))
      log(r,name(p)+' 为 '+name(t)+' 使用救生圈')
      r.done=[]
      break
    case 'chum':chum(r,p,b.card);break
    case 'water':
      discard(r,p,b.card)
      t.need--
      log(r,name(p)+' 给 '+name(t)+' 一份淡水')
      if(!r.players.some(q=>q.need))endDay(r)
      else if(t.role!=='W')promptFollow(r,p,'water')
      break
    case 'done':
      r.done.push(p.id)
      if(conscious(r).every(q=>r.done.includes(q.id))){
        if(r.phase==='fight')resolveFight(r)
        else if(r.phase==='object')resolveCannibal(r,true)
        else if(r.phase==='over')resolveOver(r)
        else endDay(r)
      }
      break
  }
}
export function viewGame(r,p){
  const choosing=p.id===r.active&&r.phase!=='follow'
  return {
    self:p.id,phase:r.phase,day:r.day,birds:r.birds,active:r.active,order:r.order,turn:r.turn,
    follow:r.follow?{kind:r.follow.kind,from:r.follow.from,phase:r.follow.phase}:null,
    offer:r.offer,fight:r.fight?{...r.fight,a:power(r,'attack'),d:power(r,'defend')}:null,
    remaining:r.pile.length,discarded:r.discard.length,stack:r.phase==='navigate'?r.options.length:r.stack.length,navLeft:r.nav.length,
    current:r.current,previous:r.previous,done:r.done,over:r.over,chum:r.chum,results:r.results,
    love:p.love,hate:p.hate,hand:p.hand,receipts:p.receipts.slice(),options:choosing?r.options:[],pool:choosing?r.pool:[],
    moves:moves(r,p),players:r.players.map(q=>({
      id:q.id,name:q.name,role:q.role,bot:q.bot,auto:q.auto,avatar:q.avatar,face:q.face,count:q.hand.length,
      wounds:q.wounds,lost:q.lost,rowed:q.rowed,fought:q.fought,need:q.need,drank:q.drank
    }))
  }
}
