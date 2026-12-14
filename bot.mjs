import { roles, items, awake, alive, strength } from './public/data.js'

// Evaluate only the acting seat's view. Return an existing legal move, never
// manufacture targets, inspect other hands, or keep state between decisions.
function best(moves, value) {
  let pick, score = -Infinity
  for (const m of moves) {
    const v = value(m)
    if (v > score) { score = v; pick = m }
  }
  return pick
}

function remaining(p) { return roles[p.role].size - p.wounds }
const power = c => items[c?.kind]?.power || 0

export function choose(s) {
  if (!s?.moves?.length) return
  const seat = id => s.players.find(p => p.id === id)
  const me = seat(s.self)
  if (!me?.role) return
  const moves = s.moves.filter(m => m.op !== 'give')
  if (!moves.length) return
  const all = op => moves.filter(m => m.op === op)
  const first = op => moves.find(m => m.op === op)
  const done = first('done')
  const own = [...s.hand, ...me.face]
  const mine = m => own.find(c => c.id === m.card)
  const count = kind => own.filter(c => c.kind === kind).length
  const loves = p => p && p.role === s.love
  const hates = p => p && p !== me && (s.hate === me.role ? !loves(p) : p.role === s.hate)
  const friend = p => p === me || loves(p)
  const danger = remaining(me) <= 1
  const wine = !me.drank && first('drink')
  const covered = count('water') || me.face.some(c => c.kind === 'parasol' && c.open)
  const reserve = s.hand.reduce((n, c) => n + power(c), 0)
  const potential = strength(me) + reserve + (wine && (!danger || covered) ? 3 : 0)

  // The whole boat is healed. Helping an injured rival can outweigh a
  // small gain, while waking a loved one is worth risking an objection.
  function recovery() {
    return s.players.reduce((value, p) => {
      if (!alive(p) || !p.wounds) return value
      if (friend(p)) return value + (!awake(p) ? 22 : remaining(p) <= 1 ? 19 : p === me ? 13 : 10)
      if (hates(p)) return value - (awake(p) ? 3 : 7)
      return value
    }, 0)
  }

  function deficit() {
    const {attack, defend, a, d} = s.fight
    if (attack.includes(me.id)) return d + 1 - a
    if (defend.includes(me.id)) return a - d
    return 0
  }

  function worth(c) {
    switch (c?.kind) {
      case 'water': return count('water') ? 6 - count('water') : danger ? 13 : 9
      case 'parasol': return !count('parasol') && s.birds < 3 ? 11 : 2
      case 'medical':
        if (me.role === 'D' && !count('medical')) return 14
        return me.wounds || s.players.some(p => loves(p) && alive(p) && !awake(p)) ? 10 : 6
      case 'wine': return count('wine') ? 1 : covered ? 9 : danger ? 3 : 7
      case 'cannibal':
        return s.players.some(p => !p.lost && !alive(p)) && recovery() > 0 ? 12 : 2
      case 'ring': return me.role === 'F' || count('ring') ? 3 : danger ? 12 : 8
      case 'flare': return s.birds >= 2 ? 12 : 8
      case 'jewels': return (me.role === 'L' ? 8 : 4) + 2 * count('jewels')
      case 'painting': return 2 + (c.value || 1) * (me.role === 'S' ? 3 : 1.5)
      case 'cash': return me.role === 'C' ? 7 : 3
      case 'chum': return s.hate === me.role ? 4 : 1
      case 'compass': return s.players.filter(awake).at(-1) === me ? 8 : 3
      case 'oars': return 6
      default: return 4 + power(c)
    }
  }

  // The fourth bird ends play before thirst and overboard are resolved.
  function route(n) {
    if (!n) return 0
    if (n.bird > 0 && s.birds >= 3) return 100
    let value = 11 * n.bird - 1
    const falls = p => n.drinkers ? p.drank : n.over.includes(p.role)
    const chum = s.players.filter(p => !p.lost && falls(p))
      .reduce((total, p) => total + p.face.filter(c => c.kind === 'chum').length, 0)
    for (const p of s.players) {
      if (!alive(p)) continue
      const owned = p === me ? own : p.face
      const wet = falls(p)
      const ring = owned.some(c => c.kind === 'ring')
      const shade = owned.some(c => c.kind === 'parasol' && c.open)
      const need = Number(n.thirst.includes(p.role)) + Number(!!p.drank) +
        Number(!!p.rowed && n.row) + Number(!!p.fought && n.fight)
      const water = owned.filter(c => c.kind === 'water' && (!wet || !p.face.includes(c))).length
      const harm = Math.max(0, need - water - Number(shade && !wet)) +
        Number(wet && !ring && (p.role !== 'F' || !awake(p))) +
        (wet ? chum : 0)
      const risk = harm + (harm && harm >= remaining(p) ? 4 : 0) +
        (wet && p.face.some(c => c.kind !== 'ring') ? 0.7 : 0)
      value += risk * (p === me ? -2.4 : loves(p) ? -1.7 : hates(p) ? 0.8 : 0)
    }
    return value
  }

  switch (s.phase) {
    case 'supply':
      return best(all('supply'), m => worth(s.pool.find(c => c.id === m.card)))
    case 'action': {
      // Other seats can display or trade cards out of turn. Remain quiet
      // until this seat actually has a turn.
      if (!first('pass') && !first('row')) return
      const active = s.players.filter(awake)
      const low = !covered
      const routes = Math.min(2, s.stack || 0)
      // Vary willingness to take a risk without changing a decision when the
      // same public snapshot is retried.
      const bold = ((s.day || 1) + 2 * s.players.indexOf(me) + s.birds) % 3 === 0
      return best(moves, m => {
        const c = mine(m), p = seat(m.target)
        switch (m.op) {
          case 'protect': return loves(p) && !danger ? 17 : -1
          case 'pass': return danger && low && routes ? 6 : 0
          case 'row': return 7 + count('oars') + (s.birds >= 3 ? 4 : 0) - 2 * routes - (danger && low ? 4 : 0)
          case 'show':
            if (c?.kind === 'oars' || (c?.kind === 'ring' && me.role !== 'F')) return 16
            return -1
          case 'special':
            if (c?.kind === 'cannibal') return recovery() - (loves(p) ? 5 : 0)
            if (c?.kind === 'medical' && p && friend(p) && p.wounds) {
              if (!awake(p)) return 21
              return remaining(p) <= 1 ? 19 : p === me ? 12 : 9
            }
            if (c?.kind === 'flare') return s.birds >= 3 ? 20 : 13
            if (c?.kind === 'parasol') return s.birds < 3 ? 15 : 6
            return -1
          case 'swap':
            if (!p || !bold || danger || (awake(p) && strength(p) >= potential)) return -1
            if (p === active.at(-1) && count('compass')) return 9
            return p === active[0] && low && (s.remaining ?? 1) > 0 ? 8 : -1
          case 'mug': {
            if (!p || loves(p)) return -1
            const free = !awake(p) || (me.role === 'K' && m.card === 'hidden')
            if (!free && (potential <= strength(p) || danger)) return -1
            const loot = p.face.find(card => card.id === m.card)
            const reward = loot ? worth(loot) : low ? 6 : 4
            return reward - 2 + (free ? 2 : 0) + (bold ? 3 : 0) + (hates(p) ? 2 : 0)
          }
          default: return -Infinity
        }
      })
    }
    case 'row': {
      // Keep promising candidates; rejecting both still lets the navigator
      // draw from the main deck when no other rower has found a good route.
      const scores = s.options.map(route)
      return best(all('steer'), m => scores.reduce((v, n, i) => v + ((m.mask & (1 << i)) ? n : 0), 0))
    }
    case 'navigate': {
      const score = m => route(s.options.find(n => n.id === m.card))
      const nav = best(all('nav'), score)
      if (first('compass') && (!nav || score(nav) < 1)) return first('compass')
      return nav
    }
    case 'respond': {
      const from = seat(s.offer?.from)
      if (!first('accept') && !first('refuse')) return
      if (from && !loves(from) && first('refuse')) {
        const contested = own.find(c => c.id === s.offer.card)
        const stakes = hates(from) || (contested && worth(contested) >= 8)
        const help = stakes && !danger && s.players.filter(awake).length > 2 ? 3 : 0
        if (potential + help >= strength(from)) return first('refuse')
      }
      return first('accept') || first('refuse')
    }
    case 'follow': {
      // Wong can decline a drink to avoid paying for an unused fight bonus.
      // Resolve the interrupt before doing anything in the suspended phase.
      const share = first('share'), decline = first('decline')
      if (!share || !decline) return share || decline
      if (s.follow.kind === 'water') return me.need ? share : decline
      if (me.drank || !s.fight) return decline
      const need = deficit()
      return need > 0 && need <= reserve + 3 ? share : decline
    }
    case 'object': {
      const actor = seat(s.offer.from)
      const oppose = first('oppose')
      const healing = recovery()
      if (!oppose || danger || loves(actor) || healing > 0) return done
      const atStake = loves(seat(s.offer.to)) || hates(actor) || healing < 0
      return atStake && potential > strength(actor) ? oppose : done
    }
    case 'fight': {
      const { attack, defend, a, d } = s.fight
      const attacking = attack.includes(me.id), defending = defend.includes(me.id)
      if (!attacking && !defending) {
        if (danger) return done
        const side = ids => ids.reduce((v, id) => v + (loves(seat(id)) ? 3 : hates(seat(id)) ? -1 : 0), 0)
        const healing = s.offer?.card === 'cannibal' ? Math.sign(recovery()) : 0
        const bias = side(attack) - side(defend) - 2 * healing
        if (bias > 0 && a + potential > d) return first('attack') || done
        if (bias < 0 && d + potential >= a) return first('defend') || done
        return done
      }
      const need = deficit()
      if (need <= 0) return done
      const tools = all('show').filter(m => mine(m)?.kind !== 'flare' && power(mine(m)))
      const boost = first('boost')
      const total = tools.reduce((n, m) => n + power(mine(m)), 0)
      if (total < need) {
        if (wine && total + 3 >= need && (covered || !boost)) return wine
        if (boost && total + 8 + (wine ? 3 : 0) >= need) return boost
        return done
      }
      return best(tools, m => power(mine(m))) || done
    }
    case 'over': {
      const save = best(all('save'), m => {
        const p = seat(m.target)
        if (!p || !friend(p) || !alive(p) || p.role === 'F' && awake(p)) return -Infinity
        // Hold on to a ring in use. Otherwise two swimmers who love each
        // other could keep throwing it back and forth, resetting confirmations.
        if (s.over.includes(me.id) && me.role !== 'F' && me.face.some(c => c.id === m.card)) return -Infinity
        if (p.face.some(c => c.kind === 'ring')) return -Infinity
        return p === me ? 2 : 1
      })
      if (save) return save
      const wet = s.players.filter(p => s.over.includes(p.id) && alive(p))
      if (first('chum') && wet.some(hates) && !wet.some(friend)) return first('chum')
      return done
    }
    case 'thirst':
      return best(all('water'), m => {
        const p = seat(m.target)
        if (!p || !friend(p) || !alive(p) || !p.need) return -Infinity
        return p === me ? 2 : 1
      }) || done
    default: return done
  }
}
