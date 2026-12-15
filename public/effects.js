import { t,roles,loggedRole,loggedItem } from './data.js'
import { publicEvent,logText } from './receipts.js'
import { vignette } from './voyage.js'
import { createSound } from './sound.js'

// Compare only information already sent to this seat. A single reply can
// contain several turns. This summary handles the final scene, independently
// of the ordered playback of public actions below.
export function changes(prev, next, request, move) {
  if (!next.started) return
  const initial = !prev?.started
  if (!prev && request !== 'create') return
  if (prev && (prev.code !== next.code || prev.self !== next.self ||
      next.rev <= prev.rev || next.step === prev.step)) return
  if (next.results) return prev?.results ? undefined : { arrive: true, cue: 'rescue' }
  const arrive = initial || prev.day !== next.day || prev.phase !== next.phase || prev.active !== next.active
  const last = id => prev?.players.find(q => q.id === id)
  const own = next.active === next.self
  const bird = initial ? 0 : next.birds - prev.birds
  const HP = [], drink = [], wine = [], cards = [], swaps = []
  const wet = arrive && next.phase === 'over' ? next.over : []
  for (const p of next.players) {
    const old = last(p.id)
    if (!old?.role || p.lost) continue
    const health = old.wounds - p.wounds
    if (health) HP.push([p.id,health])
    if ((prev.phase === 'thirst' || prev.follow?.kind === 'water') && prev.day === next.day && old.need > p.need) drink.push(p.id)
    if (p.drank && (!old.drank || prev.day !== next.day)) wine.push(p.id)
    if (prev.players.indexOf(old) !== next.players.indexOf(p)) swaps.push(p.id)
  }
  if (move?.op === 'water' && !drink.includes(move.target)) drink.push(move.target)
  const had = new Set(prev?.hand?.map(c => c.id))
  for (const c of next.hand) if (!had.has(c.id)) cards.push(c.id)
  const routes = next.options.length - (arrive ? 0 : prev.options.length)
  const pool = arrive && own && next.phase === 'supply'
  let cue
  if (wine.length) cue = 'wine'
  else if (arrive && next.phase === 'row' && prev?.phase !== 'follow') cue = 'row'
  else if (arrive && next.phase === 'fight' && prev?.phase !== 'follow') cue = 'fight'
  else if (wet.length) cue = 'splash'
  else if (bird > 0) cue = 'gull'
  else if (HP.some(([,n]) => n < 0)) cue = 'hit'
  else if (drink.length || HP.length || move?.op === 'save') cue = 'water'
  else if (pool || initial) cue = 'deal'
  else if (arrive && ((own && ['action','respond','navigate','follow'].includes(next.phase)) || next.phase==='object')) cue = 'turn'
  else if (swaps.length || cards.length || routes > 0 || ['show','give','steer'].includes(move?.op)) cue = 'flip'
  else if (move) cue = 'tap'
  if (!cue && !arrive && !HP.length && !bird) return
  return { arrive, cue, pool, cards, swaps, HP, drink, wine, wet, bird, routes }
}

const ease = 'cubic-bezier(.2,.74,.25,1)'
function animate(node, frames, duration, delay = 0) {
  if (!node?.animate) return
  return node.animate(frames,{duration,delay,easing:ease,fill:'backwards'})
}

function fleck(portrait, className, label, frames, duration) {
  const el = document.createElement('span')
  el.className = className
  el.ariaHidden = 'true'
  el.textContent = label
  portrait.append(el)
  const anim = animate(el, frames, duration)
  if (anim) anim.onfinish = anim.oncancel = () => el.remove()
  else el.remove()
}

function splash(portrait) {
  for (let i = 0; i < 8; i++) {
    const x = (i - 3.5) * 7
    const h = 20 + (i * 13 % 24)
    // Constant horizontal speed and a parabolic arc.
    const arc = Array.from({length:9}, (_,k) => {
      const t = k / 8
      return {transform:`translate(${x*t}px,${4*h*t*(t-1)}px) rotate(${x*2}deg) scale(${1-t*.6})`,
        opacity:Math.min(1, 3*(1-t))}
    })
    fleck(portrait,'fx-drop','',arc,550 + h*4)
  }
}

