import {cardName,roles,english,t,eventTerms} from './data.js'

export function sourceText({from,method}) {
  const name=roles[from].name
  if(english)return method==='give'?name+' gave you':(method==='steal'?'Stolen from ':'Taken from ')+name+' ·'
  if(method==='give')return name+' 递给你'
  return '从'+name+(method==='steal'?'偷到':'抢到')
}

// Receipts are private seat data. Public log messages and hand sizes cannot
// tell us which card was received or whether it was immediately taken again.
export function installReceipts(art){
  const box=document.getElementById('loot')
  const dialog=document.getElementById('modal')
  const fresh=new Set()
  const pending=[]
  let key='',last=0,current,timer
  function clear(){
    clearTimeout(timer)
    box.hidden=true
    box.replaceChildren()
    current=null
  }
  function reset(){
    clear()
    pending.length=0
    fresh.clear()
    key=''
    last=0
  }
  function highlight(locate=false){
    const hand=document.getElementById('hand')
    if(!hand)return
    const buttons=[...hand.querySelectorAll('.item')]
    for(const b of buttons)b.classList.toggle('fresh',fresh.has(b.dataset.val))
    if(!locate||!current)return
    const b=buttons.find(b=>b.dataset.val===current.card.id)
    if(!b)return
    // Only move the horizontal tray. Never scroll the rest of the table.
    if(b.offsetLeft<hand.scrollLeft || b.offsetLeft+b.offsetWidth>hand.scrollLeft+hand.clientWidth){
      hand.scrollLeft=b.offsetLeft-(hand.clientWidth-b.offsetWidth)/2
    }
  }
  function advance(){
    clear()
    show()
  }
  function show(){
    if(current||!pending.length||document.hidden||dialog.open||document.getElementById('playback'))return
    current=pending.shift()
    const {card,n}=current
    const label=cardName(card)
    box.innerHTML=`<button class="loot-card" data-do="receipt" data-val="${n}">
      <span class="loot-art">${art(card)}</span>
      <span><small>${sourceText(current)} · ${t('仅你可见','Private')}</small>
      <strong>${label}</strong></span></button>
      <button data-do="dismissLoot" aria-label="${t('关闭得牌提示','Dismiss card notification')}">×</button>`
    box.hidden=false
    // Store only the sequence number, never a card, player name or role.
    try{sessionStorage.setItem(key,String(n))}catch{}
    highlight(true)
    timer=setTimeout(advance,pending.length?3300:5200)
  }
  function update(s){
    if(!s.started)return reset()
    const seat='boat:receipt:'+s.code+':'+s.self
    if(key!==seat){
      reset()
      key=seat
      try{last=Number(sessionStorage.getItem(key))||0}catch{}
    }
    for(const entry of s.receipts||[]){
      if(entry.n<=last)continue
      last=entry.n
      fresh.add(entry.card.id)
      pending.push(entry)
    }
    for(const id of fresh)if(!s.hand.some(c=>c.id===id))fresh.delete(id)
    show()
    highlight()
  }
  function viewed(id){
    fresh.delete(id)
    if(current?.card.id===id)clear()
    highlight()
  }
  dialog.addEventListener('close',show)
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden&&current){
      pending.unshift(current)
      clear()
    }else show()
  })
  function refresh(){
    if(!current)return
    pending.unshift(current)
    clear()
    show()
  }
  return {update,reset,viewed,advance,refresh}
}

