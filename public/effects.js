import { t } from './data.js'
import { createSound } from './sound.js'

// Compare only information already sent to this seat. A single reply can
// contain a player's move and several computer turns. Never parse chat/logs.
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

export function installEffects(storage, notify) {
  const sound = createSound()
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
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
  function renderChange(prev, next, request, move, render) {
    const skip = document.hidden || (quietSync && request === 'sync')
    if (!document.hidden) quietSync = false
    const plan = !skip && changes(prev,next,request,move)
    const motion = plan && !reduced.matches && typeof Element.prototype.animate === 'function'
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
  return { gesture, pick, renderChange, updateToggle }
}
