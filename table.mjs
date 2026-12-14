import { randomBytes, randomInt } from 'node:crypto'

export const rooms = new Map()
export const TTL = 6 * 60 * 60 * 1000
const randomKey = n => randomBytes(n).toString('hex')
function ensure(ok, message = '这个操作现在不可用', status = 400) {
  if (!ok) throw Object.assign(new Error(message), { status })
}
function clean(s, limit) {
  ensure(typeof s === 'string')
  const t = s.replace(/[\p{Cc}\p{Cf}]/gu, '').trim()
  ensure(t.length && Array.from(t).length <= limit, '请输入 1 到 ' + limit + ' 个字符')
  return t
}
function shuffle(array) {
  for (let i = array.length - 1; i > 0; i--) {
    const j = randomInt(i + 1)
    ;[array[i], array[j]] = [array[j], array[i]]
  }
  return array
}
function deck(custom) {
  let labels = []
  if (custom) {
    ensure(typeof custom === 'string')
    labels = custom.split(/\r?\n/).filter(x => x.trim()).map(s => clean(s, 32))
    ensure(labels.length > 0 && labels.length <= 240, '自定义牌组需要 1 到 240 张牌')
  } else {
    // Artwork preview only. No game deck, card attributes or automatic rules.
    const samples = ['罗盘', '水壶', '救生圈', '海图', '风灯', '望远镜']
    labels = Array.from({length: 8}, () => shuffle([...samples])).flat()
  }
  const cards = labels.map(label => ({ label, id: randomKey(6) }))
  return custom ? shuffle(cards) : cards
}
function announce(r, text, who) {
  r.log.push({ n: ++r.seq, text, who })
  if (r.log.length > 80) r.log.shift()
}
function touch(r) {
  r.rev++
  r.changed = Date.now()
}
function newRoom() {
  ensure(rooms.size < 120, '房间已满，请稍后再试')
  let code
  do {
    code = Array.from({ length: 8 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[randomInt(32)]).join('')
  } while (rooms.has(code))
  return { code, rev: 0, players: [], log: [], seq: 0, started: false, pile: [], table: [], discard: [] }
}
function seat(r, b) {
  ensure(r.players.length < 8, '这桌已经坐满了')
  const name = clean(b.name, 10)
  ensure(!r.players.some(p => p.name === name), '昵称已被使用，请换一个')
  ensure(Number.isInteger(b.avatar) && b.avatar >= 0 && b.avatar < 6)
  const p = {
    name, avatar: b.avatar, id: randomKey(6), token: randomKey(24), hand: [],
    points: 0, ready: false, seen: Date.now()
  }
  if (!r.players.length) r.host = p.id
  r.players.push(p)
  announce(r, name + ' 入座')
  touch(r)
  return p
}
function remove(r, p) {
  r.discard.push(...p.hand)
  const i = r.players.indexOf(p)
  r.players.splice(i, 1)
  if (r.host === p.id) r.host = r.players.find(x => Date.now() - x.seen < 15000)?.id ?? r.players[0]?.id
  if (r.active === p.id) r.active = (r.players[i] || r.players[0])?.id
  if (!r.players.length) rooms.delete(r.code)
  announce(r, p.name + ' 已离桌')
}
// Build a new public view. Neither the draw pile nor opponents' private cards are serialized.
function view(r, me) {
  return {
    code: r.code, rev: r.rev, host: r.host, self: me.id, started: r.started, preview: r.preview, active: r.active,
    hand: me.hand.map(c => ({ ...c })), table: r.table.map(c => ({ ...c })),
    remaining: r.pile.length, discarded: r.discard.length, log: r.log.slice(),
    players: r.players.map(p => ({
      name: p.name, id: p.id, avatar: p.avatar, points: p.points, ready: p.ready,
      count: p.hand.length, online: Date.now() - p.seen < 15000
    }))
  }
}
function deal(r, b) {
  const pile = deck(b.custom)
  const count = b.count
  ensure(Number.isInteger(count) && count >= 0 && count <= 15, '每人可以发 0 到 15 张')
  ensure(pile.length >= r.players.length * count, '牌不够，请减少每人张数或补充牌组')
  r.preview = !b.custom
  r.pile = pile
  r.table = []
  r.discard = []
  r.started = true
  r.active = r.host
  for (const p of r.players) {
    p.hand = pile.splice(0, count)
    if (r.preview) shuffle(p.hand)
    p.points = 0
    p.ready = false
  }
  announce(r, r.preview ? '插画预览 · 仅供试用交互，无自动规则' : '已分发房主自备的文字卡')
}
function take(cards, id) {
  const i = cards.findIndex(c => c.id === id)
  ensure(i >= 0, '牌已移走，请重新选择', 409)
  return cards.splice(i, 1)[0]
}
function perform(r, p, b) {
  const host = r.host === p.id
  const target = r.players.find(x => x.id === b.target)
  const say = s => announce(r, p.name + ' ' + s)
  switch (b.op) {
    case 'leave': return remove(r, p)
    case 'chat': return announce(r, clean(b.text, 180), p.name)
    case 'ready':
      ensure(!r.started)
      p.ready = !p.ready
      return
    case 'claim': {
      const owner = r.players.find(x => x.id === r.host)
      ensure(Date.now() - owner.seen > 30000, '房主暂未离线满 30 秒')
      r.host = p.id
      return say('接任房主')
    }
    case 'delegate':
      ensure(host && target && target !== p)
      r.host = target.id
      return say('将房主交给了 ' + target.name)
    case 'deal':
      ensure(host, '只有房主可以发牌', 403)
      return deal(r, b)
  }
  ensure(r.started, '请先发牌')
  switch (b.op) {
    case 'draw':
      ensure(r.pile.length, '牌堆已经空了')
      p.hand.push(r.pile.pop())
      return say('摸了一张牌')
    case 'play': {
      const card = take(p.hand, b.card)
      r.table.push({ ...card, by: p.name })
      return say('打出了 ' + card.label)
    }
    case 'hide':
      r.discard.push(take(p.hand, b.card))
      return say('暗弃一张牌')
    case 'give':
      ensure(target && target !== p, '请选择另一位玩家')
      target.hand.push(take(p.hand, b.card))
      return say('私下递给 ' + target.name + ' 一张牌')
    case 'pick': {
      const { label } = take(r.table, b.card)
      p.hand.push({ label, id: randomKey(6) })
      return say('收回了明牌 ' + label)
    }
    case 'sweep':
      ensure(r.table.length)
      r.discard.push(...r.table.splice(0).map(({label, id}) => ({label, id})))
      return say('清理了桌面')
    case 'recycle':
      ensure(host && r.discard.length)
      r.pile = shuffle([...r.pile,...r.discard].map(({label}) => ({label, id: randomKey(6)})))
      r.discard = []
      return say('将弃牌洗回牌堆')
    case 'mark':
      ensure(target)
      r.active = target.id
      return say('将行动标记移给 ' + target.name)
    case 'score':
      ensure(b.delta === 1 || b.delta === -1)
      ensure(Math.abs(p.points + b.delta) <= 999)
      p.points += b.delta
      return say('将自己的分数改为 ' + p.points)
    default: ensure(false)
  }
}

export function request(b, token) {
  ensure(b && typeof b === 'object')
  if (b.op === 'create') {
    const r = newRoom()
    const p = seat(r, b)
    if (b.practice) deal(r, { count: 5 })
    rooms.set(r.code, r)
    return { state: view(r, p), token: p.token }
  }
  const r = rooms.get(b.code)
  ensure(r, '牌桌不存在或已过期', 404)
  if (b.op === 'join') {
    const p = seat(r, b)
    return { state: view(r, p), token: p.token }
  }
  const p = r.players.find(x => x.token === token)
  ensure(p, '座位已失效，请重新入座', 401)
  p.seen = Date.now()
  if (b.op === 'sync') {
    if (b.rev === r.rev) return { online: r.players.filter(x => Date.now() - x.seen < 15000).map(x=>x.id) }
  } else {
    perform(r, p, b)
    touch(r)
  }
  return b.op === 'leave' ? { left: true } : { state: view(r, p) }
}