function flourish(plan, oldSeats) {
  const one = selector => document.querySelector(selector)
  const all = selector => [...document.querySelectorAll(selector)]
  const seat = id => one(`.passenger[data-val="${id}"]`)
  if (plan.arrive) one('.stage')?.classList.add('arrive')
  if (plan.cue === 'rescue') {
    all('.score').forEach((el,i) => animate(el, [
      {opacity:0,transform:'translateY(12px)'}, {opacity:1,transform:'none'}
    ],380,100+i*75))
    animate(one('.birds i:nth-child(4)'),[{transform:'scale(.3)'},{transform:'scale(1.6)'},{transform:'none'}],600)
    return
  }
  if (plan.pool) all('.stage .item').forEach((el,i) => animate(el,[
    {opacity:.05,transform:'translate(-12px, 10px) rotate(-6deg) scale(.88)'},
    {opacity:1,transform:'none'}
  ],265,i*46))
  if (plan.routes > 0) all('.route').slice(-plan.routes).forEach((el,i) => animate(el,[
    {opacity:.1,transform:'perspective(550px) rotateY(-72deg) scale(.94)'},
    {opacity:1,transform:'perspective(550px) rotateY(0) scale(1)'}
  ],375,Math.min(i,4)*60))
  for (const id of plan.cards) animate(one(`#hand [data-val="${id}"]`),[
    {opacity:.1,transform:'translateY(-18px) rotate(6deg) scale(.86)'},
    {opacity:1,transform:'none'}
  ],330)
  for (const id of plan.swaps) {
    const el = seat(id), x = oldSeats.get(id)
    if (el && x != null) {
      const offset = x - el.getBoundingClientRect().left
      animate(el,[
        {transform:`translateX(${offset}px)`},
        {transform:`translate(${offset*.45}px,${Math.sign(offset)*10}px) scale(.94)`},
        {transform:'none'}
      ],400)
    }
  }
  for (const id of plan.wine) {
    const portrait = seat(id)?.querySelector('.portrait')
    if (portrait) fleck(portrait,'delta heal',t('酒 +3','Wine +3'),[
      {opacity:0,transform:'translateY(8px) scale(.75)'},{opacity:1,offset:.18},
      {opacity:1,offset:.7},{opacity:0,transform:'translateY(-14px)'}
    ],1050)
  }
  for (const id of plan.wet) {
    const portrait = seat(id)?.querySelector('.portrait')
    if (portrait) splash(portrait)
  }
  for (const [id,n] of [...plan.HP, ...plan.drink.map(id=>[id,0])]) {
    const portrait = seat(id)?.querySelector('.portrait')
    if (!portrait) continue
    if (n<0) animate(portrait.querySelector('.cast'),[
      {transform:'none'},{transform:'translateX(-3px)'},{transform:'translateX(3px)'},{transform:'none'}
    ],280)
    fleck(portrait,'delta '+(n>0?'heal':n<0?'':'drink'),n>0?'+'+n:n<0?'−'+(-n):t('水','Water'),[
      {opacity:0,transform:'translateY(10px) scale(.75)'},{opacity:1,offset:.18},
      {opacity:1,offset:.72},{opacity:0,transform:'translateY(-14px)'}
    ],920)
  }
  if (plan.bird) {
    const birds = all('.birds i')
    const count = all('.birds .seenbird').length
    if (plan.bird > 0) birds.slice(count-plan.bird,count).forEach((el,i) => {
      const from = one('.stage').getBoundingClientRect(), to = el.getBoundingClientRect()
      const dx = from.left + from.width * .55 - to.left, dy = from.top - to.top
      animate(el, [
        {opacity:0,transform:`translate(${dx}px,${dy}px) rotate(-12deg) scale(.65)`},
        {opacity:1,transform:`translate(${dx*.53}px,${dy*.22}px) scale(1.55)`},
        {opacity:1,transform:'none'}
      ],700,i*95)
    })
    else animate(birds[count],[{opacity:1,transform:'scale(1.3)'},{opacity:.26,transform:'none'}],500)
  }
}

