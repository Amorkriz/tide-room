import { illustration, skiff } from './art.js'
const $ = id => document.getElementById(id)
const esc = value => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c])
const icons = [
  ['帆船','M12 3v12M10 5 4 15h6M15 8l5 7h-5M2 18h20l-3 3H6Z'],
  ['日出','M2 16h20M6 16a6 6 0 0 1 12 0M12 3v3M4 6l2 2M20 6l-2 2M6 20h12'],
  ['鲸鱼','M3 13c3-5 9-5 13 0 2 1 4-2 4-2v4a7 6 0 0 1-7 5C5 20 3 17 3 13ZM8 13v.5M12 6Q12 2 9 3M12 6Q13 3 15 4M20 11l-2-3M20 11l2-3'],
  ['船锚','M15 5a3 3 0 1 1-6 0 3 3 0 1 1 6 0ZM12 8v13M7 11h10M3 14q1 7 9 7t9-7M3 14l3 2M21 14l-3 2'],
  ['海星','M12 2l3 7 7 1-5 5 1 7-6-4-6 4 1-7-5-5 7-1Z'],
  ['海浪','M2 15c3 0 4-11 12-11 4 0 6 3 6 6-5-4-10 4-3 5h5M2 19q3 3 7 0 3 3 7 0 3 3 6 0']
]
const icon = i => `<span class="avatar av${i}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${icons[i][1]}"/></svg></span>`
const button = (op, label, value='', cls='quiet', off=false) =>
  `<button type="button" class="${cls}" data-do="${op}" data-val="${value}" ${off?'disabled':''}>${label}</button>`
