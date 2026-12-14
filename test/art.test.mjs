import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { picture } from '../public/illustrations.js'

test('card illustrations work as inline SVG without external resources', () => {
  const names=['cash','jewels','painting','parasol','medical','flare','chum','power','oars','fight','gull','overboard','thirst','heart','hate','boat','water']
  assert.equal(new Set(names.map(picture)).size,names.length)
  for(const kind of names){
    const svg=picture(kind)
    assert.match(svg,/^<svg.*viewBox="0 0 96 96"/)
    assert.doesNotMatch(svg,/<script|<image|onload|href=/i)
  }
})

test('the scene and all atlases are WebP, each atlas contains six square cells', () => {
  const originals = ['sea', 'cast', 'portraits', 'supplies', 'passengers']
  for (const name of [...originals, ...originals.map(x=>'fast-'+x)]) {
    const file = readFileSync(new URL('../public/' + name + '.webp', import.meta.url))
    assert.equal(file.toString('ascii', 8, 12), 'WEBP')
    if (name.startsWith('fast-')) assert.ok(file.length<=100000)
    if (name.endsWith('sea')) continue
    const header = file.toString('ascii', 12, 16)
    let width, height
    if (header === 'VP8X') {
      width = file.readUIntLE(24, 3) + 1
      height = file.readUIntLE(27, 3) + 1
    } else if (header === 'VP8L') {
      const bits = file.readUInt32LE(21)
      width = (bits & 0x3fff) + 1
      height = ((bits >>> 14) & 0x3fff) + 1
    } else {
      assert.equal(header, 'VP8 ')
      width = file.readUInt16LE(26) & 0x3fff
      height = file.readUInt16LE(28) & 0x3fff
    }
    assert.equal(width / 3, height / 2)
    assert.equal(width % 3, 0)
  }
})