// Turn the server's chronological public events into actions. Roles are stable
// across seat swaps. Never infer an unknown card from a hand or a private receipt.
const props={
  boost:'flare',compass:'compass',wine:'wine',water:'water',share:'water',
  keep:'medical',heal:'medical',save:'ring',chum:'chum',object:'cannibal',
  remove:'cannibal',blocked:'cannibal',damage:'heart',over:'overboard',
  thirst:'thirst',lost:'overboard',rest:'boat',attack:'fight',defend:'fight',
  fight:'fight',refuse:'fight',oppose:'fight',day:'boat'
}
const paired=new Set(['give','take','askCard','askSwap','swap','water','save','object'])
const listRoles=text=>(text||'').split('、').map(token=>loggedRole(token.split(' ×')[0])).filter(Boolean)
export function playbackFrames(prev,next,request){
  if(!next.started||!next.log?.length||(!prev&&request!=='create'))return []
  if(prev&&(prev.code!==next.code||prev.self!==next.self||prev.rev>=next.rev))return []
  const last=prev?.log?.at(-1)?.n??0
  const byId=id=>next.players.find(p=>p.id===id)?.role
  const self=byId(next.self)
  const frames=[]
  const sides={attack:prev?.fight?.attack.map(byId)||[],defend:prev?.fight?.defend.map(byId)||[]}
  let pilot=prev?.phase==='navigate'?byId(prev.active):undefined
  let claimant=byId(prev?.offer?.from), victim=byId(prev?.offer?.to)
  let drinker=byId(prev?.follow?.from), medic, flare
  let wet=(prev?.over||[]).map(byId)
  for(const message of next.log){
    if(message.n<=last)continue
    const event=publicEvent(message)
    if(!event||event.kind==='lobby'||event.kind==='setup')continue
    const {kind,fields:[a,b,c]}=event
    const frame={kind,n:message.n,text:message.text,actor:loggedRole(a),item:props[kind],affected:[]}
    if(paired.has(kind))frame.target=loggedRole(b)
    switch(kind){
      case 'day': pilot=undefined;break
      case 'give':case 'take':case 'askCard':
        frame.item=loggedItem(c)||'hidden'
        if(kind!=='askCard')break
        // A demand establishes the two sides if the recipient refuses.
      case 'askSwap':case 'object':
        claimant=frame.actor;victim=frame.target
        break
      case 'refuse':case 'oppose':
        frame.target=claimant
        sides.attack=[kind==='refuse'?claimant:frame.actor].filter(Boolean)
        sides.defend=[kind==='refuse'?victim:claimant].filter(Boolean)
        break
      case 'attack':case 'defend':
        frame.target=sides[kind][0]
        sides[kind].push(frame.actor)
        break
      case 'fight':
        frame.attack=[...sides.attack];frame.defend=[...sides.defend]
        frame.affected=[...frame.attack,...frame.defend]
        frame.score=[Number(a),Number(b)]
        break
      case 'show':case 'use':
        frame.item=loggedItem(b)
        if(kind==='use'&&frame.item==='medical')medic=frame.actor
        if(kind==='use'&&frame.item==='flare')flare=frame.actor
        break
      case 'drop':frame.item=loggedItem(b.split('、')[0]);break
      case 'keep':frame.actor='D';break
      case 'heal':frame.target=frame.actor;frame.actor=medic;frame.delta=1;break
      case 'damage':frame.delta=-Number(b);break
      case 'helm':pilot=frame.actor;break
      case 'route':case 'signal':
        frame.actor=kind==='route'?pilot:flare
        frame.item=(b||a).includes('未见')?'boat':'gull'
        frame.bird=(b||a).includes('+1')?1:(b||a).includes('−1')?-1:0
        break
      case 'over':case 'thirst':
        frame.actor=undefined
        frame.affected=listRoles(a)
        if(kind==='over')wet=frame.affected
        break
      case 'chum':frame.affected=wet;break
      case 'remove':case 'blocked':
        frame.target=frame.actor;frame.actor=claimant;frame.affected=listRoles(b)
        break
      case 'water':case 'wine':drinker=frame.actor;break
      case 'share':case 'decline':frame.actor='W';frame.target=drinker;break
      case 'supply':frame.item='hidden';break
    }
    frames.push(frame)
  }
  // Direct, isolated actions already have immediate feedback. Preserve all
  // public results of a batch, including human responses to a bot.
  if(!frames.some(f=>f.kind!=='day'&&(f.actor!==self||f.target&&f.target!==self)))return []
  if(!prev?.started&&frames[0]?.kind==='day')frames.shift()
  return frames
}

