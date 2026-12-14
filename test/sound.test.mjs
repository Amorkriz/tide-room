import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createSound } from '../public/sound.js'

function mockAudio(t, Audio) {
  const previous = globalThis.AudioContext
  globalThis.AudioContext = Audio
  t.after(() => {
    if (previous) globalThis.AudioContext = previous
    else delete globalThis.AudioContext
  })
}

class Audio {
  state = 'suspended'
  currentTime = 0
  voices = []
  resume() { this.state = 'running' }
  suspend() { this.state = 'suspended' }
  createBuffer(channels, size, rate) {
    assert.equal(channels, 1)
    const samples = new Float32Array(size)
    return { rate, getChannelData: () => samples }
  }
  createBufferSource() {
    const voice = {
      connect() {}, disconnect() {},
      start: () => this.voices.push(voice),
      stop: () => { voice.stopped = true }
    }
    return voice
  }
}

test('audio is gesture-gated, reuses buffers, limits polyphony and silences the background', t => {
  let ctx
  mockAudio(t, class extends Audio { constructor() { super(); ctx = this } })
  const sound = createSound()
  sound.play('turn')
  sound.setEnabled(false)
  sound.unlock()
  assert.equal(ctx, undefined)
  sound.setEnabled(true)
  sound.unlock()
  for (const cue of ['turn', 'turn', 'tap', 'gull', 'splash', 'unknown']) sound.play(cue)
  assert.equal(ctx.voices.length, 4)
  assert.equal(ctx.voices[0].stopped, true)
  sound.suspend()
  assert.equal(ctx.state, 'suspended')
  assert.ok(ctx.voices.every(v => v.stopped))
  sound.play('tap')
  assert.equal(ctx.voices.length, 4)
  sound.unlock()
  sound.play('turn')
  assert.equal(ctx.voices[4].buffer, ctx.voices[0].buffer)
  sound.setEnabled(false)
  assert.equal(ctx.voices[4].stopped, true)
})

test('all 14 cues are audible, bounded, and start and end at silence', t => {
  let ctx
  mockAudio(t, class extends Audio { constructor() { super(); ctx = this } })
  const sound = createSound()
  sound.unlock()
  for (const cue of 'tap deal flip pick turn row fight hit splash water gull rescue bell wine'.split(' ')) {
    const count = ctx.voices.length
    sound.play(cue)
    assert.equal(ctx.voices.length, count + 1, cue)
    const buffer = ctx.voices.at(-1).buffer
    const samples = buffer.getChannelData(0)
    assert.ok(samples.length / buffer.rate < 2.1)
    assert.equal(samples[0], 0)
    assert.equal(samples.at(-1), 0)
    const peak = samples.reduce((a, b) => Math.max(a, Math.abs(b)), 0)
    assert.ok(peak > .05 && peak <= .25, cue)
  }
})

test('blocked audio never prevents game actions or replays rejected sounds', async t => {
  let ctx
  mockAudio(t, class extends Audio {
    constructor() { super(); ctx = this }
    resume() { return Promise.reject(new Error('denied')) }
  })
  const sound = createSound()
  sound.unlock()
  sound.play('tap')
  await Promise.resolve()
  assert.equal(ctx.voices[0].stopped, true)
  globalThis.AudioContext = class { constructor() { throw new Error('unsupported device') } }
  const blocked = createSound()
  blocked.unlock()
  blocked.play('deal')
  blocked.suspend()
})
