import {installLanguage, t} from './data.js'

(() => {
  const print = document.querySelector('#print')
  const thumbnails = [...document.querySelectorAll('nav button')]
  const caption = document.querySelector('#label')
  const number = document.querySelector('#position')
  const total = thumbnails.length
  const pad = n => String(n).padStart(2,'0')
  let index = 0, transition

  function show(next) {
    index = (next + total) % total
    thumbnails.forEach((button,i) => button.setAttribute('aria-pressed',String(index === i)))
    const selected = thumbnails[index]
    print.className = selected.firstElementChild.className
    const label = selected.getAttribute('aria-label')
    print.setAttribute('aria-label',label)
    caption.textContent = label
    number.textContent = pad(index + 1) + ' / ' + pad(total)
    transition?.cancel()
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches && print.animate) {
      transition = print.animate([{opacity:.78,transform:'translateY(3px)'},{opacity:1,transform:'none'}], {duration:160,easing:'ease-out'})
    }
  }

  installLanguage(() => {
    show(index)
    for(const link of document.querySelectorAll('a')) link.href = './?lang='+t('zh','en')+location.hash
  })
  thumbnails.forEach((button,i) => button.onclick = () => show(i))
  document.querySelector('#prev').onclick = () => show(index - 1)
  document.querySelector('#next').onclick = () => show(index + 1)
  document.addEventListener('keydown', e => {
    if (e.altKey || e.metaKey || e.ctrlKey || e.shiftKey) return
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
    e.preventDefault()
    show(index + (e.key === 'ArrowLeft' ? -1 : 1))
    if (thumbnails.includes(document.activeElement)) thumbnails[index].focus()
  })

  let start
  print.onpointerdown = e => {
    if (!e.isPrimary || e.button !== 0) { start = null; return }
    print.setPointerCapture(e.pointerId)
    start = e
  }
  print.onpointercancel = () => { start = null }
  print.onpointerup = e => {
    if (start?.pointerId !== e.pointerId) return
    const dx = e.clientX - start.clientX, dy = e.clientY - start.clientY
    start = null
    if (Math.abs(dx) > Math.max(35,Math.abs(dy)*1.4)) show(index + (dx < 0 ? 1 : -1))
  }
})()