const actionCues={
  row:'row',supply:'deal',give:'flip',take:'flip',swap:'flip',show:'flip',use:'flip',
  over:'splash',lost:'splash',wine:'wine',water:'water',share:'water',save:'water',
  damage:'hit',heal:'water',fight:'fight',refuse:'fight',oppose:'fight',day:'bell'
}
const durationFor=f=>f.kind==='supply'?950:f.kind==='rest'?1050:
  f.text.length>24||f.kind==='fight'?2250:f.target||f.affected.length?1750:1350

// One detachable stage survives polling, chat repaints and language switches.
// A newly arrived batch appends to the tail without restarting the current beat.
function installPlayback({face,art,settled},sound,reduced){
  const stage=document.createElement('section')
  stage.id='playback'
  stage.className='stage'
  stage.innerHTML='<div class="reel-head"><b></b><span></span></div>'+
    '<div class="reel-scene" aria-hidden="true"></div>'+
    '<p role="status" aria-live="polite" aria-atomic="true"></p>'+
    '<div class="reel-controls"><button type="button" class="quiet"></button>'+
    '<button type="button" class="quiet"></button><button type="button" class="gold"></button></div>'
  const [pause,next,skip]=stage.querySelectorAll('button')
  const scene=stage.querySelector('.reel-scene')
  const legend=stage.querySelector('.reel-head b')
  const count=stage.querySelector('.reel-head span')
  const caption=stage.querySelector('p')
  let frames=[],index=0,timer,paused=false,current,finish,view
  const active=()=>frames.length>0
  function clearHighlights(){
    for(const el of document.querySelectorAll('#crew [data-spot],#log [data-spot]'))el.removeAttribute('data-spot')
  }
  function finishBatch(cancel=false){
    if(!active())return
    clearTimeout(timer)
    frames=[];index=0;paused=false;current=null
    stage.remove()
    clearHighlights()
    const board=document.getElementById('board')
    board.classList.remove('watching')
    for(const el of board.children)el.inert=false
    const done=finish
    view=finish=null
    if(!cancel){
      settled?.()
      done?.()
    }
  }
  const cancel=()=>finishBatch(true)
  function advance(){
    if(!active())return
    clearTimeout(timer)
    if(++index===frames.length)return finishBatch()
    mount()
  }
  function arm(){
    clearTimeout(timer)
    if(!paused)timer=setTimeout(advance,durationFor(current))
  }
  pause.onclick=()=>{paused=!paused;mount();arm()}
  next.onclick=advance
  skip.onclick=()=>finishBatch()

  const passenger=code=>view.players.find(p=>p.role===code)
  function portrait(code){
    const p=passenger(code)
    return p?'<span class="reel-person">'+face(p)+'</span>':''
  }
  function tile(f){
    if(f.kind==='row'||f.kind==='helm')return vignette(f.kind==='row'?'row':'navigate')
    if(f.kind==='swap'||f.kind==='askSwap')return '<b class="reel-swap">⇄</b>'
    if(!f.item)return ''
    const hidden=f.item==='hidden'
    return '<span class="reel-token'+(hidden?' covered':'')+'">'+(hidden?'':art({kind:f.item}))+'</span>'
  }
  function draw(f){
    const both=f.target&&f.target!==f.actor
    const group=codes=>'<span class="reel-group">'+codes.map(portrait).join('')+'</span>'
    scene.className='reel-scene'
    scene.dataset.action=f.kind
    if(f.kind==='fight'){
      scene.innerHTML=group(f.attack)+'<strong>'+f.score.join(' : ')+'</strong>'+group(f.defend)
    }else if(f.kind==='over'||f.kind==='thirst'){
      scene.innerHTML=tile(f)+group(f.affected)
    }else{
      scene.innerHTML=portrait(f.actor)+tile(f)+(both?portrait(f.target):'')
      if(f.delta||f.bird){
        const change=f.delta||f.bird
        const number=document.createElement('b')
        number.className='reel-change '+(change<0?'loss':'')
        number.textContent=(change>0?'+':'')+change
        scene.append(number)
      }
    }
    const moving=!reduced.matches
    if(moving){
      const [from,to]=scene.querySelectorAll('.reel-person')
      const object=scene.querySelector('.reel-token')
      const mid=el=>{const r=el.getBoundingClientRect();return r.left+r.width/2}
      if(f.kind==='swap'&&from&&to){
        const dx=mid(to)-mid(from)
        for(const [person,d] of [[from,dx],[to,-dx]])animate(person,[
          {transform:'none'},{transform:`translate(${d/2}px,${Math.sign(d)*21}px) scale(.9)`},
          {transform:`translateX(${d}px)`,offset:.68},{transform:`translateX(${d}px)`}
        ],durationFor(f))
      }else if(object&&from&&both&&to&&['give','take','save','water','share','heal'].includes(f.kind)){
        const [source,target]=['take','share'].includes(f.kind)?[to,from]:[from,to]
        const center=mid(object)
        animate(object,[
          {transform:`translateX(${mid(source)-center}px) rotate(-10deg) scale(.5)`,opacity:0},
          {transform:'translateY(-12px) rotate(4deg)',opacity:1,offset:.35},
          {transform:'translateY(-12px)',offset:.56},
          {transform:`translateX(${mid(target)-center}px) scale(.45)`,opacity:0}
        ],1150)
        animate(target,[{transform:'none'},{transform:'scale(1.17)'},{transform:'none'}],350,970)
      }else if(f.kind==='supply'&&object&&from){
        animate(object,[{transform:'translateY(-18px) rotate(9deg)',opacity:.2},{transform:'none',offset:.42},
          {transform:`translateX(${mid(from)-mid(object)}px) scale(.38)`,opacity:0}],880)
      }else if(object)animate(object,[{opacity:0,transform:'translateY(12px) scale(.6) rotate(-9deg)'},{opacity:1,transform:'none'}],360)
      if(f.kind==='over')for(const el of scene.querySelectorAll('.reel-person'))splash(el)
      if(f.kind==='damage')animate(from,[{transform:'none'},{transform:'translateX(-5px)'},{transform:'translateX(5px)'},{transform:'none'}],310)
    }
  }
  function mount(){
    if(!active())return
    const board=document.getElementById('board')
    const f=frames[index]
    if(stage.parentElement!==board){
      board.classList.add('watching')
      for(const el of board.children)el.inert=true
      const live=board.querySelector('.stage')
      if(!live)return cancel()
      live.before(stage)
    }
    const mine=view.active===view.self||view.moves?.some(m=>m.op==='done')
    const actor=passenger(f.actor)
    legend.textContent=actor?t(actor.bot?'电脑行动':'船上行动',actor.bot?'Bot action':'On board')+' · '+roles[f.actor].name:t('航行动态','At sea')
    count.textContent=(index+1)+' / '+frames.length
    pause.textContent=paused?t('继续','Resume'):t('暂停','Pause')
    next.textContent=t('下一步','Next')
    next.hidden=index+1===frames.length
    skip.textContent=view.results?t('查看结算','Scores'):mine?t('进入回合','Play now'):t('跳过','Skip')
    caption.textContent=logText(f,view.players)
    clearHighlights()
    for(const code of [...f.affected,f.target,f.actor]){
      if(!code)continue
      const el=document.querySelector('#crew [data-val="'+passenger(code)?.id+'"]')
      if(el)el.dataset.spot=code===f.actor?'actor':'target'
    }
    const row=document.querySelector('#log [data-event="'+f.n+'"]')
    if(row)row.dataset.spot='event'
    if(current===f)return
    current=f
    // The latest server state is already on the board. A missing animation
    // capability must never prevent the next real decision.
    try { draw(f) } catch { scene.replaceChildren() }
    const cue=f.bird>0?'gull':actionCues[f.kind]
    if(cue)sound.play(cue)
    arm()
  }
  function append(batch,state,onFinish){
    frames.push(...batch)
    view=state
    if(onFinish)finish=onFinish
  }
  return {active,append,mount,cancel}
}