// The existing service returns formatted system lines. Match only complete
// event patterns. A chat line or human name is never passed through eventTerms.
const botNames = new Map([
  ['海岬','Cape'],['远帆','Sail'],['灯塔','Beacon'],['北风','Boreas'],
  ['盐花','Salt'],['蓝鲸','Whale'],['飞鱼','Flying Fish']
])
export function displayName(player){
  if (!english || !player.bot) return player.name
  return botNames.get(player.name) || player.name.replace(/^海鸥(\d+)$/,'Gull $1')
}
const seatEvents = [
  [' 登船',' came aboard'],
  [' 离桌，由电脑接手',' left. A bot took over.'],
  [' 离船',' left the boat'],
  [' 接任房主',' became the host'],
  [' 暂由电脑接管，重连后自动恢复',' is offline. A bot will play until they reconnect.'],
  [' 已回到船上',' is back aboard']
]
const events = [
  ['lobby',/^已回到船舱，等待新一局$/,'Back in the lobby. Waiting for the next game.'],
  ['setup',/^登船完毕，每人收到一张物资。爱恨关系仅本人可见。$/,'All aboard! Everyone received one supply. Your love and hate are private.'],
  ['damage',/^(.+) 受到 (\d+) 点伤害(，死亡|，昏迷)?$/,(_,p,n,status)=>p+' took '+n+(n==='1'?' wound':' wounds')+(status==='，死亡'?' and died':status?' and fell unconscious':'')],
  ['day',/^第 (\d+) 天 · 分配 (\d+) 张补给$/,'Day $1 · Supplies to distribute · $2'],
  ['day',/^第 (\d+) 天 · 没有可分配的补给$/,'Day $1 · Out of supplies'],
  ['helm',/^(.+) 在船尾掌舵$/,'$1 takes the helm'],
  ['route',/^航海 (\d+) · (.+)$/,'Route $1 · $2'],
  ['signal',/^信号 · (.+)$/,'Flare · $1'],
  ['over',/^(.+) 落水$/,'Overboard · $1'],
  ['chum',/^(.+) 的鱼饵桶引来鲨鱼，所有落水者累计额外受 (\d+) 伤$/,'$1 attracted sharks with chum. Extra wounds per passenger overboard · $2'],
  ['lost',/^(.+) 葬身海中，移除座位和全部物资$/,'$1 died at sea. Seat and supplies removed.'],
  ['drop',/^(.+) 失去明牌 (.+)$/,'$1 lost face-up supplies · $2'],
  ['thirst',/^口渴 · (.+)$/,'Thirst · $1'],
  ['wine',/^(.+) 喝了一口酒，本轮战力 \+3，轮末多渴 1 次$/,'$1 drank wine · +3 strength this round, +1 thirst at the end'],
  ['decline',/^黄夫人选择不跟饮$/,'Madame Wong passed on the shared drink'],
  ['share',/^黄夫人跟饮淡水，解除了 1 次口渴$/,'Madame Wong shared water and quenched 1 thirst'],
  ['remove',/^移除(.+)及其座位。存活者均无伤$/,'$1 and their seat were removed. No survivor needed healing.'],
  ['remove',/^移除(.+)及其座位。(.+) 各恢复 1 点体力$/,'$1 and their seat were removed. Healed 1 wound each · $2'],
  ['blocked',/^人吃人被阻止，(.+)仍在船上，无人获得治疗$/,'Cannibal was stopped. $1 remains aboard. Nobody healed.'],
  ['swap',/^(.+) 与 (.+) 交换了座位$/,'$1 swapped seats with $2'],
  ['take',/^(.+) 从 (.+) 拿走了 (.+)$/,'$1 took $3 from $2'],
  ['miss',/^被索要的物资已不在原处，(.+) 没有拿到牌$/,'The supply was gone. $1 received nothing.'],
  ['fight',/^打斗 (\d+) 对 (\d+)，进攻方胜$/,'Fight · $1 vs $2 · Attackers won'],
  ['fight',/^打斗 (\d+) 对 (\d+)，平局，防守方胜$/,'Fight · $1 vs $2 · Tie, defenders won'],
  ['fight',/^打斗 (\d+) 对 (\d+)，防守方胜$/,'Fight · $1 vs $2 · Defenders won'],
  ['show',/^(.+) 亮出 (.+)$/,'$1 revealed $2'],
  ['use',/^(.+) 使用了 (.+)$/,'$1 used $2'],
  ['object',/^(.+) 指定了已死亡的(.+)，其余清醒者可发起打斗阻止$/,'$1 chose the body of $2. Other conscious passengers may fight to stop this.'],
  ['keep',/^哈特医生保留了面前的医疗箱$/,'Dr. Harter kept the first aid kit face up'],
  ['heal',/^(.+) 恢复 1 点体力$/,'$1 healed 1 wound'],
  ['supply',/^(.+) 选取了补给$/,'$1 picked a supply'],
  ['give',/^(.+) 递给 (\S+) (.+)$/,'$1 gave $3 to $2'],
  ['rest',/^(.+) 休息$/,'$1 rested'],
  ['row',/^(.+) 划船，查看 (\d+) 张航海牌$/,'$1 rowed and checked $2 navigation cards'],
  ['oppose',/^(.+) 发起打斗，试图阻止人吃人$/,'$1 started a fight to stop Cannibal'],
  ['askSwap',/^(.+) 向 (.+) 提出交换座位$/,'$1 asked $2 to swap seats'],
  ['askCard',/^(.+) 向 (.+) 提出索要(.+)$/,'$1 demanded $3 from $2'],
  ['refuse',/^(.+) 拒绝，打斗开始$/,'$1 refused. A fight begins.'],
  ['attack',/^(.+) 加入进攻方$/,'$1 joined the attack'],
  ['defend',/^(.+) 加入防守方$/,'$1 joined the defense'],
  ['boost',/^(.+) 打出信号枪，战力 \+8$/,'$1 played a flare for +8 strength'],
  ['compass',/^(.+) 用指南针增加了一个航向$/,'$1 added a route with the compass'],
  ['save',/^(.+) 为 (.+) 使用救生圈$/,'$1 gave $2 a life ring'],
  ['water',/^(.+) 给 (.+) 一份淡水$/,'$1 gave $2 water']
]