const storage = {
  set(k,v) { try {localStorage.setItem('tide:'+k,v)} catch {} },
  get(k) { try {return localStorage.getItem('tide:'+k)||''} catch {return ''} }
}
let state, seatToken='', selected, mode, busy=false, syncing=false
let currentIcon = Number(storage.get('icon')) || 0
let lastEvent=0, timeout, prevHand, prevBoard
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
  $('pane').innerHTML=`<h2>${title}</h2>${html}`
  $('modal').showModal()
}
function home(tab){
  mode=tab
  $('codebox').hidden=mode!=='join'
  $('code').required=mode==='join'
  $('submit').innerHTML=(mode==='join'?'加入房间':'创建房间')+' <span>→</span>'
  document.querySelectorAll('.tabs button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.do===tab))
  $('avatars').innerHTML=icons.map(([name],i)=>`<button type="button" data-do="icon" data-val="${i}" aria-label="${name}" aria-pressed="${currentIcon===i}">${icon(i)}</button>`).join('')
}
function reset(){
  if(state) storage.set(state.code,'')
  seatToken=''
  state=null
  selected=null
  lastEvent=0
  prevHand=prevBoard=null
  $('signal').textContent=''
  $('modal').close()
  $('side').classList.remove('open')
  $('room').hidden=$('leave').hidden=true
  $('home').hidden=false
  document.body.classList.remove('playing')
  history.replaceState(null,'',location.pathname)
  home('create')
}
function card(c, onTable=false){
  const face = (state.preview? illustration(c.label):'') + '<small>'+esc(c.label)+'</small>'
  return `<button class="card ${!onTable&&c.id===selected?'picked':''}" data-do="${onTable?'detail':'select'}" data-val="${c.id}" aria-label="${esc(c.label)}" aria-pressed="${!onTable&&c.id===selected}">${face}${onTable?`<u>${esc(c.by)}</u>`:''}</button>`
}
const mine=()=>state.players.find(p=>p.id===state.self)
const amHost=()=>state.host===state.self
function renderSeats(){
  const s=state
  const host=s.players.find(p=>p.id===s.host)
  $('hosttools').innerHTML=amHost()?(s.started?button('deal','重置预览'): '') : (host.online?'':button('claim','接任房主'))
  $('seats').innerHTML=s.players.map(p=>button('player',`${icon(p.avatar)}<span class="bio"><strong>${esc(p.name)}${p.id===s.self?' · 我':''}</strong><small>${!p.online?'离线':s.started?`${p.count} 张 · ${p.points} 分`:p.id===s.host?'房主':p.ready?'已准备':'待准备'}</small></span>`,p.id,'seat '+(p.id===s.active?'active':'')+(!p.online?' offline':''))).join('') +
    (s.players.length<8?button('copy','＋ 邀请','','seat add'):'')
}
function renderBoard(){
  const s=state
  const hash=JSON.stringify([s.started,s.table,s.remaining,s.discarded,s.host,s.players.length])
  if(hash===prevBoard)return
  prevBoard=hash
  const cards=s.table.map(c=>card(c,true)).join('')
  $('felt').innerHTML=s.started?`<div class="pile">
    <button class="back" data-do="draw" aria-label="从牌堆摸牌" ${s.remaining?'':'disabled'}>✦</button><span>余 ${s.remaining} 张</span>
    ${button('recycle',`弃 ${s.discarded} 张`,'','recycle',!s.discarded||!amHost())}</div>
    <div class="commons">
    <div class="row"><span>${s.preview?"物资样张":"公共区"} · ${s.table.length}</span>${button('sweep','清桌','','quiet',!s.table.length)}</div>
    <div id="community" class="rail">${cards||`<div class="placeholder"><div>${skiff}亮出的牌会放在这里</div></div>`}</div></div>`:
    `<div class="waiting"><div class="eyebrow">${s.players.length} / 8　已登船</div>${skiff}<h2>等待同伴登船</h2><p>${amHost()?'分享链接，邀请同伴一起预览。':'准备好后，等待房主开始预览。'}</p>${button('copy','复制邀请链接','','gold')}</div>`
  if($('community')) $('community').scrollLeft=$('community').scrollWidth
}
function renderHand(){
  const s=state
  if(!s.hand.find(c=>c.id===selected))selected=null
  const hash=JSON.stringify([s.started,s.hand,selected])
  $('score').innerHTML=s.started?`<div>我的手牌 <small>${s.hand.length} 张</small></div><div class="step">${button('minus','−')}<span>${mine().points} 分</span>${button('plus','＋')}</div>`:''
  if(prevHand!==hash){
    const x=$('hand').scrollLeft
    const atEnd=x+$('hand').clientWidth>=$('hand').scrollWidth-8
    $('hand').innerHTML=s.hand.map(c=>card(c)).join('') || `<p>${s.started?'手上还没牌，点「摸牌」拿一张':'手牌只对你自己可见'}</p>`
    $('hand').scrollLeft=atEnd?$('hand').scrollWidth:x
    prevHand=hash
  }
  $('actions').innerHTML=s.started?(selected?
    button('unselect','取消')+button('hide','暗弃')+button('transfer','私递','','quiet',s.players.length<2)+button('play','出牌','','gold'):
    button('pass','下一位','','quiet',s.players.length<2)+button('draw','摸牌 ＋','','gold',!s.remaining)):
    (amHost()?button('deal','进入联机预览','','gold'):button('ready',mine().ready?'取消准备':'我准备好了','','gold'))
}
function render(){
  $('home').hidden=true
  $('room').hidden=$('leave').hidden=false
  document.body.classList.add('playing')
  $('roomcode').textContent=state.code
  renderSeats()
  renderBoard()
  renderHand()
  const feed=$('log')
  const end=feed.scrollHeight-feed.scrollTop-feed.clientHeight<60
  feed.innerHTML=state.log.map(m=>m.who?`<p class="speech"><b>${esc(m.who)}</b>${esc(m.text)}</p>`:`<p>${esc(m.text)}</p>`).join('')
  if(end)feed.scrollTop=feed.scrollHeight
  const chats=state.log.filter(m=>m.n>lastEvent && m.who && m.who!==mine().name)
  if(!lastEvent)$('messages').classList.remove('unread')
  if(lastEvent && !$('side').classList.contains('open') && chats.length) $('messages').classList.add('unread')
  lastEvent=state.log.at(-1)?.n||0
}
async function act(op, extra={}){
  const sync=op==='sync'
  if(sync && (syncing || !seatToken) || !sync && busy)return
  if(sync)syncing=true
  else busy=true
  const before=seatToken
  try{
    const response=await fetch('./api',{method:'POST',headers:{'Content-Type':'application/json', Authorization:'Bearer '+seatToken},
      body:JSON.stringify({op,code:state?.code,rev:state?.rev,...extra}),signal:AbortSignal.timeout(9500)})
    const result=await response.json()
    if(before!==seatToken)return
    if(!response.ok){
      if([401,404].includes(response.status)&&before)reset()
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
    if(result.state && (!state || state.rev<=result.state.rev)){
      state=result.state
      render()
    }else if(result.online && state && state.players.some(p=>p.online!==result.online.includes(p.id))){
      state.players.forEach(p=>p.online=result.online.includes(p.id))
      renderSeats()
    }
    if(!sync && op!=='chat') $('modal').close()
    return true
  }catch(err){
    if(!sync)toast('连接失败，请检查网络后重试')
    if(before)$('signal').textContent='重连中'
    console.error(err)
  }finally{
    if(sync)syncing=false
    else busy=false
  }
}
function enter(practice=false){
  const name=$('name').value.trim()||(practice?'旅人':'')
  const code=$('code').value.trim().toUpperCase()
  if(!name) return $('name').focus()
  if(!practice&&mode==='join'&&!/^[A-Z2-9]{8}$/.test(code))return toast('请输入 8 位房间码')
  storage.set('name',name)
  storage.set('icon',currentIcon)
  if(mode==='join'&&!practice&&storage.get(code))return resume(code)
  act(practice?'create':mode,{practice,code,name,avatar:currentIcon})
}
function resume(code){
  seatToken=storage.get(code)
  $('code').value=code
  home('join')
  act('sync',{code})
}
$('entry').onsubmit=e=>{e.preventDefault();enter()}
$('chat').onsubmit=async e=>{
  e.preventDefault()
  const text=$('message').value.trim()
  if(text && await act('chat',{text})) {
    $('message').value=''
    $('log').scrollTop=$('log').scrollHeight
  }
}
function guide(){
  modal('操作指南',`<p>这是海难求生主题的联机界面预览。样张只展示插画和交互，不包含角色技能、自动结算或胜负判定。</p>
    <h3>01　邀请入座</h3><p>创建房间后，点房间码复制链接给朋友。请只分享给同桌玩家。手机上点「消息」打开聊天。</p>
    <h3>02　手动发牌</h3><p>房主可展示海上物资插画，或每行输入一张自备文字卡。重新发牌会清空牌面、分数和手牌。中途加入可自行摸牌。</p>
    <h3>03　选牌操作</h3><p>左右滑动浏览手牌，点选后可以公开出牌、私递给指定玩家或暗弃。点桌面明牌可拿回手中。清桌会把明牌移入弃牌堆，房主可点弃牌数洗回。</p>
    <h3>04　计分与续桌</h3><p>点 ± 调自己的分数。点头像移动行动标记，标记只作提示。刷新页面保留座位。离桌会弃掉手牌。房间 6 小时无操作或服务重启后清除。</p>`)
}
function setup(){
  modal(state.started?'重置预览':'联机预览',`<form id="dealform">
    <p>${state.started?'重新发牌会清空本桌的手牌、明牌与分数。':'当前 '+state.players.length+' 人在座，所有人会同时收到牌。'}</p>
    <label>预览内容<select id="deck"><option value="standard">海上物资 · 插画样张</option><option value="text">自备文字卡</option></select></label>
    <label hidden id="custombox">每行一张，最多 240 张<textarea id="custom" rows="4" placeholder="每行输入牌名，可重复"></textarea></label>
    <label>每人张数<input id="count" type="number" min="0" max="15" required value="5"></label>
    <button class="primary">${state.started?'确认重发':'开始预览'}</button></form>`)
  $('deck').onchange=()=>{ $('custombox').hidden=$('deck').value!=='text'; $('custom').required=!$('custombox').hidden }
  $('dealform').onsubmit=e=>{
    e.preventDefault()
    act('deal',{count:Number($('count').value),custom:$('custombox').hidden?'':$('custom').value})
  }
}
document.addEventListener('click',async e=>{
  const b=e.target.closest('[data-do]')
  if(!b)return
  const {do:op,val}=b.dataset
  const s=state
  switch(op){
    case 'icon':currentIcon=Number(val);return home(mode)
    case 'create':case 'join':return home(op)
    case 'practice':return enter(true)
    case 'close':return $('modal').close()
    case 'help':return guide()
    case 'messages':
      $('side').classList.add('open')
      $('messages').classList.remove('unread')
      $('log').scrollTop=$('log').scrollHeight
      return
    case 'back':return $('side').classList.remove('open')
    case 'exit':return modal('确认离桌？',`<p>离桌后当前手牌会被暗弃。只想暂离可以直接关闭页面。</p>${button('leave','确认离桌','','primary')}`)
    case 'copy':
      try{await navigator.clipboard.writeText(location.href);toast('邀请链接已复制')}
      catch{modal('邀请好友',`<p>复制下面的链接发给朋友</p><input id="link" readonly>`);$('link').value=location.href;$('link').select()}
      return
    case 'deal':return setup()
    case 'select':case 'unselect':
      selected=(op==='unselect'||val===selected)?null:val
      renderHand()
      return
    case 'player':{
      const p=s.players.find(p=>p.id===val)
      if(p)modal(esc(p.name),`<p>${p.id===s.host?'房主':'玩家'} · ${p.online?'在线':'暂离'} · ${p.count} 张手牌 · ${p.points} 分</p>`+
        (s.started?button('mark','移交行动标记',p.id,'primary'):'')+
        (amHost()&&p.id!==s.self?button('delegate','转让房主',p.id,'demo'):''))
      return
    }
    case 'mark':case 'delegate':return act(op,{target:val})
    case 'transfer':
      return modal('私递给谁？','<p>只有收到牌的玩家能看到牌面。</p>'+s.players.filter(p=>p.id!==s.self).map(p=>button('give',icon(p.avatar)+esc(p.name),p.id,'recipient')).join(''))
    case 'pass':return act('mark',{target:s.players[(s.players.findIndex(p=>p.id===s.active)+1)%s.players.length].id})
    case 'detail':{
      const c=s.table.find(c=>c.id===val)
      if(c)modal(esc(c.label),`<p>${esc(c.by)} 打出的明牌</p>`+button('pick','收入我的手牌',val,'primary'))
      return
    }
    case 'pick':return act(op,{card:val})
    case 'plus':case 'minus':return act('score',{delta:op==='plus'?1:-1})
    case 'hide':case 'play':case 'give':return act(op,{card:selected,target:val})
    case 'sweep':case 'recycle':
      return modal(op==='sweep'?'将全部明牌移入弃牌堆？':'将弃牌洗回牌堆？',button('confirm','确认',op,'primary'))
    case 'confirm':return act(val)
    default:return act(op)
  }
})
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
