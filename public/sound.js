// Short, original mono cues. Synthesize each one on first use and cache its
// buffer. Nothing is fetched from the network or played in a loop.
const rate = 24000
const lengths = {
  tap: .08, deal: .32, flip: .21, pick: .18, turn: .63, row: .78,
  fight: .54, hit: .26, splash: .86, water: .49, gull: .74, rescue: 2.05, bell: .82, wine: .53
}
const tau = Math.PI * 2

function synthesize(cue, samples) {
  // Mix with a short attack and a smooth tail on every layer, including noise.
  function layer(at, length, level, attack, decay, wave) {
    const start = Math.round(at * rate)
    const size = Math.min(Math.round(length * rate), samples.length - start)
    for (let i = 0; i < size; i++) {
      const t = i / rate
      const env = t < attack ? t / attack : Math.exp(-(t - attack) * decay)
      const fade = Math.min(1, (size - i - 1) / (rate * .012))
      samples[start + i] += level * env * fade * wave(t, i / size)
    }
  }

  function tone(at, length, start, end, level, attack = .003, decay = 5 / length) {
    let phase = 0
    layer(at, length, level, attack, decay, (_, u) => {
      phase += tau / rate * (end + (start - end) * (1 - u) ** 3)
      return Math.sin(phase)
    })
  }

  // Difference of two low-pass filters. Lower the band for water and wood,
  // raise it for the fine texture of paper sliding across the table.
  let seed = 173
  function wash(at, length, low, high, level, attack, decay) {
    const a = 1 - Math.exp(-tau * low / rate), b = 1 - Math.exp(-tau * high / rate)
    let slow = 0, fast = 0
    layer(at, length, level, attack, decay, () => {
      seed = Math.imul(seed, 1664525) + 1013904223 | 0
      const value = seed / 2147483648
      slow += a * (value - slow)
      fast += b * (value - fast)
      return fast - slow
    })
  }

  function wood(at, f, level) {
    tone(at, .08, f * 1.12, f, level)
    tone(at, .042, f * 2.35, f * 2.2, level * .43)
    wash(at, .05, 700, 4200, level * .5, .002, 90)
  }
  function drop(at, f, level) {
    tone(at, .105, f * .59, f, level, .009)
    tone(at, .069, f * 1.18, f * 2, level * .21, .007)
  }
  function chime(at, f, level, length) {
    tone(at, length, f, f, level, .007)
    tone(at, length * .68, f * 2.006, f * 2.006, level * .31)
    tone(at, length * .39, f * 3.91, f * 3.91, level * .12)
  }
  function drum(at, f) {
    tone(at, .26, f * 2, f, .66, .004)
    tone(at, .16, f * 2.7, f * 1.83, .37)
    wash(at, .14, 130, 2400, .82, .003, 38)
    wood(at, f * 3, .34)
  }

  let peak = .18
  switch (cue) {
    case 'tap':
      wood(0, 665, 1)
      peak = .085
      break
    case 'pick':
      wood(0, 850, .52)
      drop(.015, 880, .72)
      peak = .12
      break
    case 'deal':
      for (const at of [0, .072, .146]) {
        wash(at, .102, 1250, 5400, .76, .028, 33)
        wood(at + .081, 475 - 800 * at, .32)
      }
      break
    case 'flip':
      wash(0, .12, 420, 2400, 1, .045, 34)
      wash(.046, .105, 1800, 6800, .62, .032, 44)
      wood(.108, 410, .38)
      break
    case 'turn':
      chime(0, 440, .82, .38)
      chime(.137, 587.33, .78, .48)
      peak = .135
      break
    case 'row':
      wood(0, 325, .34)
      tone(.012, .19, 315, 192, .15, .04)
      wash(.042, .66, 95, 1060, 1.15, .145, 6)
      wash(.11, .52, 860, 3400, .51, .156, 10)
      drop(.36, 422, .16)
      drop(.508, 583, .13)
      drop(.64, 795, .07)
      peak = .22
      break
    case 'fight':
      drum(0, 147)
      drum(.182, 110)
      wash(.205, .315, 1500, 5900, .29, .055, 13)
      peak = .25
      break
    case 'wine':
      chime(0, 1642, .53, .39)
      chime(.044, 2080, .19, .44)
      drop(.124, 358, .62)
      drop(.245, 285, .66)
      peak = .14
      break
    case 'hit':
      drum(0, 123)
      wood(.024, 265, .42)
      peak = .22
      break
    case 'splash':
      tone(0, .24, 262, 94, .41, .016)
      wash(.008, .82, 120, 1460, 1.1, .058, 5)
      wash(.033, .64, 1360, 5600, .65, .122, 8)
      for (const [i, f] of [352, 550, 460, 798, 636, 1048].entries()) {
        drop(.088 + i * .062 + i * i * .011, f, .3 / (i + 1))
      }
      peak = .245
      break
    case 'water':
      wash(0, .39, 130, 1240, .64, .072, 8)
      drop(.014, 332, .62)
      drop(.132, 449, .8)
      drop(.301, 661, .53)
      break
    case 'gull':
      // Two breathy calls with a quick upward bend and a falling pitch.
      for (const [at, length, f] of [[0, .39, 1135], [.418, .29, 986]]) {
        let phase = 0
        layer(at, length, 1, .06, 6, (t, u) => {
          const bend = .55 + .51 * (1 - Math.exp(-14 * u)) - .46 * u * u
          phase += tau * (f * bend + 13 * Math.sin(tau * 15 * t)) / rate
          return Math.sin(phase) + .22 * Math.sin(2 * phase)
        })
        wash(at, length, 700, 3100, .19, .045, 7)
      }
      peak = .095
      break
    case 'bell':
      chime(0, 587.33, .8, .81)
      tone(0, .57, 879, 879, .3)
      peak = .13
      break
    case 'rescue':
      wash(0, 1.94, 160, 1520, .26, .49, 2.3)
      chime(0, 293.66, .78, 1.3)
      chime(.127, 369.99, .68, 1.13)
      chime(.25, 440, .64, .97)
      chime(.465, 587.33, .89, 1.45)
      chime(.655, 880, .38, 1.2)
      peak = .235
      break
  }

  // Bound each cue independently, even when several layers peak together.
  let maximum = .001
  for (const value of samples) maximum = Math.max(maximum, Math.abs(value))
  for (let i = 0; i < samples.length; i++) samples[i] *= peak / maximum
}

