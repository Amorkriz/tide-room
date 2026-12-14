import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { illustration } from '../public/art.js'

test('each illustrated sample has its own cell, unknown labels have no image', () => {
  const labels = ['罗盘', '水壶', '救生圈', '海图', '风灯', '望远镜']
  labels.forEach((name, i) => assert.match(illustration(name), new RegExp('tile' + i + '"')))
  for (const text of ['custom', 'constructor', '<img src=x>']) assert.equal(illustration(text), '')
})

test('the scene and both atlases are WebP, each atlas contains six square cells', () => {
  for (const name of ['sea', 'portraits', 'supplies']) {
    const file = readFileSync(new URL('../public/' + name + '.webp', import.meta.url))
    assert.equal(file.toString('ascii', 8, 12), 'WEBP')
    if (name === 'sea') continue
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