export function installEffects(storage, notify, assets) {
  const sound = createSound()
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const playback=installPlayback(assets,sound,reduced)
  const toggle = document.getElementById('sound')
  let enabled = storage.get('sound') !== 'off'
  let quietSync = false, interacted = false, birdTimer
  function updateToggle() {
    toggle.setAttribute('aria-pressed',String(enabled))
    toggle.title = enabled ? t('关闭音效','Mute sound') : t('开启音效','Enable sound')
    sound.setEnabled(enabled)
  }
  updateToggle()
  toggle.addEventListener('click', () => {
    enabled = !enabled
    interacted = true
    storage.set('sound',enabled?'on':'off')
    updateToggle()
    clearTimeout(birdTimer)
    if (enabled) { sound.unlock(); sound.play('bell') }
    notify(enabled?t('音效已开启','Sound on'):t('音效已关闭','Sound off'))
  })
  function pause() {
    playback.cancel()
    clearTimeout(birdTimer)
    quietSync = true
    sound.suspend()
  }
  window.addEventListener('pagehide',pause)
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) pause()
    else if (interacted) sound.unlock()
  })
  function gesture(op) {
    interacted = true
    sound.unlock()
    if (op === 'move' || op === 'mask') return
    sound.play(['secret','pool','public','item'].includes(op) ? 'flip' : 'tap')
  }
  function pick(card,keep) {
    sound.play(keep?'pick':'tap')
    if (!reduced.matches) animate(card,[
      {transform:'none'},{transform:keep?'translateY(-4px) scale(1.02)':'scale(.96)'},{transform:'none'}
    ],245)
  }
  // A return-to-tab sync may only report online seats. That still completes
  // the quiet refresh. Play the next live action normally.
  function synced(){if(!document.hidden)quietSync=false}
  function renderChange(prev, next, request, move, render) {
    const skip = document.hidden || (quietSync && request === 'sync')
    synced()
    const plan = !skip && changes(prev,next,request,move)
    const motion = plan && !reduced.matches && typeof Element.prototype.animate === 'function'
    if(skip||!next.started||prev&&(prev.code!==next.code||prev.self!==next.self))playback.cancel()
    const batch=skip?[]:playbackFrames(prev,next,request)
    if(batch.length||playback.active()){
      clearTimeout(birdTimer)
      const ending=next.results?'rescue':next.active===next.self||next.moves?.some(m=>m.op==='done')?'turn':null
      playback.append(batch,next,()=>{
        if(ending)sound.play(ending)
        if(!reduced.matches){
          if(ending==='rescue')flourish({arrive:true,cue:'rescue'})
          else document.querySelector('#board .stage')?.classList.add('arrive')
        }
      })
      render()
      return
    }
    const positions = new Map()
    if (motion && plan.swaps?.length) {
      for (const el of document.querySelectorAll('.passenger')) positions.set(el.dataset.val, el.getBoundingClientRect().left)
    }
    render()
    if (plan?.cue) {
      clearTimeout(birdTimer)
      sound.play(plan.cue)
      // Let the splash settle before the bird reaches the counter.
      if (plan.cue === 'splash' && plan.bird > 0) birdTimer = setTimeout(() => sound.play('gull'), 440)
    }
    if (motion) flourish(plan, positions)
  }
  return { gesture, pick, renderChange, updateToggle, playback, synced }
}