export function createSound() {
  let context, enabled = true, unlocked = false
  const buffers = new Map(), active = new Set(), last = new Map()

  function release(voice) {
    active.delete(voice)
    try { voice.disconnect() } catch {}
  }

  function cancel(voice) {
    try { voice.stop() } catch {}
    release(voice)
  }

  function unlock() {
    if (!enabled) return
    try {
      if (!context || context.state === 'closed') {
        const Audio = globalThis.AudioContext || globalThis.webkitAudioContext
        if (!Audio) return
        context = new Audio()
        buffers.clear()
      }
      // Queue sounds immediately during resume. If permission is denied,
      // drop pending sounds instead of replaying them on a later gesture.
      if (context.state !== 'running') context.resume()?.catch(() => {
        if (context.state !== 'running') suspend()
      })
      unlocked = true
    } catch {
      unlocked = false
    }
  }

  function suspend() {
    unlocked = false
    last.clear()
    for (const voice of active) cancel(voice)
    try {
      if (context?.state === 'running') context.suspend()?.catch(() => {})
    } catch {}
  }

  function play(cue) {
    if (!enabled || !unlocked || !Object.hasOwn(lengths, cue)) return
    try {
      const now = context.currentTime
      if (now - (last.get(cue) ?? -1) < .065) return
      if (!buffers.has(cue)) {
        const buffer = context.createBuffer(1, Math.ceil(rate * lengths[cue]), rate)
        synthesize(cue, buffer.getChannelData(0))
        buffers.set(cue, buffer)
      }
      // Three voices at the maximum per-cue peak leave 25% headroom.
      if (active.size >= 3) cancel(active.values().next().value)
      const voice = context.createBufferSource()
      voice.buffer = buffers.get(cue)
      voice.connect(context.destination)
      voice.onended = () => release(voice)
      voice.start()
      active.add(voice)
      last.set(cue, now)
    } catch {
      // Audio devices can disappear mid-game. Never block a game action.
    }
  }

  function setEnabled(on) {
    enabled = Boolean(on)
    if (!enabled) suspend()
  }

  return { unlock, play, suspend, setEnabled }
}
