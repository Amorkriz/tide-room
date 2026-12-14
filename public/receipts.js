import {cardName,roles} from './data.js'

export function sourceText({from,method}) {
  const name=roles[from].name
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
    if(current||!pending.length||document.hidden||dialog.open)return
    current=pending.shift()
    const {card,n}=current
    const label=cardName(card)
    box.innerHTML=`<button class="loot-card" data-do="receipt" data-val="${n}">
      <span class="loot-art">${art(card)}</span>
      <span><small>${sourceText(current)} · 仅你可见</small>
      <strong>${label}</strong></span></button>
      <button data-do="dismissLoot" aria-label="关闭得牌提示">×</button>`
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
  return {update,reset,viewed,advance}
}
