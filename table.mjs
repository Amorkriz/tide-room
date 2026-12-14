import { randomBytes,randomInt } from 'node:crypto'
import { check,setup,log,viewGame,move } from './game.mjs'
import { choose } from './bot.mjs'
import { formatFor } from './public/formats.js'
import { awake } from './public/data.js'
export const rooms=new Map()
export const TTL=6*3600000
const key=n=>randomBytes(n).toString('hex')
const avatarCount=8 // Lobby portraits never influence the role deal.
const capacity=r=>formatFor(r.format).order.length
const online=p=>p.bot||Date.now()-p.seen<15000
function clean(s,n){
  check(typeof s==='string')
  const t=s.replace(/[\p{Cc}\p{Cf}]/gu,'').trim()
  check(t.length&&Array.from(t).length<=n,'请输入 1 至 '+n+' 个字符')
  return t
}
function touch(r,changed=true){
  if(changed)r.step++
  r.rev++
  r.changed=Date.now()
}
function seat(r,b,bot=false){
  check(!r.started,'本局已开始，不能中途加入')
  check(r.players.length<capacity(r),'这艘船已经满员')
  const name=clean(b.name,10)
  check(!r.players.some(p=>p.name===name),'昵称已有人使用')
  check(Number.isInteger(b.avatar)&&b.avatar>=0&&b.avatar<avatarCount)
  const p={id:key(6),token:key(24),name,avatar:b.avatar,ready:bot,bot,seen:Date.now()}
  if(!r.players.length)r.host=p.id
  r.players.push(p)
  log(r,name+' 登船')
  touch(r)
  return p
}
function computer(r){
  const used=new Set(r.players.map(p=>p.name))
  let name=['海岬','远帆','灯塔','北风','盐花','蓝鲸','飞鱼'].find(s=>!used.has(s))
  for(let i=1;!name;i++)if(!used.has('海鸥'+i))name='海鸥'+i
  const avatar=Array.from({length:avatarCount},(_,i)=>i).find(i=>!r.players.some(p=>p.avatar===i))
  seat(r,{name,avatar:avatar??0},true)
}
function room(b){
  check(rooms.size<120,'房间暂时已满')
  let code
  do {code=Array.from({length:8},()=> 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[randomInt(32)]).join('')}
  while(rooms.has(code))
  check(formatFor(b.format),'未开放这个版本')
  const r={code,format:b.format??'base',players:[],step:0,rev:0,log:[],seq:0,started:false}
  const p=seat(r,b)
  if(b.practice){
    while(r.players.length<capacity(r))computer(r)
    setup(r)
    runBots(r)
  }
  rooms.set(code,r)
  return {state:view(r,p),token:p.token}
}
function runBots(r){
  // Stop at each human decision. Agents see exactly the view of their seat.
  for(let i=0;r.started&&!r.results&&i<1200;i++){
    const p=r.players.find(q=>(q.bot||q.auto)&&awake(q)&&
      (r.active?q.id===r.active:!r.done.includes(q.id)))
    if(!p)return
    const s=viewGame(r,p)
    const cmd=choose(s)||s.moves.find(m=>!['give','show'].includes(m.op))
    if(!cmd)return
    move(r,p,cmd)
  }
}
function view(r,p){
  const state=r.started?viewGame(r,p):{players:r.players.map(({name,id,avatar,bot,ready})=>({name,id,avatar,bot,ready}))}
  state.players.forEach((q,i)=>{q.online=online(r.players[i])})
  return structuredClone({...state,code:r.code,format:r.format,host:r.host,started:r.started,rev:r.rev,step:r.step,self:p.id,log:r.log})
}
function leave(r,p){
  if(r.started&&!r.results){
    p.bot=true
    p.token=key(24)
    log(r,p.name+' 离桌，由电脑接手')
  }else{
    if(r.results){p.bot=true;p.token=key(24)}
    else r.players.splice(r.players.indexOf(p),1)
    log(r,p.name+' 离船')
  }
  const humans=r.players.filter(q=>!q.bot)
  if(!humans.length){rooms.delete(r.code);return}
  if(p.id===r.host)r.host=(humans.find(online)||humans[0]).id
  runBots(r)
}
function command(r,p,b){
  const host=p.id===r.host
  const q=r.players.find(x=>x.id===b.target)
  switch(b.op){
    case 'leave':return leave(r,p)
    case 'chat':return log(r,clean(b.text,180),p.name)
    case 'claim':
      check(Date.now()-r.players.find(x=>x.id===r.host).seen>=30000,'房主需离线满 30 秒')
      r.host=p.id
      return log(r,p.name+' 接任房主')
    case 'auto':
      check(host&&q&&!q.bot&&r.started&&!r.results&&Date.now()-q.seen>=30000,'仅房主可托管离线满 30 秒的玩家')
      q.auto=true
      log(r,q.name+' 暂由电脑接管，重连后自动恢复')
      return runBots(r)
    case 'ready':
      check(!r.started&&!host)
      p.ready=!p.ready
      return
    case 'addBot':
      check(host)
      return computer(r)
    case 'removeOffline':
      check(host&&!r.started&&q&&!q.bot&&Date.now()-q.seen>=30000,'仅可移除离线满 30 秒的玩家')
      return leave(r,q)
    case 'removeBot':
      check(host&&!r.started&&q?.bot)
      r.players.splice(r.players.indexOf(q),1)
      return log(r,q.name+' 离船')
    case 'start':
      check(host&&!r.started,'只有房主可以开局')
      check(r.players.every(x=>x===p||x.ready),'请等待其他玩家准备')
      setup(r)
      return runBots(r)
    case 'again':
      check(host&&r.results,'结算后房主可以开启新局')
      r.players=r.players.filter(x=>!x.bot||x.ready)
      for(const x of r.players){x.ready=x.bot;x.auto=false}
      r.started=false
      r.results=null
      return log(r,'已回到船舱，等待新一局')
    case 'play':
      check(r.started&&b.move&&typeof b.move==='object')
      check(b.step===r.step,'局面已更新，请重新选择',409)
      move(r,p,b.move)
      return runBots(r)
    default:check(false,'无效操作')
  }
}
export function request(b,token){
  check(b&&typeof b==='object')
  if(b.op==='create')return room(b)
  const r=rooms.get(b.code)
  check(r,'房间已关闭或房间码无效',404)
  if(b.op==='join'){
    const p=seat(r,b)
    return {state:view(r,p),token:p.token}
  }
  const p=r.players.find(x=>!x.bot&&x.token===token)
  check(p,'座位已失效，请重新入座',401)
  p.seen=Date.now()
  if(p.auto){p.auto=false;log(r,p.name+' 已回到船上');touch(r)}
  if(b.op==='sync'){
    if(b.rev===r.rev)return {online:r.players.filter(online).map(x=>x.id)}
  }else{
    const {phase,day,done}=r
    command(r,p,b)
    // Parallel acknowledgements for the same unchanged event commute.
    const ack=b.op==='play'&&b.move.op==='done'&&phase===r.phase&&day===r.day&&done===r.done
    touch(r,b.op!=='chat'&&!ack)
  }
  return b.op==='leave'?{left:true}:{state:view(r,p)}
}
