import {english,t,eventTerms,installLanguage,roles,crew,items,awake,alive,strength,cardName,phaseTitle} from './data.js'
import {guide, birdWord, extraThirst, navId} from './guide.js'
import {picture} from './illustrations.js'
import {installEffects} from './effects.js'
import {vignette} from './voyage.js'
import {installReceipts,sourceText,displayName,logText,errorText} from './receipts.js'
import {formats,formatFor,rangeLabel,countCards} from './formats.js'
const $ = id => document.getElementById(id)
const esc = value => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c])
const icons = () => [t('红领巾','Red scarf'),t('红毛线帽','Red knit hat'),t('银色卷发','Silver curls'),t('红发笑脸','Smiling redhead'),t('黄色头巾','Yellow bandana'),t('蓝外套','Blue coat'),t('听诊器','Stethoscope'),t('玉簪','Jade hairpin')]
const icon = i => i>=6?newTile('avatar',i===6?0:3):`<span class="avatar tile tile${i}" aria-hidden="true"></span>`
const button = (op, label, value='', cls='quiet', off=false) =>
  `<button type="button" class="${cls}" data-do="${op}" data-val="${value}" ${off?'disabled':''}>${label}</button>`
const storage = {
  set(k,v) { try {localStorage.setItem('boat:'+k,v)} catch {} },
  get(k) { try {return localStorage.getItem('boat:'+k)||''} catch {return ''} }
}
const effects=installEffects(storage,toast,{
  face:p=>face(p),art,
  settled:()=>{if(state)receipts.update(state)}
})
const receipts=installReceipts(art)
let state, seatToken='', mask=0, routeScroll=0, mode, busy=false, syncing=false
// A shared drink temporarily suspends the current decision. Keep the rower's
// private card selections on their own device until that decision finishes.
const underlying=s=>s?.follow?.phase||s?.phase
let currentIcon = Number(storage.get('icon')) || 0
let lastEvent=0, timeout
function toast(msg) {
  if($('modal').open){
    let note=$('note')
    if(!note){note=document.createElement('p');note.id='note';note.role='alert';$('pane').append(note)}
    note.textContent=msg;note.scrollIntoView({block:'nearest'});return
  }
  $('toast').textContent=msg
  $('toast').hidden=false
  clearTimeout(timeout)
  timeout=setTimeout(()=>$('toast').hidden=true,2700)
}
function modal(title,html) {
  $('pane').innerHTML=`<h2 id="modal-title">${title}</h2>${html}`
  if(!$('modal').open)$('modal').showModal()
  $('modal').scrollTop=0
  $('pane').scrollTop=0
}
function home(tab){
  mode=tab
  $('submit').disabled=false
  $('entry').querySelector('.demo').disabled=false
  $('codebox').hidden=mode!=='join'
  $('code').required=mode==='join'
  $('submit').innerHTML=(mode==='join'?t('加入房间','Join room'):t('创建房间','Create room'))+' <span>→</span>'
  document.querySelectorAll('.tabs button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.do===tab))
  $('avatars').innerHTML=icons().map((name,i)=>`<button type="button" data-do="icon" data-val="${i}" aria-label="${name}" aria-pressed="${currentIcon===i}">${icon(i)}</button>`).join('')
}
function reset(){
  effects.playback.cancel()
  receipts.reset()
  if(state) storage.set(state.code,'')
  seatToken=''
  state=null
  mask=0
  routeScroll=0
  lastEvent=0
  $('signal').textContent=''
  $('modal').close()
  $('side').classList.remove('open')
  $('room').hidden=$('leave').hidden=true
  $('home').hidden=false
  document.body.classList.remove('playing')
  history.replaceState(null,'',location.pathname+location.search)
  home('create')
}
function renderFeed(){
  const feed=$('log')
  const end=feed.scrollHeight-feed.scrollTop-feed.clientHeight<60
  const privateEntries=new Map(state.receipts?.map(entry=>[entry.n,entry]))
  feed.innerHTML=state.log.map(m=>{
    if(m.who)return `<p class="speech"><b>${esc(m.who)}</b>${esc(m.text)}</p>`
    const entry=privateEntries.get(m.n)
    return entry?button('receipt','<small>'+t('仅你可见','Only you can see this')+'</small>'+sourceText(entry)+' <b>'+cardName(entry.card)+'</b>',entry.n,'private-entry'):
      '<p data-event="'+m.n+'">'+esc(logText(m,state.players))+'</p>'
  }).join('')
  if(end)feed.scrollTop=feed.scrollHeight
  lastEvent=state.log.at(-1)?.n||0
}
async function act(op, extra={}){
  const sync=op==='sync'
  if(sync && (busy || syncing || !seatToken) || !sync && busy)return
  if(sync)syncing=true
  else busy=true
  const before=seatToken
  try{
    const response=globalThis.ClubTable?await ClubTable.tide(op,extra,state):await fetch('./game',{method:'POST',headers:{'Content-Type':'application/json', Authorization:'Bearer '+seatToken},
      body:JSON.stringify({op,code:state?.code,rev:state?.rev,...extra}),signal:AbortSignal.timeout(sync?12500:25000)})
    const result=await response.json()
    if(before!==seatToken||sync&&busy)return
    if(!response.ok){
      if([401,404].includes(response.status)&&before){
        if(extra.code)storage.set(extra.code,'')
        reset()
        if(response.status===401)home('join')
      }
      if(response.status===409){$('modal').close();setTimeout(refresh,50)}
      toast(errorText(result.error) || t('操作未完成','Action failed'))
      return false
    }
    if(result.left){reset();return true}
    if(result.token){
      seatToken=result.token
      storage.set(result.state.code,seatToken)
      history.replaceState(null,'','#'+result.state.code)
    }
    $('signal').textContent=t('已连接','Connected')
    $('signal').removeAttribute('data-offline')
    if(result.state && (!state || state.rev<=result.state.rev)){
      const next=result.state
      const sameDecision=underlying(state)===underlying(next)&&state?.day===next.day&&state?.turn===next.turn
      if(!sameDecision)mask=0
      routeScroll=sameDecision?(document.querySelector('.routes')?.scrollLeft??routeScroll):0
      const followNow=next.phase==='follow'&&next.active===next.self&&state?.phase!=='follow'
      const confirmingExit=$('pane').querySelector('[data-do="leave"]')
      if(state && state.step!==next.step && $('modal').open && !confirmingExit && (followNow||!$('pane').querySelector('details')))$('modal').close()
      if(followNow)$('side').classList.remove('open')
      const previous=state
      state=result.state
      effects.renderChange(previous,state,op,extra.move,render)
    }else if(result.online && state && state.players.some(p=>p.online!==result.online.includes(p.id))){
      state.players.forEach(p=>p.online=result.online.includes(p.id))
      routeScroll=document.querySelector('.routes')?.scrollLeft??routeScroll
      render()
    }
    if(sync)effects.synced()
    if(!sync && op!=='chat' && $('modal').open) $('modal').close()
    return true
  }catch(err){
    if(!sync)toast(t('连接失败，请检查网络后重试','Connection failed. Check your network and try again.'))
    if(before){
      $('signal').textContent=t('重连中','Reconnecting')
      $('signal').setAttribute('data-offline','')
    }
    console.error(err)
  }finally{
    if(sync)syncing=false
    else busy=false
  }
}
// The standalone table and its existing invites stay usable on their own.
function clubRoom(join=false, name='', seats) {
  if(globalThis.ClubTable || !(location.hostname==='cogniflux.me'||location.hostname==='localhost'&&location.port==='19371')
      || new URLSearchParams(location.search).has('legacy'))return false
  const url=new URL(join?'/room/join':'/room/new',location.origin)
  url.searchParams.set('game','tide')
  url.searchParams.set('lang',t('zh','en'))
  if(seats)url.searchParams.set('seats',seats)
  if(name)try{sessionStorage.setItem('tableclub.draft',name)}catch{}
  location.assign(url.href)
  return true
}
function enter(practice=false,format){
  const name=$('name').value.trim()||(practice?t('旅人','Traveler'):'')
  const code=$('code').value.trim().toUpperCase()
  if(!practice&&mode==='create'&&clubRoom(false,name))return
  if(!practice&&mode==='join'&&!location.hash&&/^T[A-HJ-NP-Z2-9]{7}$/.test(code)&&!storage.get(code)&&!new URLSearchParams(location.search).has('legacy')&&(location.hostname==='cogniflux.me'||location.hostname==='localhost'&&location.port==='19371')){
    location.assign('/room/'+code+'?lang='+t('zh','en'));return
  }
  if(!name) return $('name').focus()
  if(!practice&&mode==='join'&&!/^[A-Z2-9]{8}$/.test(code))return toast(t('请输入 8 位房间码','Enter an 8-character room code.'))
  storage.set('name',name)
  storage.set('icon',currentIcon)
  if(mode==='join'&&!practice&&storage.get(code))return resume(code)
  if((practice||mode==='create')&&!format&&Object.keys(formats).length>1){
    return chooseFormat(practice)
  }
  act(practice?'create':mode,{practice,code,name,avatar:currentIcon,format})
}
function resume(code){
  seatToken=storage.get(code)
  $('code').value=code
  home('join')
  act('sync',{code})
}
$('entry').onsubmit=e=>{e.preventDefault();effects.gesture('enter');enter()}
$('chat').onsubmit=async e=>{
  e.preventDefault()
  const text=$('message').value.trim()
  if(text && await act('chat',{text})) {
    $('message').value=''
    $('log').scrollTop=$('log').scrollHeight
  }
}
const get=id=>state.players.find(p=>p.id===id)
const mine=()=>get(state.self)
const host=()=>state.self===state.host
const isMe=p=>p.id===state.self
const role=p=>roles[p.role]
const who=id=>role(get(id)).name
const legal=op=>state.moves.filter(m=>m.op===op)
const can=op=>state.moves.some(m=>m.op===op)
const myCards=()=>[...state.hand,...mine().face]
const myCard=id=>myCards().find(c=>c.id===id)
// Layout of passengers.webp. Art keys are independent of role and card ids.
const portraitTiles = new Map([['doctor',0],['traveller',3]])
const itemTiles = new Map([['bag',1],['tin',2],['bottle',4],['mug',5]])
const newTile=(type,index)=>'<span class="'+type+' passenger-art tile tile'+index+'" aria-hidden="true"></span>'
const face=p=>{
  if(!p.role)return icon(p.avatar)
  const portrait=portraitTiles.get(role(p)?.art)
  if(portrait!==undefined)return newTile('cast',portrait)
  const i=crew.indexOf(p.role)
  if(i<0)return '<img src="mark.svg" class="cast" alt="">'
  return '<span class="cast tile tile'+i+'" aria-hidden="true"></span>'
}
function chooseFormat(practice){
  const choices=Object.entries(formats).map(([id,info])=>{
    const added=info.order.filter(k=>!crew.includes(k))
    const cast=(added.length?added:['C']).map(role=>face({role})).join('')
    const label=added.length===2?t('医生与黄夫人','Harter & Wong'):added.length?roles[added[0]].name:t('经典六人组','Original six')
    const capacity=practice?t('你 ＋ ','You + ')+(info.order.length-1)+t(' 位电脑',' bots'):rangeLabel(info,'–')+t(' 人',' players')
    return button(practice?'tryFormat':'createFormat',
      '<span class="edition-cast">'+cast+'<small>'+capacity+'</small></span>'+
      '<b>'+esc(info.title)+'<i aria-hidden="true">→</i></b>'+
      '<span class="edition-info">'+esc(label)+' · '+countCards(info)+t(' 张',' cards')+'</span>',id,'edition-pick')
  })
  modal(t('选择本局版本','Choose an edition'),'<p class="edition-lead">'+(practice?t('单人试局，电脑会补齐所有空位。','Play solo with a bot in every other seat.'):t('点选版本创建房间，邀请好友一起登船。','Choose an edition, then invite friends aboard.'))+'</p>'+
    '<div class="editions">'+choices.join('')+'</div>'+
    '<p class="edition-note">'+t('开局随机分配角色，候船头像不影响抽取。','Roles are dealt at random, regardless of your avatar.')+'</p>')
}
function turnButton(m,label,cls='gold'){
  return button('move',label,state.moves.indexOf(m),cls)
}
const play=m=>act('play',{step:state.step,move:m})
const action=(op,label,cls='gold')=>can(op)?turnButton(legal(op)[0],label,cls):''
const pickMove=(m,title)=>turnButton(m,title,'pick')
function art(c){
  const k=c.kind
  const tile=itemTiles.get(items[k]?.art)
  if(tile!==undefined)return newTile('gear',tile)
  if(k==='compass'||k==='ring')return '<span class="gear tile '+(k==='ring'?'tile2':'tile0')+'"></span>'
  return picture(['knife','hook','club'].includes(k)?'power':k)
}
function card(c,where='item'){
  const badge=c.value?c.value+t('分',' pts'):c.open?t('已撑开','Open'):items[c.kind].power?'+'+items[c.kind].power:''
  return '<button class="item" data-do="'+where+'" data-val="'+c.id+'" aria-label="'+cardName(c)+'">'+
    (badge?'<i>'+badge+'</i>':'')+art(c)+'<strong>'+items[c.kind].name+'</strong></button>'
}
function badge(p){
  if(p.lost)return t('离船','Gone')
  if(!alive(p))return t('死亡','Dead')
  if(!awake(p))return t('昏迷','KO')
  if(p.need)return t('渴 ×','Thirst ×')+p.need
  if(state.over.includes(p.id))return t('落水','Wet')
  if(state.fight?.attack.includes(p.id))return t('进攻','ATK')
  if(state.fight?.defend.includes(p.id))return t('防守','DEF')
  return ''
}
const names=ids=>ids.map(who).join(t('、',', '))
function seat(p){
  const b=badge(p)
  const drink=p.drank?'<span class="wine-stamp" title="'+t('已饮酒，本轮战力 +3，额外口渴一次','Wine gives +3 strength and +1 thirst this round')+'">'+t('酒','W')+'</span>':''
  const extra=p.face.length||drink?'<span class="seen">'+drink+p.face.map(c=>'<span title="'+cardName(c)+'">'+art(c)+'</span>').join('')+'</span>':''
  const marks=(p.fought?'<i class="port" title="'+t('今天打过斗','Fought today')+'">'+t('斗','F')+'</i>':'')+
    (p.rowed?'<i class="starboard" title="'+t('今天划过船','Rowed today')+'">'+t('划','R')+'</i>':'')
  const side=state.fight?.attack.includes(p.id)?' attacking':state.fight?.defend.includes(p.id)?' defending':''
  return button('player','<span class="portrait">'+face(p)+marks+'</span><b>'+role(p).short+'</b><span class="guest">'+(isMe(p)?t('我','You'):esc(displayName(p)))+'</span>'+
    '<span class="hp">'+Math.max(0,role(p).size-p.wounds)+'/'+role(p).size+'</span>'+
    '<span class="meta">'+t('力 ','Str ')+strength(p)+t('　手 ',' · Hand ')+p.count+'</span>'+extra+
    (b?'<em>'+b+'</em>':'')+(isMe(p)?'<u>'+t('我','You')+'</u>':''),p.id,
    'passenger'+side+(state.active===p.id?' active':'')+(!awake(p)?' faint':'')+(isMe(p)?' self':''))
}
function waterline(){
  const s=state
  return '<div class="summary"><strong>'+t('第 ','Day ')+s.day+t(' 天','')+'</strong><span class="stage-name">'+phaseTitle[s.phase]+'</span>'+
    '<span class="decks">'+t('物资 ','Supplies ')+s.remaining+t('　航海 ',' · Navigation ')+s.navLeft+t('　候选 ',' · Saved ')+s.stack+'</span>'+
    '<div class="birds" aria-label="'+t('已见 '+s.birds+' 只海鸟','Birds sighted · '+s.birds)+'">'+Array.from({length:4},(_,i)=>'<i class="'+(i<s.birds?'seenbird':'')+'">'+picture('gull')+'</i>').join('')+
    '<b>'+s.birds+' / 4</b></div></div>'
}
function team(){
  return '<div class="direction"><span>'+t('船头 · 补给','Bow · supplies')+'</span><span>'+t('点角色查看物资和伤势','Tap a passenger for details')+'</span><span>'+t('掌舵 · 船尾','Helm · stern')+'</span></div><div id="crew">'+state.players.filter(p=>!p.lost).map(seat).join('')+'</div>'
}
const shortList=k=>formatFor(state.format).order.every(key=>k.includes(key))?t('全员','Everyone'):k.split('').filter(c=>state.players.some(p=>p.role===c&&!p.lost)).map(c=>roles[c].short).join(t('、',', '))||t('无人','Nobody')
const overboard=n=>n.drinkers?t('本轮饮酒者','Wine drinkers'):shortList(n.over)
function route(n,i){
  const row=state.phase==='row'
  const on=!!(mask&(1<<i))
  const icon=n.bird?picture('gull'):picture('boat')
  const body='<b class="'+(n.bird<0?'bad':'')+'">'+icon+birdWord(n.bird)+'<i>'+navId(n)+'</i></b>'+
    '<span>'+t('落水　','Overboard · ')+overboard(n)+'</span><span>'+t('口渴　','Thirst · ')+shortList(n.thirst)+'</span>'+
    '<small>'+t('','Extra thirst · ')+extraThirst(n)+t('额外口渴','')+'</small>'+
    '<strong>'+(row?(on?t('✓ 留给船尾','✓ Save for helm'):t('放回堆底','Return to deck')):t('选择此航向','Sail this way'))+'</strong>'
  if(!row)return turnButton(legal('nav').find(m=>m.card===n.id),body,'route')
  return '<button type="button" class="route'+(on?' kept':'')+'" data-do="mask" data-val="'+i+'" aria-pressed="'+on+'">'+body+'</button>'
}
function steerLabel(){
  const kept=state.options.filter((_,i)=>mask&(1<<i)).length
  return t('完成划船 · 留 '+kept+' 张','Finish rowing · Save '+kept)
}
function chooseRoute(card,i){
  mask^=1<<i
  const keep=!!(mask&(1<<i))
  card.classList.toggle('kept',keep)
  card.setAttribute('aria-pressed',String(keep))
  card.querySelector('strong').textContent=keep?t('✓ 留给船尾','✓ Save for helm'):t('放回堆底','Return to deck')
  const submit=document.querySelector('.ops .steer')
  submit.dataset.val=state.moves.findIndex(m=>m.op==='steer'&&m.mask===mask)
  submit.textContent=steerLabel()
  effects.pick(card,keep)
}
function navLine(n){
  if(!n)return ''
  const named=shortList(n.thirst)
  const thirst=[named!==t('无人','Nobody')&&named,n.row&&t('划船者','rowers'),n.fight&&t('参战者','fighters')].filter(Boolean).join(t('、',', '))||t('无人','Nobody')
  return '<p class="navline">'+t('航海 ','Route ')+navId(n)+' · '+birdWord(n.bird)+t('　落水 ',' · Overboard · ')+overboard(n)+t('　口渴 ',' · Thirst · ')+thirst+'</p>'
}
const ask=()=>state.offer.card==='cannibal'?t('使用人吃人','Play Cannibal'):state.offer.card==='seat'?t('换座','Swap seats'):state.offer.card==='hidden'?t('抢随机暗牌','Take a random hidden card'):t('抢 ','Take ')+(eventTerms(state.offer.label||'')||t('指定明牌','a face-up card'))
function rowingHint(s,p){
  if(!alive(p))return t('角色已死亡，不能再行动。','You have died and can no longer act.')
  if(!awake(p))return t('昏迷时不能划船。','You cannot row while unconscious.')
  if(p.rowed)return t('今天已划船。航海牌有船桨时，多渴 1 次。','You rowed today. An oar on the navigation card adds 1 thirst.')
  if(s.phase==='action'&&s.active===p.id&&!s.navLeft)return t('航海牌堆已空。','The navigation deck is empty.')
  if(s.phase==='supply')return t('分完补给，轮到你行动时就能划船，无需船桨。','After supplies, you can row on your turn without an oar.')
  if(s.order.indexOf(p.id)<s.turn)return t('今天的行动已结束，下次行动时可划船。','You have acted today. You can row on your next turn.')
  if(s.phase==='respond'||s.phase==='fight'||s.phase==='object'){
    if(s.offer.from===p.id)return t('你已选择','Your action is “')+ask()+t('，今天不能再划船。','”. You cannot row again today.')
    return t('等请求处理完，轮到你行动时可划船。','Once the request is resolved, you can row on your turn.')
  }
  return t('等轮到你行动时可划船，无需船桨。','You can row on your turn, even without an oar.')
}
function rowButton(){
  const count=Math.min(state.navLeft,2+mine().face.filter(c=>c.kind==='oars').length)
  return action('row',picture('oars')+t('划船 · 看 '+count+' 张','Row · View '+count),'gold row-action')
}
function phase(){
  const s=state,p=mine(),turn=s.active===s.self,actor=s.active?who(s.active):''
  const rest=s.players.filter(q=>awake(q)&&!s.done.includes(q.id))
  let title='',tip='',body='',ops=''
  switch(s.phase){
    case 'supply':
      title=turn?t('选一张补给','Choose a supply'):t('等待','Waiting for ')+actor+t('选择补给',' to pick a supply')
      tip=turn?t('点牌查看效果，留下 1 张，其余传给下一个人。','Tap a card to inspect it. Keep one and pass the rest.'):t('从船头往船尾依次选择。','Pick in order from bow to stern. ')+(formatFor(s.format).stock.wine?t('分补给时仅能转交酒牌。','Only wine may change hands during supplies.'):t('分补给时不能交易。','No trading during supplies.'))
      if(turn)body='<div class="tray">'+s.pool.map(c=>card(c,'pool')).join('')+'</div>'
      break
    case 'action':
      title=turn?t('轮到你行动','Your turn'):t('轮到'+actor+'行动',actor+'’s turn')
      tip=turn?(!can('row')?t('航海牌堆已空，请选择其他行动。','The navigation deck is empty. Choose another action.'):s.hand.some(c=>c.kind==='oars')?t('可直接划船。先亮出手里的船桨，每支多看 1 张。','Row now, or reveal your oars first to see an extra card per oar.'):t('每天选一项行动。无需船桨就能划船，查看航海牌。','Take one action each day. You can row to see navigation cards even without an oar.')):
        awake(p)?t('你可以点自己的物资亮牌或交给同伴。','Tap a supply to reveal it or give it to another passenger.'):t('行动按今天开始时的座次进行。','Turns follow the seating order at the start of the day.')
      if(turn)ops=rowButton()+button('swap',t('换座','Swap seats'))+button('mug',t('抢劫','Rob'),'','quiet',!can('mug'))+
        button('special',t('特殊行动','Special action'),'','quiet',!can('special'))+action('pass',t('休息','Rest'),'quiet')
      break
    case 'row':case 'navigate':{
      const row=s.phase==='row'
      title=turn?(row?t('划船 · 决定每张牌的去向','Row · Sort your cards'):t('选择今天的航向','Choose today’s course')):actor+(row?t('正在划船',' is rowing'):t('正在掌舵',' is at the helm'))
      tip=turn?(row?t('点牌留给船尾，再点取消。未选的牌放回堆底。','Tap to save a card for the helm. Tap again to undo. Other cards go to the bottom of the deck.'):t('先结算海鸟，再处理落水和口渴。','Resolve birds first, then overboard and thirst.')):t('航海牌只有作决定的人能看见。','Only the player deciding can see the navigation cards.')
      if(turn){
        if(s.options.length>2)tip+=t(' 共 '+s.options.length+' 张，可左右滑动。',' Swipe to see all '+s.options.length+' cards.')
        if(s.options.length)body='<div class="routes" aria-label="'+t('航海牌','Navigation cards')+'">'+s.options.map(route).join('')+'</div>'
        if(row)ops=turnButton(legal('steer').find(m=>m.mask===mask),steerLabel(),'gold steer')
        else ops=action('compass',t('指南针 · 多看 1 张','Compass · View 1 more'))+(!s.options.length?action('nav',t('直接翻牌','Draw from deck'),'quiet'):'')
      }
      break
    }
    case 'respond':
      title=who(s.offer.from)+t(' 向 ',' → ')+who(s.offer.to)+t(' 提出',' · ')+ask()
      tip=turn?t('拒绝将引发打斗，平局时你获胜。','Refuse to start a fight. You win ties.'):t('等待','Waiting for ')+actor+t('回应',' to respond')
      ops=action('accept',t('同意','Accept'))+action('refuse',t('拒绝并打斗','Refuse and fight'),'quiet')
      break
    case 'object':{
      const user=who(s.offer.from)
      title=user+t(' 使用「人吃人」',' plays Cannibal')
      body='<p class="navline">'+t('指定死者 · ','Body · ')+who(s.offer.to)+'</p>'
      tip=t('若无人反对，移除这名死者，每名存活者恢复 1 点体力。反对会引发打斗。','Unless someone objects, remove the body and heal 1 wound per survivor. Objecting starts a fight.')
      ops=action('oppose',t('反对并发起打斗','Object and fight'),'quiet')+action('done',t('不反对','No objection'))
      break
    }
    case 'follow':{
      const wine=s.follow.kind==='wine'
      const drink=wine?t('酒','wine'):t('水','water')
      title=turn?t('要跟着喝','Share a drink of ')+drink+t('吗？','?'):t('等待黄夫人决定是否跟饮','Waiting for Madame Wong to decide')
      tip=who(s.follow.from)+t(' 使用了',' used ')+(wine?t('借酒壮胆','wine'):t('淡水','water'))+t('。','. ')+(turn?t('你无需出牌。','No card needed.'):'')
      body='<div class="shared-sip">'+newTile('gear',wine?4:5)+(wine?t('本轮战力 +3，轮末口渴 +1','+3 strength this round, +1 thirst at the end'):t('解除自己 1 次口渴','Quench 1 thirst'))+'</div>'
      ops=action('share',t('跟着喝','Share ')+drink)+action('decline',t('这次不喝','Pass'),'quiet')
      break
    }
    case 'fight':{
      const f=s.fight
      const contested=s.offer.card==='cannibal'
      title=contested?t('阻止「人吃人」 · ','Stop Cannibal · ')+who(s.offer.to):ask()+t(' · 打斗',' · Fight')
      body='<div class="versus"><div>'+t('进攻 ','Attack ')+f.a+'<small>'+names(f.attack)+'</small></div><i>VS</i><div>'+t('防守 ','Defense ')+f.d+'<small>'+names(f.defend)+'</small></div></div>'
      tip=contested?t('进攻方获胜可以阻止这次行动。平局防守方胜，照常移除死者并治疗。','Attackers can stop the action by winning. Defenders win ties and proceed with removal and healing.'):t('平局防守胜。可点手牌增加战力。有人加入或加力后需再次确认。','Defenders win ties. Tap cards to add strength. Confirm again after anyone joins or adds strength.')
      ops=action('attack',contested?t('进攻 · 反对','Attack · Object'):t('加入进攻','Join attack'),'quiet')+action('defend',contested?t('防守 · 支持','Defend · Support'):t('加入防守','Join defense'),'quiet')+action('boost',t('信号枪 +8','Flare +8'),'quiet')+action('done',t('确认结算','Confirm'))
      break
    }
    case 'over':
      title=names(s.over)+t(' 落水',' · Overboard')
      tip=s.chum?t('鲨鱼来袭！每位落水者额外受 ','Sharks! Extra wounds per passenger in the water · ')+s.chum+t(' 伤，救生圈只能免去普通落水伤害。','. Life rings only prevent ordinary overboard damage.'):t('可使用救生圈或鱼饵桶。落水会失去救生圈以外的明牌。','Play a life ring or chum. Anyone overboard loses all face-up cards except life rings.')
      body=navLine(s.current)
      ops=(can('save')?button('save',t('使用救生圈','Use life ring')):'')+action('chum',t('使用鱼饵桶','Play chum'),'quiet')+action('done',t('确认落水结算','Resolve overboard'))
      break
    case 'thirst':
      title=t('口渴 · ','Thirst · ')+s.players.filter(q=>q.need).map(q=>role(q).short+' ×'+q.need).join(t('、',', '))
      tip=t('每份淡水抵消一次口渴。结算时每缺一份水就受 1 伤。','Each water card cancels 1 thirst. Take 1 wound for each thirst left.')
      body=navLine(s.current)
      ops=(can('water')?button('water',t('分配淡水','Give water'),'','gold'):'')+action('done',p.need?t('确认承担剩余伤害','Accept remaining wounds'):t('确认结算','Confirm'),'quiet')
      break
  }
  if(can('drink')){
    const wine=legal('drink').find(m=>p.face.some(c=>c.id===m.card))||legal('drink')[0]
    ops+=button('item',newTile('gear',4)+t('喝酒 +3 · 口渴 +1','Wine +3 · Thirst +1'),wine.card,'quiet drink-op')
  }
  if(!s.active&&rest.length)body+='<p class="waitingfor">'+t('待确认 · ','Waiting for · ')+rest.map(q=>role(q).short).join(t('、',', '))+'</p>'
  const hint=can('row')||(s.phase==='row'&&turn)||['follow','object'].includes(s.phase)?'':
    '<div class="row-status"><button disabled>'+picture('oars')+t('划船','Row')+'</button><span>'+rowingHint(s,p)+'</span></div>'
  return '<section class="stage">'+vignette(s.phase)+'<h2>'+title+'</h2><p>'+tip+'</p>'+body+(ops?'<div class="ops">'+ops+'</div>':'')+hint+'</section>'
}
function hand(){
  const p=mine(),s=state
  return '<div class="handline"><strong>'+t('我的手牌 · ','Hand · ')+p.count+'</strong>'+
    '<small>'+t('战力 ','Strength ')+strength(p)+(p.drank?t('（含酒 +3）',' (wine +3)'):t('　生存 ',' · Survival ')+role(p).vp+t(' 分',' pts'))+'</small>'+button('secret',t('我的爱恨','Love & hate'),'', 'quiet')+'</div>'+
    '<div id="hand" class="tray">'+(s.hand.map(c=>card(c)).join('')||'<small>'+t('暂无暗牌','No hidden cards')+'</small>')+
    (p.face.length?'<span class="face-label">'+t('明牌','Face up')+'</span>'+p.face.map(c=>card(c)).join(''):'')+'</div>'
}
function results(){
  const s=state,top=s.results[0].total
  return '<section class="stage final">'+vignette('end')+'<div class="eyebrow">'+t('第 ','Day ')+s.day+t(' 天　·　四只海鸟',' · Four birds')+'</div><h2>'+t('救生艇靠岸','Land at last!')+'</h2><p>'+
    s.results.filter(x=>x.total===top).map(x=>esc(displayName(get(x.id)))).join(t('、',', '))+t(' 以 ',' · Winning score · ')+top+t(' 分获胜',' pts')+'</p>'+
    '<div class="scores">'+s.results.map(x=>{
      const p=get(x.id)
      return '<div class="score">'+face(p)+'<div><b>'+esc(displayName(p))+' · '+role(p).name+(isMe(p)?t('（我）',' (you)'):'')+'</b><small>'+t('生存 ','Survival ')+x.survival+t('　财宝 ',' · Treasure ')+x.loot+t('　爱 ',' · Love ')+roles[x.loved].short+' +'+x.love+t('　恨 ',' · Hate ')+roles[x.hated].short+' +'+x.hate+'</small></div><strong>'+x.total+'</strong></div>'
    }).join('')+'</div>'+(host()?button('again',t('再来一局','Play again'),'','gold'):t('等待房主重开','Waiting for the host to restart'))+'</section>'
}
function lobby(){
  const s=state,ready=s.players.every(p=>p.ready||p.id===s.host)
  const format=formatFor(s.format), max=format.order.length, min=format.min
  const label=s.format&&s.format!=='base'?esc(format.title):'LIFEBOAT'
  return '<section class="stage lobby"><div class="eyebrow">'+label+' · '+rangeLabel(format)+t(' 人',' players')+'</div><h2>'+t('等待同伴登船','Waiting for passengers')+'</h2><p>'+t('开局后随机分配角色、爱慕与憎恨对象。','Roles, love and hate are dealt at random when the game starts.')+'</p><div class="berths">'+
    s.players.map(p=>'<div>'+icon(p.avatar)+'<b>'+esc(displayName(p))+(isMe(p)?t(' · 我',' · You'):'')+'</b><small>'+(p.bot?t('电脑','Bot'):!p.online?t('已离线','Offline'):p.id===s.host?t('房主','Host'):p.ready?t('已准备','Ready'):t('待准备','Not ready'))+'</small>'+
    (host()&&(p.bot||!p.online)?button(p.bot?'removeBot':'removeOffline',t('移除','Remove'),p.id,'remove'):'')+'</div>').join('')+
    (s.players.length<max?button('copy',t('＋ 邀请好友','+ Invite'),'','empty'):'')+'</div><div class="ops">'+
    (host()?((s.players.length<max?button('addBot',t('＋ 添加电脑','+ Add bot')):'')+button('start',t('开始游戏','Start game'),'','gold',s.players.length<min||!ready)):button('ready',mine().ready?t('取消准备','Unready'):t('我准备好了','Ready'),'','gold'))+
    '</div><p>'+s.players.length+' / '+max+t(' 人登船　',' aboard · ')+(s.players.length<min?t('还需 '+(min-s.players.length)+' 人','Need '+(min-s.players.length)+' more'):!ready?t('等待全员准备','Waiting for everyone to get ready'):t('可以出发了','Ready to sail'))+'</p></section>'
}
function render(){
  const s=state
  $('home').hidden=true
  $('room').hidden=$('leave').hidden=false
  document.body.classList.add('playing')
  const disconnected=!get(s.host).online
  $('bar').innerHTML=button('copy','<b>'+s.code+'</b> <span>'+(s.started?t('复制','Copy'):t('邀请','Invite'))+'</span>','','quiet roomid')+
    (s.started?'<div class="identity">'+face(mine())+'<b>'+role(mine()).name+'</b></div>':'')+
    (disconnected?button('claim',t('接任','Take over')):host()&&s.started&&!s.results&&s.players.some(p=>!p.online&&!p.auto)?button('trust',t('托管','Auto')):'')+
    button('messages',t('日志','Log'),'','quiet mobile'+(s.log.some(l=>l.n>lastEvent&&l.who&&l.who!==mine().name)&&lastEvent?' unread':''))
  const pos=$('hand')?.scrollLeft||0
  $('board').innerHTML=!s.started?lobby():waterline()+(s.results?results():team()+phase()+hand())+
    '<button class="recent" data-do="messages">'+esc(logText(s.log.at(-1),s.players))+'　›</button>'
  if($('hand'))$('hand').scrollLeft=pos
  const strip=document.querySelector('.routes')
  if(routeScroll&&strip){
    strip.classList.add('resumed')
    strip.scrollLeft=routeScroll
  }
  renderFeed()
  effects.playback.mount()
  receipts.update(s)
}
function targetTitle(p){
  const left=Math.max(0,role(p).size-p.wounds)
  if(!alive(p))return face(p)+'<div><b>'+role(p).name+'</b><small>'+t('已死亡 · ','Dead · ')+p.count+t(' 张暗牌　',' hidden · ')+p.face.length+t(' 张明牌',' face up')+'</small></div>'
  return face(p)+'<div><b>'+role(p).name+(isMe(p)?t(' · 我',' · You'):'')+'</b><small>'+t('体力 ','Health ')+left+' / '+role(p).size+t('　暗牌 ',' · Hidden ')+p.count+t('　战力 ',' · Strength ')+strength(p)+(p.need?t('　口渴 ',' · Thirst · ')+p.need:'')+'</small></div>'
}
function targets(op,filter=()=>true){
  return legal(op).filter(filter).map(m=>pickMove(m,targetTitle(get(m.target)))).join('')
}
function player(p){
  const r=role(p),s=state
  const labels=[p.bot?t('电脑','Bot'):p.auto?t('托管','Auto'):p.online?t('在线','Online'):t('离线','Offline'),p.lost?t('已离船','Gone'):alive(p)?awake(p)?t('清醒','Awake'):t('昏迷','Unconscious'):t('死亡','Dead'),
    p.rowed?t('已划船','Rowed'):'',p.fought?t('已打斗','Fought'):'',p.drank?t('已喝酒，战力 +3，口渴 +1','Had wine · +3 strength, +1 thirst'):''].filter(Boolean).join(' · ')
  modal(r.name+(english?'':' <small>'+r.en+'</small>'),face(p)+'<p>'+esc(displayName(p))+'　'+labels+'</p><h3>'+t('体型 ','Size ')+r.size+t('　受伤 ',' · Wounds ')+p.wounds+t('　生存 ',' · Survival ')+r.vp+t(' 分',' pts')+'</h3><p>'+r.skill+'</p>'+
    '<h3>'+t('暗牌 ','Hidden ')+p.count+t(' 张　战力 ',' · Strength ')+strength(p)+'</h3>'+
    (p.face.length?'<div class="tray">'+p.face.map(c=>card(c,'public')).join('')+'</div>':'<p>'+t('没有亮出的物资','No face-up supplies')+'</p>')+
    legal('swap').filter(m=>m.target===p.id).map(m=>turnButton(m,t('向对方提出换座','Request a seat swap'),'primary')).join('')+
    (legal('mug').some(m=>m.target===p.id)?button('rob',t('向对方抢劫','Rob this passenger'),p.id,'demo'):'')+
    (isMe(p)?button('secret',t('查看爱恨与航行情况','View love, hate and voyage'),'','primary'):''))
}
function secrets(){
  const s=state
  modal(t('我的爱恨','Love & hate'),'<p>'+t('只有你能看到。获救后公开所有人的爱恨。','Only you can see this. All loyalties are revealed at rescue.')+'</p>'+
    [['love',t('爱慕','Love'),'heart'],['hate',t('憎恨','Hate'),'hate']].map(([k,label,pic])=>{
      const person=s.players.find(q=>q.role===s[k])
      const self=isMe(person)
      const hint=k==='love'?t('存活可得 ','If alive + ')+role(person).vp+t(' 分',' pts'):self?t('除自己和爱慕对象外，死者按体型计分','Score the size of each dead passenger except yourself and your love.'):t('死亡可得 ','If dead + ')+role(person).size+t(' 分',' pts')
      return '<div class="relation">'+face(person)+'<div><b>'+label+' · '+role(person).name+(self?t('（自己）',' (yourself)'):'')+'</b><small>'+hint+'</small></div>'+picture(pic)+'</div>'
    }).join('')+
    '<h3>'+role(mine()).name+t(' · 体型 ',' · Size ')+role(mine()).size+t(' · 生存 ',' · Survival ')+role(mine()).vp+t(' 分',' pts')+'</h3><p>'+role(mine()).skill+'</p>'+
    '<h3>'+esc(formatFor(s.format).title)+t(' · 今天的行动顺序',' · Today’s turn order')+'</h3><p>'+s.order.filter(id=>!get(id).lost).map(who).join(' → ')+'</p>'+
    '<p>'+t('物资剩余 ','Supplies left ')+s.remaining+t('　已弃 ',' · Discarded ')+s.discarded+t('　航海剩余 ',' · Navigation left ')+s.navLeft+t('　候选 ',' · Saved ')+s.stack+'</p>'+
    (s.previous?'<h3>'+t('上次航海','Last course')+'</h3>'+navLine(s.previous):''))
}
function inspect(c,origin){
  if(!c)return
  const spec=formatFor(state.format).stock[c.kind]||items[c.kind]
  const sel=op=>legal(op).filter(m=>m.card===c.id)
  const has=op=>sel(op).length>0
  let ops=''
  if(origin==='history')ops='<p class="foot">'+t('这张牌已不在你手中。','You no longer hold this card.')+'</p>'
  else if(origin==='pool')ops=turnButton(sel('supply')[0],t('留下这张补给','Keep this supply'),'primary')
  else if(origin==='item'||myCard(c.id)){
    const specialLabel=has('discardKit')?t('治疗并保留医疗箱','Heal and keep the kit'):c.kind==='cannibal'?t('指定死者 · 消耗行动','Choose a body · Uses your action'):t('使用 · 消耗行动','Use as your action')
    if(c.kind==='wine'&&mine().drank)ops+='<p class="foot">'+t('这轮已饮酒，不能再喝。','You have already had wine this round.')+'</p>'
    if(c.kind==='cannibal'&&!has('special'))ops+='<p class="foot">'+t('轮到你行动且船上有死者时才能使用。','Use on your turn if a body is still aboard.')+'</p>'
    for(const [op,label] of [['special',specialLabel],['discardKit',t('治疗后弃掉医疗箱','Heal and discard the kit')],['drink',has('show')?t('亮牌并喝酒 · 战力 +3','Reveal and drink · +3 strength'):t('喝酒 · 战力 +3','Drink wine · +3 strength')],['water',t('分配淡水','Give water')],['save',t('抛出救生圈','Throw life ring')],['protect',t('给昏迷者戴上救生圈','Give life ring to an unconscious passenger')],['chum',t('使用鱼饵桶','Play chum')],['boost',t('打斗战力 +8','Add 8 strength in this fight')],['compass',t('增加航向','Add a route')],['show',c.kind==='wine'?t('只亮牌，暂时不喝','Reveal without drinking'):t('亮为明牌','Reveal')],['give',t('交给同伴','Give to another passenger')]]){
      if(!has(op))continue
      ops+=sel(op)[0].target?button('target',label,op+'-'+c.id,'primary'):turnButton(sel(op)[0],label,'primary')
    }
    if(c.kind==='oars'&&!has('show')&&can('row'))ops+=rowButton()
    if(!ops)ops='<p class="foot">'+t('当前阶段没有适用的操作。','No available actions in this phase.')+'</p>'
  }
  modal(cardName(c),'<div class="bigart">'+art(c)+'</div><p>'+spec.info+'</p>'+ops)
  if(origin==='item'||origin==='history')receipts.viewed(c.id)
}
function rob(id){
  const p=get(id)
  modal(t('抢劫 · ','Rob · ')+who(id),'<p>'+t('选择要抢的一张牌。','Choose a card to take. ')+(mine().role==='K'?t('抢随机暗牌不能被拒绝。','A random hidden card cannot be defended.'):t('对方可拒绝并发起打斗。','The other player may refuse and fight.'))+'</p>'+
    legal('mug').filter(m=>m.target===id).map(m=>{
      const c=p.face.find(c=>c.id===m.card)
      return pickMove(m,c?art(c)+cardName(c):t('随机一张暗牌 · 共 '+p.count+' 张','Random hidden card · Hand size '+p.count))
    }).join(''))
}
document.addEventListener('click',async e=>{
  const section=e.target.closest('#pane summary')
  if(section)return requestAnimationFrame(()=>{
    if(section.parentElement?.open)section.scrollIntoView({block:'start'})
  })
  const b=e.target.closest('button[data-do]')
  if(!b||b.disabled||busy)return
  const {do:op,val}=b.dataset,s=state
  // Old controls may still have focus while the playback panel is visible.
  // Keep navigation, chat and room exit available, but never submit a stale move.
  if(effects.playback.active()&&!['help','close','copy','messages','back','exit','leave','dismissLoot'].includes(op))return
  effects.gesture(op)
  switch(op){
    case 'icon':currentIcon=Number(val);return home(mode)
    case 'create':case 'join':return home(op)
    case 'practice':return enter(true)
    case 'tryFormat':case 'createFormat':return enter(op==='tryFormat',val)
    case 'help':return modal(t('怒海求生 · 游戏规则','Lifeboat · Rules'),!s&&formats.both?
      '<p>'+t('以下为双扩展规则。开局时可选基础版、单个扩展或双扩展。','These rules include both expansions. Choose the base game, one expansion or both when creating a room.')+'</p>'+guide('both'):guide(s?.format))
    case 'close':return $('modal').close()
    case 'exit':return modal(t('确认离桌？','Leave the table?'),'<p>'+(s.started&&!s.results?t('离桌后本局将由电脑接手。暂时离开可直接关闭网页，保留链接即可重连。','A bot will take your seat for the rest of the game. For a short break, close the page and use the same link to return.'):t('离桌后将释放你的座位。','Your seat will be released.'))+'</p>'+button('leave',t('确认离桌','Leave table'),'','primary'))
    case 'messages':
      $('side').classList.add('open')
      document.querySelector('[data-do="messages"]').classList.remove('unread')
      $('log').scrollTop=$('log').scrollHeight
      return
    case 'back':return $('side').classList.remove('open')
    case 'copy':{
      const invite=new URL(location.pathname,location.origin)
      invite.searchParams.set('lang',t('zh','en'))
      invite.hash=s.code
      try{await navigator.clipboard.writeText(invite.href);toast(s.started?t('已复制本局链接，原座位可重连','Link copied. Use it to return to your seat.'):t('已复制邀请链接','Invite link copied'))}
      catch{modal(t('邀请同伴','Invite friends'),'<p>'+t('将链接发给朋友','Share this link with friends')+'</p><input readonly id="link">');$('link').value=invite.href;$('link').select()}
      return
    }
    case 'trust':return modal(t('离线托管','Temporary bot'),'<p>'+t('离线满 30 秒可由电脑暂时操作，重连后本人接手。','After 30 seconds offline, a bot can take over until the player returns.')+'</p>'+s.players.filter(p=>!p.online&&!p.auto).map(p=>button('auto',targetTitle(p),p.id,'pick')).join(''))
    case 'auto':case 'removeBot':case 'removeOffline':return act(op,{target:val})
    case 'player':return player(get(val))
    case 'secret':return secrets()
    case 'pool':return inspect(s.pool.find(c=>c.id===val),op)
    case 'public':return inspect(s.players.flatMap(p=>p.face).find(c=>c.id===val),op)
    case 'item':return inspect(myCard(val),op)
    case 'dismissLoot':return receipts.advance()
    case 'receipt':{
      const entry=s.receipts?.find(r=>r.n===Number(val))
      if(!entry)return
      const held=myCard(entry.card.id)
      return inspect(held||entry.card,held?'item':'history')
    }
    case 'move':return play(s.moves[Number(val)])
    case 'mask':return chooseRoute(b,Number(val))
    case 'swap':return modal(t('选择换座对象','Swap seats with whom?'),'<p>'+t('今天的行动顺序不变。掌舵人按交换后的座位确定。','Today’s turn order stays the same. The new seating order determines who steers.')+'</p>'+targets(op))
    case 'mug':return modal(t('选择抢劫对象','Who will you rob?'),s.players.filter(p=>legal(op).some(m=>m.target===p.id)).map(p=>button('rob',targetTitle(p),p.id,'pick')).join(''))
    case 'rob':return rob(val)
    case 'special':return modal(t('特殊行动','Special action'),[...new Set(legal(op).map(m=>m.card))].map(id=>button('item',art(myCard(id))+cardName(myCard(id)),id,'pick')).join(''))
    case 'water':case 'save':{
      const first=legal(op)[0].card
      return modal(op==='water'?t('给谁一份淡水？','Who gets water?'):t('把救生圈给谁？','Who gets the life ring?'),targets(op,m=>m.card===first))
    }
    case 'target':{
      const [key,id]=val.split('-')
      const card=myCard(id)
      const title=card.kind==='cannibal'?t('选择要移除的死者','Choose a body to remove'):key==='discardKit'?t('治疗后弃掉医疗箱','Heal and discard the kit'):key==='special'&&card.kind==='medical'&&mine().role==='D'?t('治疗并保留医疗箱','Heal and keep the kit'):t('选择对象 · ','Choose a passenger · ')+cardName(card)
      return modal(title,targets(key,m=>m.card===id))
    }
    default:return act(op)
  }
})
installLanguage(()=>{
  if(mode)home(mode)
  if(state){
    routeScroll=document.querySelector('.routes')?.scrollLeft??routeScroll
    render()
  }
  effects.updateToggle()
  receipts.refresh()
  $('toast').hidden=true
  if($('signal').textContent)$('signal').textContent=$('signal').hasAttribute('data-offline')?t('重连中','Reconnecting'):t('已连接','Connected')
  const available=Object.values(formats)
  const min=Math.min(...available.map(f=>f.min)), max=Math.max(...available.map(f=>f.order.length))
  document.querySelector('.headline .eyebrow').innerHTML=t('LIFEBOAT','SURVIVAL AT SEA')+' <i>✦</i> '+min+' — '+max+t(' 人',' PLAYERS')
  document.querySelector('#entry .demo').textContent=t('单人试局 · 选择版本与电脑同船　↗','Play solo with bots · Choose edition ↗')
  document.querySelector('#entry .fine').textContent=min+'–'+max+t(' 人 · 基础版、食人族、借酒壮胆可选',' players · Base game and two expansions')
})
$('name').value=storage.get('name')
const code=location.hash.slice(1).toUpperCase()
if(globalThis.ClubTable){
  seatToken='club'
  if(ClubTable.replay)ClubTable.mount(next=>{state=next;render()})
  else act('sync')
}else if(/^[A-Z2-9]{8}$/.test(code)){
  $('code').value=code
  if(storage.get(code))resume(code)
  else home('join')
}else home('create')
const refresh=()=>{if(!globalThis.ClubTable?.replay&&seatToken&&!document.hidden)act('sync',{code:state?.code||$('code').value})}
setInterval(refresh,1350)
document.addEventListener('visibilitychange',refresh)
window.addEventListener('hashchange',()=>location.reload())
