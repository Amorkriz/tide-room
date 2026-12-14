import {roles,crew,items,awake,alive,strength,cardName,phaseTitle} from './data.js'
import {guide, birdWord, extraThirst, navId} from './guide.js'
import {picture} from './illustrations.js'
import {installEffects} from './effects.js'
import {vignette} from './voyage.js'
import {installReceipts,sourceText} from './receipts.js'
import {formats,formatFor,rangeLabel,countCards} from './formats.js'
const $ = id => document.getElementById(id)
const esc = value => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c])
const icons = ['红领巾','红毛线帽','银色卷发','红发笑脸','黄色头巾','蓝外套','听诊器','玉簪']
const icon = i => i>=6?newTile('avatar',i===6?0:3):`<span class="avatar tile tile${i}" aria-hidden="true"></span>`
const button = (op, label, value='', cls='quiet', off=false) =>
  `<button type="button" class="${cls}" data-do="${op}" data-val="${value}" ${off?'disabled':''}>${label}</button>`
const storage = {
  set(k,v) { try {localStorage.setItem('boat:'+k,v)} catch {} },
  get(k) { try {return localStorage.getItem('boat:'+k)||''} catch {return ''} }
}
const effects=installEffects(storage,toast)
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
  $('submit').innerHTML=(mode==='join'?'加入房间':'创建房间')+' <span>→</span>'
  document.querySelectorAll('.tabs button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.do===tab))
  $('avatars').innerHTML=icons.map((name,i)=>`<button type="button" data-do="icon" data-val="${i}" aria-label="${name}" aria-pressed="${currentIcon===i}">${icon(i)}</button>`).join('')
}
function reset(){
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
  history.replaceState(null,'',location.pathname)
  home('create')
}
function renderFeed(){
  const feed=$('log')
  const end=feed.scrollHeight-feed.scrollTop-feed.clientHeight<60
  const privateEntries=new Map(state.receipts?.map(entry=>[entry.n,entry]))
  feed.innerHTML=state.log.map(m=>{
    if(m.who)return `<p class="speech"><b>${esc(m.who)}</b>${esc(m.text)}</p>`
    const entry=privateEntries.get(m.n)
    return entry?button('receipt','<small>仅你可见</small>'+sourceText(entry)+' <b>'+cardName(entry.card)+'</b>',entry.n,'private-entry'):
      '<p>'+esc(m.text)+'</p>'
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
    const response=await fetch('./game',{method:'POST',headers:{'Content-Type':'application/json', Authorization:'Bearer '+seatToken},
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
      toast(result.error || '操作未完成')
      return false
    }
    if(result.left){reset();return true}
    if(result.token){
      seatToken=result.token
      storage.set(result.state.code,seatToken)
      history.replaceState(null,'','#'+result.state.code)
    }
    $('signal').textContent='已连接'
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
    if(!sync && op!=='chat' && $('modal').open) $('modal').close()
    return true
  }catch(err){
    if(!sync)toast('连接失败，请检查网络后重试')
    if(before){
      $('signal').textContent='重连中'
      $('signal').setAttribute('data-offline','')
    }
    console.error(err)
  }finally{
    if(sync)syncing=false
    else busy=false
  }
}
function enter(practice=false,format){
  const name=$('name').value.trim()||(practice?'旅人':'')
  const code=$('code').value.trim().toUpperCase()
  if(!name) return $('name').focus()
  if(!practice&&mode==='join'&&!/^[A-Z2-9]{8}$/.test(code))return toast('请输入 8 位房间码')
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
    const label=added.length===2?'医生与黄夫人':added.length?roles[added[0]].name:'经典六人组'
    const capacity=practice?'你 ＋ '+(info.order.length-1)+' 位电脑':rangeLabel(info,'–')+' 人'
    return button(practice?'tryFormat':'createFormat',
      '<span class="edition-cast">'+cast+'<small>'+capacity+'</small></span>'+
      '<b>'+esc(info.title)+'<i aria-hidden="true">→</i></b>'+
      '<span class="edition-info">'+esc(label)+' · '+countCards(info)+' 张</span>',id,'edition-pick')
  })
  modal('选择本局版本','<p class="edition-lead">'+(practice?'单人试局，电脑会补齐所有空位。':'点选版本创建房间，邀请好友一起登船。')+'</p>'+
    '<div class="editions">'+choices.join('')+'</div>'+
    '<p class="edition-note">开局随机分配角色，候船头像不影响抽取。</p>')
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
  const badge=c.value?c.value+'分':c.open?'已撑开':items[c.kind].power?'+'+items[c.kind].power:''
  return '<button class="item" data-do="'+where+'" data-val="'+c.id+'" aria-label="'+cardName(c)+'">'+
    (badge?'<i>'+badge+'</i>':'')+art(c)+'<strong>'+items[c.kind].name+'</strong></button>'
}
function badge(p){
  if(p.lost)return '离船'
  if(!alive(p))return '死亡'
  if(!awake(p))return '昏迷'
  if(p.need)return '渴 ×'+p.need
  if(state.over.includes(p.id))return '落水'
  if(state.fight?.attack.includes(p.id))return '进攻'
  if(state.fight?.defend.includes(p.id))return '防守'
  return ''
}
const names=ids=>ids.map(who).join('、')
function seat(p){
  const b=badge(p)
  const drink=p.drank?'<span class="wine-stamp" title="已饮酒，本轮战力 +3，额外口渴一次">酒</span>':''
  const extra=p.face.length||drink?'<span class="seen">'+drink+p.face.map(c=>'<span title="'+cardName(c)+'">'+art(c)+'</span>').join('')+'</span>':''
  const marks=(p.fought?'<i class="port" title="今天打过斗">斗</i>':'')+
    (p.rowed?'<i class="starboard" title="今天划过船">划</i>':'')
  const side=state.fight?.attack.includes(p.id)?' attacking':state.fight?.defend.includes(p.id)?' defending':''
  return button('player','<span class="portrait">'+face(p)+marks+'</span><b>'+role(p).short+'</b><span class="guest">'+(isMe(p)?'我':esc(p.name))+'</span>'+
    '<span class="hp">'+Math.max(0,role(p).size-p.wounds)+'/'+role(p).size+'</span>'+
    '<span class="meta">力 '+strength(p)+'　手 '+p.count+'</span>'+extra+
    (b?'<em>'+b+'</em>':'')+(isMe(p)?'<u>我</u>':''),p.id,
    'passenger'+side+(state.active===p.id?' active':'')+(!awake(p)?' faint':'')+(isMe(p)?' self':''))
}
function waterline(){
  const s=state
  return '<div class="summary"><strong>第 '+s.day+' 天</strong><span class="stage-name">'+phaseTitle[s.phase]+'</span>'+
    '<span class="decks">物资 '+s.remaining+'　航海 '+s.navLeft+'　候选 '+s.stack+'</span>'+
    '<div class="birds" aria-label="已见 '+s.birds+' 只海鸟">'+Array.from({length:4},(_,i)=>'<i class="'+(i<s.birds?'seenbird':'')+'">'+picture('gull')+'</i>').join('')+
    '<b>'+s.birds+' / 4</b></div></div>'
}
function team(){
  return '<div class="direction"><span>船头 · 补给</span><span>点角色查看物资和伤势</span><span>掌舵 · 船尾</span></div><div id="crew">'+state.players.filter(p=>!p.lost).map(seat).join('')+'</div>'
}
const shortList=k=>formatFor(state.format).order.every(key=>k.includes(key))?'全员':k.split('').filter(c=>state.players.some(p=>p.role===c&&!p.lost)).map(c=>roles[c].short).join('、')||'无人'
const overboard=n=>n.drinkers?'本轮饮酒者':shortList(n.over)
function route(n,i){
  const row=state.phase==='row'
  const on=!!(mask&(1<<i))
  const icon=n.bird?picture('gull'):picture('boat')
  const body='<b class="'+(n.bird<0?'bad':'')+'">'+icon+birdWord(n.bird)+'<i>'+navId(n)+'</i></b>'+
    '<span>落水　'+overboard(n)+'</span><span>口渴　'+shortList(n.thirst)+'</span>'+
    '<small>'+extraThirst(n)+'额外口渴</small>'+
    '<strong>'+(row?(on?'✓ 留给船尾':'放回堆底'):'选择此航向')+'</strong>'
  if(!row)return turnButton(legal('nav').find(m=>m.card===n.id),body,'route')
  return '<button type="button" class="route'+(on?' kept':'')+'" data-do="mask" data-val="'+i+'" aria-pressed="'+on+'">'+body+'</button>'
}
function steerLabel(){
  return '完成划船 · 留 '+state.options.filter((_,i)=>mask&(1<<i)).length+' 张'
}
function chooseRoute(card,i){
  mask^=1<<i
  const keep=!!(mask&(1<<i))
  card.classList.toggle('kept',keep)
  card.setAttribute('aria-pressed',String(keep))
  card.querySelector('strong').textContent=keep?'✓ 留给船尾':'放回堆底'
  const submit=document.querySelector('.ops .steer')
  submit.dataset.val=state.moves.findIndex(m=>m.op==='steer'&&m.mask===mask)
  submit.textContent=steerLabel()
  effects.pick(card,keep)
}
function navLine(n){
  if(!n)return ''
  const named=shortList(n.thirst)
  const thirst=[named!=='无人'&&named,n.row&&'划船者',n.fight&&'参战者'].filter(Boolean).join('、')||'无人'
  return '<p class="navline">航海 '+navId(n)+' · '+birdWord(n.bird)+'　落水 '+overboard(n)+'　口渴 '+thirst+'</p>'
}
const ask=()=>state.offer.card==='cannibal'?'使用人吃人':state.offer.card==='seat'?'换座':state.offer.card==='hidden'?'抢随机暗牌':'抢 '+(state.offer.label||'指定明牌')
function rowingHint(s,p){
  if(!alive(p))return '角色已死亡，不能再行动。'
  if(!awake(p))return '昏迷时不能划船。'
  if(p.rowed)return '今天已划船。航海牌有船桨时，多渴 1 次。'
  if(s.phase==='action'&&s.active===p.id&&!s.navLeft)return '航海牌堆已空。'
  if(s.phase==='supply')return '分完补给，轮到你行动时就能划船，无需船桨。'
  if(s.order.indexOf(p.id)<s.turn)return '今天的行动已结束，下次行动时可划船。'
  if(s.phase==='respond'||s.phase==='fight'||s.phase==='object'){
    if(s.offer.from===p.id)return '你已选择'+ask()+'，今天不能再划船。'
    return '等请求处理完，轮到你行动时可划船。'
  }
  return '等轮到你行动时可划船，无需船桨。'
}
function rowButton(){
  const count=Math.min(state.navLeft,2+mine().face.filter(c=>c.kind==='oars').length)
  return action('row',picture('oars')+'划船 · 看 '+count+' 张','gold row-action')
}
function phase(){
  const s=state,p=mine(),turn=s.active===s.self,actor=s.active?who(s.active):''
  const rest=s.players.filter(q=>awake(q)&&!s.done.includes(q.id))
  let title='',tip='',body='',ops=''
  switch(s.phase){
    case 'supply':
      title=turn?'选一张补给':'等待'+actor+'选择补给'
      tip=turn?'点牌查看效果，留下 1 张，其余传给下一个人。':'从船头往船尾依次选择。'+(formatFor(s.format).stock.wine?'分补给时仅能转交酒牌。':'分补给时不能交易。')
      if(turn)body='<div class="tray">'+s.pool.map(c=>card(c,'pool')).join('')+'</div>'
      break
    case 'action':
      title=turn?'轮到你行动':'轮到'+actor+'行动'
      tip=turn?(!can('row')?'航海牌堆已空，请选择其他行动。':s.hand.some(c=>c.kind==='oars')?'可直接划船。先亮出手里的船桨，每支多看 1 张。':'每天选一项行动。无需船桨就能划船，查看航海牌。'):
        awake(p)?'你可以点自己的物资亮牌或交给同伴。':'行动按今天开始时的座次进行。'
      if(turn)ops=rowButton()+button('swap','换座')+button('mug','抢劫','','quiet',!can('mug'))+
        button('special','特殊行动','','quiet',!can('special'))+action('pass','休息','quiet')
      break
    case 'row':case 'navigate':{
      const row=s.phase==='row'
      title=turn?(row?'划船 · 决定每张牌的去向':'选择今天的航向'):actor+(row?'正在划船':'正在掌舵')
      tip=turn?(row?'点牌留给船尾，再点取消。未选的牌放回堆底。':'先结算海鸟，再处理落水和口渴。'):'航海牌只有作决定的人能看见。'
      if(turn){
        if(s.options.length>2)tip+=' 共 '+s.options.length+' 张，可左右滑动。'
        if(s.options.length)body='<div class="routes" aria-label="航海牌">'+s.options.map(route).join('')+'</div>'
        if(row)ops=turnButton(legal('steer').find(m=>m.mask===mask),steerLabel(),'gold steer')
        else ops=action('compass','指南针 · 多看 1 张')+(!s.options.length?action('nav','直接翻牌','quiet'):'')
      }
      break
    }
    case 'respond':
      title=who(s.offer.from)+' 向 '+who(s.offer.to)+' 提出'+ask()
      tip=turn?'拒绝将引发打斗，平局时你获胜。':'等待'+actor+'回应'
      ops=action('accept','同意')+action('refuse','拒绝并打斗','quiet')
      break
    case 'object':{
      const user=who(s.offer.from)
      title=user+' 使用「人吃人」'
      body='<p class="navline">指定死者 · '+who(s.offer.to)+'</p>'
      tip='若无人反对，移除这名死者，每名存活者恢复 1 点体力。反对会引发打斗。'
      ops=action('oppose','反对并发起打斗','quiet')+action('done','不反对')
      break
    }
    case 'follow':{
      const wine=s.follow.kind==='wine'
      const drink=wine?'酒':'水'
      title=turn?'要跟着喝'+drink+'吗？':'等待黄夫人决定是否跟饮'
      tip=who(s.follow.from)+' 使用了'+(wine?'借酒壮胆':'淡水')+'。'+(turn?'你无需出牌。':'')
      body='<div class="shared-sip">'+newTile('gear',wine?4:5)+(wine?'本轮战力 +3，轮末口渴 +1':'解除自己 1 次口渴')+'</div>'
      ops=action('share','跟着喝'+drink)+action('decline','这次不喝','quiet')
      break
    }
    case 'fight':{
      const f=s.fight
      const contested=s.offer.card==='cannibal'
      title=contested?'阻止「人吃人」 · '+who(s.offer.to):ask()+' · 打斗'
      body='<div class="versus"><div>进攻 '+f.a+'<small>'+names(f.attack)+'</small></div><i>VS</i><div>防守 '+f.d+'<small>'+names(f.defend)+'</small></div></div>'
      tip=contested?'进攻方获胜可以阻止这次行动。平局防守方胜，照常移除死者并治疗。':'平局防守胜。可点手牌增加战力。有人加入或加力后需再次确认。'
      ops=action('attack',contested?'进攻 · 反对':'加入进攻','quiet')+action('defend',contested?'防守 · 支持':'加入防守','quiet')+action('boost','信号枪 +8','quiet')+action('done','确认结算')
      break
    }
    case 'over':
      title=names(s.over)+' 落水'
      tip=s.chum?'鲨鱼来袭！每位落水者额外受 '+s.chum+' 伤，救生圈只能免去普通落水伤害。':'可使用救生圈或鱼饵桶。落水会失去救生圈以外的明牌。'
      body=navLine(s.current)
      ops=(can('save')?button('save','使用救生圈'):'')+action('chum','使用鱼饵桶','quiet')+action('done','确认落水结算')
      break
    case 'thirst':
      title='口渴 · '+s.players.filter(q=>q.need).map(q=>role(q).short+' ×'+q.need).join('、')
      tip='每份淡水抵消一次口渴。结算时每缺一份水就受 1 伤。'
      body=navLine(s.current)
      ops=(can('water')?button('water','分配淡水','','gold'):'')+action('done',p.need?'确认承担剩余伤害':'确认结算','quiet')
      break
  }
  if(can('drink')){
    const wine=legal('drink').find(m=>p.face.some(c=>c.id===m.card))||legal('drink')[0]
    ops+=button('item',newTile('gear',4)+'喝酒 +3 · 口渴 +1',wine.card,'quiet drink-op')
  }
  if(!s.active&&rest.length)body+='<p class="waitingfor">待确认 · '+rest.map(q=>role(q).short).join('、')+'</p>'
  const hint=can('row')||(s.phase==='row'&&turn)||['follow','object'].includes(s.phase)?'':
    '<div class="row-status"><button disabled>'+picture('oars')+'划船</button><span>'+rowingHint(s,p)+'</span></div>'
  return '<section class="stage">'+vignette(s.phase)+'<h2>'+title+'</h2><p>'+tip+'</p>'+body+(ops?'<div class="ops">'+ops+'</div>':'')+hint+'</section>'
}
function hand(){
  const p=mine(),s=state
  return '<div class="handline"><strong>我的手牌 · '+p.count+'</strong>'+
    '<small>战力 '+strength(p)+(p.drank?'（含酒 +3）':'　生存 '+role(p).vp+' 分')+'</small>'+button('secret','我的爱恨','', 'quiet')+'</div>'+
    '<div id="hand" class="tray">'+(s.hand.map(c=>card(c)).join('')||'<small>暂无暗牌</small>')+
    (p.face.length?'<span class="face-label">明牌</span>'+p.face.map(c=>card(c)).join(''):'')+'</div>'
}
function results(){
  const s=state,top=s.results[0].total
  return '<section class="stage final">'+vignette('end')+'<div class="eyebrow">第 '+s.day+' 天　·　四只海鸟</div><h2>救生艇靠岸</h2><p>'+
    s.results.filter(x=>x.total===top).map(x=>esc(get(x.id).name)).join('、')+' 以 '+top+' 分获胜</p>'+
    '<div class="scores">'+s.results.map(x=>{
      const p=get(x.id)
      return '<div class="score">'+face(p)+'<div><b>'+esc(p.name)+' · '+role(p).name+(isMe(p)?'（我）':'')+'</b><small>生存 '+x.survival+'　财宝 '+x.loot+'　爱 '+roles[x.loved].short+' +'+x.love+'　恨 '+roles[x.hated].short+' +'+x.hate+'</small></div><strong>'+x.total+'</strong></div>'
    }).join('')+'</div>'+(host()?button('again','再来一局','','gold'):'等待房主重开')+'</section>'
}
function lobby(){
  const s=state,ready=s.players.every(p=>p.ready||p.id===s.host)
  const format=formatFor(s.format), max=format.order.length, min=format.min
  const label=s.format&&s.format!=='base'?esc(format.title):'LIFEBOAT'
  return '<section class="stage lobby"><div class="eyebrow">'+label+' · '+rangeLabel(format)+' 人</div><h2>等待同伴登船</h2><p>开局后随机分配角色、爱慕与憎恨对象。</p><div class="berths">'+
    s.players.map(p=>'<div>'+icon(p.avatar)+'<b>'+esc(p.name)+(isMe(p)?' · 我':'')+'</b><small>'+(p.bot?'电脑':!p.online?'已离线':p.id===s.host?'房主':p.ready?'已准备':'待准备')+'</small>'+
    (host()&&(p.bot||!p.online)?button(p.bot?'removeBot':'removeOffline','移除',p.id,'remove'):'')+'</div>').join('')+
    (s.players.length<max?button('copy','＋ 邀请好友','','empty'):'')+'</div><div class="ops">'+
    (host()?((s.players.length<max?button('addBot','＋ 添加电脑'):'')+button('start','开始游戏','','gold',s.players.length<min||!ready)):button('ready',mine().ready?'取消准备':'我准备好了','','gold'))+
    '</div><p>'+s.players.length+' / '+max+' 人登船　'+(s.players.length<min?'还需 '+(min-s.players.length)+' 人':!ready?'等待全员准备':'可以出发了')+'</p></section>'
}
function render(){
  const s=state
  $('home').hidden=true
  $('room').hidden=$('leave').hidden=false
  document.body.classList.add('playing')
  const disconnected=!get(s.host).online
  $('bar').innerHTML=button('copy','<b>'+s.code+'</b> <span>'+(s.started?'复制':'邀请')+'</span>','','quiet roomid')+
    (s.started?'<div class="identity">'+face(mine())+'<b>'+role(mine()).name+'</b></div>':'')+
    (disconnected?button('claim','接任'):host()&&s.started&&!s.results&&s.players.some(p=>!p.online&&!p.auto)?button('trust','托管'):'')+
    button('messages','日志','','quiet mobile'+(s.log.some(l=>l.n>lastEvent&&l.who&&l.who!==mine().name)&&lastEvent?' unread':''))
  const pos=$('hand')?.scrollLeft||0
  $('board').innerHTML=!s.started?lobby():waterline()+(s.results?results():team()+phase()+hand())+
    '<button class="recent" data-do="messages">'+esc(s.log.at(-1)?.text||'')+'　›</button>'
  if($('hand'))$('hand').scrollLeft=pos
  const strip=document.querySelector('.routes')
  if(routeScroll&&strip){
    strip.classList.add('resumed')
    strip.scrollLeft=routeScroll
  }
  renderFeed()
  receipts.update(s)
}
function targetTitle(p){
  const left=Math.max(0,role(p).size-p.wounds)
  if(!alive(p))return face(p)+'<div><b>'+role(p).name+'</b><small>已死亡 · '+p.count+' 张暗牌　'+p.face.length+' 张明牌</small></div>'
  return face(p)+'<div><b>'+role(p).name+(isMe(p)?' · 我':'')+'</b><small>体力 '+left+' / '+role(p).size+'　暗牌 '+p.count+'　战力 '+strength(p)+(p.need?'　口渴 '+p.need:'')+'</small></div>'
}
function targets(op,filter=()=>true){
  return legal(op).filter(filter).map(m=>pickMove(m,targetTitle(get(m.target)))).join('')
}
function player(p){
  const r=role(p),s=state
  const labels=[p.bot?'电脑':p.auto?'托管':p.online?'在线':'离线',p.lost?'已离船':alive(p)?awake(p)?'清醒':'昏迷':'死亡',
    p.rowed?'已划船':'',p.fought?'已打斗':'',p.drank?'已喝酒，战力 +3，口渴 +1':''].filter(Boolean).join(' · ')
  modal(r.name+' <small>'+r.en+'</small>',face(p)+'<p>'+esc(p.name)+'　'+labels+'</p><h3>体型 '+r.size+'　受伤 '+p.wounds+'　生存 '+r.vp+' 分</h3><p>'+r.skill+'</p>'+
    '<h3>暗牌 '+p.count+' 张　战力 '+strength(p)+'</h3>'+
    (p.face.length?'<div class="tray">'+p.face.map(c=>card(c,'public')).join('')+'</div>':'<p>没有亮出的物资</p>')+
    legal('swap').filter(m=>m.target===p.id).map(m=>turnButton(m,'向对方提出换座','primary')).join('')+
    (legal('mug').some(m=>m.target===p.id)?button('rob','向对方抢劫',p.id,'demo'):'')+
    (isMe(p)?button('secret','查看爱恨与航行情况','','primary'):''))
}
function secrets(){
  const s=state
  modal('我的爱恨','<p>只有你能看到。获救后公开所有人的爱恨。</p>'+
    [['love','爱慕','heart'],['hate','憎恨','hate']].map(([k,label,pic])=>{
      const t=s.players.find(q=>q.role===s[k])
      const self=isMe(t)
      const hint=k==='love'?'存活可得 '+role(t).vp+' 分':self?'除自己和爱慕对象外，死者按体型计分':'死亡可得 '+role(t).size+' 分'
      return '<div class="relation">'+face(t)+'<div><b>'+label+' · '+role(t).name+(self?'（自己）':'')+'</b><small>'+hint+'</small></div>'+picture(pic)+'</div>'
    }).join('')+
    '<h3>'+role(mine()).name+' · 体型 '+role(mine()).size+' · 生存 '+role(mine()).vp+' 分</h3><p>'+role(mine()).skill+'</p>'+
    '<h3>'+esc(formatFor(s.format).title)+' · 今天的行动顺序</h3><p>'+s.order.filter(id=>!get(id).lost).map(who).join(' → ')+'</p>'+
    '<p>物资剩余 '+s.remaining+'　已弃 '+s.discarded+'　航海剩余 '+s.navLeft+'　候选 '+s.stack+'</p>'+
    (s.previous?'<h3>上次航海</h3>'+navLine(s.previous):''))
}
function inspect(c,origin){
  if(!c)return
  const spec=formatFor(state.format).stock[c.kind]||items[c.kind]
  const sel=op=>legal(op).filter(m=>m.card===c.id)
  const has=op=>sel(op).length>0
  let ops=''
  if(origin==='history')ops='<p class="foot">这张牌已不在你手中。</p>'
  else if(origin==='pool')ops=turnButton(sel('supply')[0],'留下这张补给','primary')
  else if(origin==='item'||myCard(c.id)){
    const specialLabel=has('discardKit')?'治疗并保留医疗箱':c.kind==='cannibal'?'指定死者 · 消耗行动':'使用 · 消耗行动'
    if(c.kind==='wine'&&mine().drank)ops+='<p class="foot">这轮已饮酒，不能再喝。</p>'
    if(c.kind==='cannibal'&&!has('special'))ops+='<p class="foot">轮到你行动且船上有死者时才能使用。</p>'
    for(const [op,label] of [['special',specialLabel],['discardKit','治疗后弃掉医疗箱'],['drink',has('show')?'亮牌并喝酒 · 战力 +3':'喝酒 · 战力 +3'],['water','分配淡水'],['save','抛出救生圈'],['protect','给昏迷者戴上救生圈'],['chum','使用鱼饵桶'],['boost','打斗战力 +8'],['compass','增加航向'],['show',c.kind==='wine'?'只亮牌，暂时不喝':'亮为明牌'],['give','交给同伴']]){
      if(!has(op))continue
      ops+=sel(op)[0].target?button('target',label,op+'-'+c.id,'primary'):turnButton(sel(op)[0],label,'primary')
    }
    if(c.kind==='oars'&&!has('show')&&can('row'))ops+=rowButton()
    if(!ops)ops='<p class="foot">当前阶段没有适用的操作。</p>'
  }
  modal(cardName(c),'<div class="bigart">'+art(c)+'</div><p>'+spec.info+'</p>'+ops)
  if(origin==='item'||origin==='history')receipts.viewed(c.id)
}
function rob(id){
  const p=get(id)
  modal('抢劫 · '+who(id),'<p>选择要抢的一张牌。'+(mine().role==='K'?'抢随机暗牌不能被拒绝。':'对方可拒绝并发起打斗。')+'</p>'+
    legal('mug').filter(m=>m.target===id).map(m=>{
      const c=p.face.find(c=>c.id===m.card)
      return pickMove(m,c?art(c)+cardName(c):'随机一张暗牌 · 共 '+p.count+' 张')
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
  effects.gesture(op)
  switch(op){
    case 'icon':currentIcon=Number(val);return home(mode)
    case 'create':case 'join':return home(op)
    case 'practice':return enter(true)
    case 'tryFormat':case 'createFormat':return enter(op==='tryFormat',val)
    case 'help':return modal('怒海求生 · 游戏规则',!s&&formats.both?
      '<p>以下为双扩展规则。开局时可选基础版、单个扩展或双扩展。</p>'+guide('both'):guide(s?.format))
    case 'close':return $('modal').close()
    case 'exit':return modal('确认离桌？','<p>'+(s.started&&!s.results?'离桌后本局将由电脑接手。暂时离开可直接关闭网页，保留链接即可重连。':'离桌后将释放你的座位。')+'</p>'+button('leave','确认离桌','','primary'))
    case 'messages':
      $('side').classList.add('open')
      document.querySelector('[data-do="messages"]').classList.remove('unread')
      $('log').scrollTop=$('log').scrollHeight
      return
    case 'back':return $('side').classList.remove('open')
    case 'copy':
      try{await navigator.clipboard.writeText(location.href);toast(s.started?'已复制本局链接，原座位可重连':'已复制邀请链接')}
      catch{modal('邀请同伴','<p>将链接发给朋友</p><input readonly id="link">');$('link').value=location.href;$('link').select()}
      return
    case 'trust':return modal('离线托管','<p>离线满 30 秒可由电脑暂时操作，重连后本人接手。</p>'+s.players.filter(p=>!p.online&&!p.auto).map(p=>button('auto',targetTitle(p),p.id,'pick')).join(''))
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
    case 'swap':return modal('选择换座对象','<p>今天的行动顺序不变。掌舵人按交换后的座位确定。</p>'+targets(op))
    case 'mug':return modal('选择抢劫对象',s.players.filter(p=>legal(op).some(m=>m.target===p.id)).map(p=>button('rob',targetTitle(p),p.id,'pick')).join(''))
    case 'rob':return rob(val)
    case 'special':return modal('特殊行动',[...new Set(legal(op).map(m=>m.card))].map(id=>button('item',art(myCard(id))+cardName(myCard(id)),id,'pick')).join(''))
    case 'water':case 'save':{
      const first=legal(op)[0].card
      return modal(op==='water'?'给谁一份淡水？':'把救生圈给谁？',targets(op,m=>m.card===first))
    }
    case 'target':{
      const [key,id]=val.split('-')
      const card=myCard(id)
      const title=card.kind==='cannibal'?'选择要移除的死者':key==='discardKit'?'治疗后弃掉医疗箱':key==='special'&&card.kind==='medical'&&mine().role==='D'?'治疗并保留医疗箱':'选择对象 · '+cardName(card)
      return modal(title,targets(key,m=>m.card===id))
    }
    default:return act(op)
  }
})
if(Object.keys(formats).length>1){
  const available=Object.values(formats)
  const min=Math.min(...available.map(f=>f.min)), max=Math.max(...available.map(f=>f.order.length))
  document.querySelector('.headline .eyebrow').innerHTML='LIFEBOAT <i>✦</i> '+min+' — '+max+' 人'
  document.querySelector('#entry .demo').textContent='单人试局 · 选择版本与电脑同船　↗'
  document.querySelector('#entry .fine').textContent=min+'–'+max+' 人 · 基础版、食人族、借酒壮胆可选'
}
$('name').value=storage.get('name')
const code=location.hash.slice(1).toUpperCase()
if(/^[A-Z2-9]{8}$/.test(code)){
  $('code').value=code
  if(storage.get(code))resume(code)
  else home('join')
}else home('create')
const refresh=()=>{if(seatToken&&!document.hidden)act('sync',{code:state?.code||$('code').value})}
setInterval(refresh,1350)
document.addEventListener('visibilitychange',refresh)
window.addEventListener('hashchange',()=>location.reload())