// The server assigns a sequence number to each public event. The same anchored
// rules drive the English log and playback so neither consumes chat as an action.
export function publicEvent(message){
  if(!message || message.who!=null)return
  for(const [kind,pattern,translation] of events){
    const match=pattern.exec(message.text)
    if(match)return {kind,fields:match.slice(1),pattern,translation}
  }
}
export function logText(message,players=[]){
  if(!message)return ''
  const {who,text}=message
  if(who||!english)return text
  const name=value=>{
    const player=players.find(p=>p.name===value)
    return player?displayName(player):value
  }
  for(const [suffix,translated] of seatEvents){
    if(text.endsWith(suffix))return name(text.slice(0,-suffix.length))+translated
  }
  const win=text.match(/^第 4 只海鸟出现，立即获救！(.+) 获胜。$/)
  if(win)return 'Fourth bird! Rescued. Victory · '+win[1].split('、').map(name).join(', ')
  const event=publicEvent(message)
  if(event){
    return eventTerms(text.replace(event.pattern,event.translation))
      .replaceAll('一张暗牌','a hidden card').replaceAll('随机暗牌','a random hidden card')
      .replaceAll('未见海鸟','No birds').replaceAll('海鸟','Birds')
  }
  return text
}

const errors = new Map([
  ['无此路径','Page not found.'],
  ['请在本网站内操作','Open this game on its own site.'],
  ['请稍后再试','Please try again shortly.'],
  ['请求过长','Request too large.'],
  ['创建频繁，请稍后再试','Too many rooms created. Try again shortly.'],
  ['请求格式错误','Invalid request.'],
  ['本局已开始，不能中途加入','This game has already started.'],
  ['这艘船已经满员','The boat is full.'],
  ['昵称已有人使用','This nickname is taken.'],
  ['房间暂时已满','All rooms are full. Try again later.'],
  ['未开放这个版本','This edition is unavailable.'],
  ['房主需离线满 30 秒','The host must be offline for 30 seconds first.'],
  ['仅房主可托管离线满 30 秒的玩家','Only the host can assign a bot after a player has been offline for 30 seconds.'],
  ['仅可移除离线满 30 秒的玩家','Wait until the player has been offline for 30 seconds to remove them.'],
  ['只有房主可以开局','Only the host can start the game.'],
  ['请等待其他玩家准备','Wait until everyone is ready.'],
  ['结算后房主可以开启新局','The host can restart after scoring.'],
  ['局面已更新，请重新选择','The game changed. Choose again.'],
  ['牌局已变化，请重新选择','The game changed. Choose again.'],
  ['无效操作','Invalid action.'],
  ['房间已关闭或房间码无效','Room closed or invalid room code.'],
  ['座位已失效，请重新入座','Your seat expired. Please rejoin.'],
  ['无法进行这项操作','This action is unavailable.'],
  ['这张牌已经不在原位','This card has moved. Choose again.'],
  ['角色表不完整','The role list is incomplete.']
])
export function errorText(message){
  if(!english||!message)return message
  return errors.get(message)||message.replace(/^请输入 1 至 (\d+) 个字符$/,'Enter 1–$1 characters.')
    .replace(/^需要 (\d+) 至 (\d+) 名玩家$/,'Requires $1–$2 players.')
}
