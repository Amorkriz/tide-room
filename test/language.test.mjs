import test from 'node:test'
import assert from 'node:assert/strict'
import {selectLanguage, roles, items, cardName, phaseTitle} from '../public/data.js'
import {formats} from '../public/formats.js'
import {guide, birdWord, extraThirst} from '../public/guide.js'
import {sourceText, logText, errorText, displayName} from '../public/receipts.js'

const han = /\p{Script=Han}/u
test.afterEach(() => selectLanguage('zh'))

test('all four editions can change language without changing any cards or roles', () => {
  const before = structuredClone(formats)
  for (const id of Object.keys(formats)) {
    selectLanguage('zh')
    const original = guide(id)
    selectLanguage('en')
    const translated = guide(id)
    assert.doesNotMatch(translated,han)
    assert.equal(translated.match(/<details/g).length,original.match(/<details/g).length)
    assert.equal(translated.includes('Dr. Harter'),formats[id].order.includes('D'))
    assert.equal(translated.includes('Madame Wong'),formats[id].order.includes('W'))
    assert.doesNotMatch(formats[id].title,han)
    for (const [kind,card] of Object.entries(formats[id].stock)) {
      assert.doesNotMatch(card.name+card.info,han)
      assert.equal(card.count,before[id].stock[kind].count)
    }
    assert.deepEqual(formats[id].routes,before[id].routes)
    assert.deepEqual(formats[id].order,before[id].order)
    selectLanguage('zh')
    assert.equal(guide(id),original)
  }
  assert.deepEqual(structuredClone(formats),before)
})

test('English role, phase, navigation, supply and private receipt labels', () => {
  selectLanguage('en')
  for (const role of Object.values(roles)) assert.doesNotMatch(role.name+role.short+role.skill,han)
  for (const kind of Object.keys(items)) assert.doesNotMatch(cardName({kind}),han)
  for (const title of Object.values(phaseTitle)) assert.doesNotMatch(title,han)
  assert.equal(cardName({kind:'painting',value:3}),'Painting · 3 pts')
  assert.equal(birdWord(-1),'Bird −1')
  assert.equal(extraThirst({row:true,fight:true}),'rowers, fighters')
  for(const method of ['give','steal','rob'])assert.doesNotMatch(sourceText({from:'C',method}),han)
})

test('system logs translate while human names, chat and server data stay intact', () => {
  const players=[{name:'船长',bot:false},{name:'海岬',bot:true}]
  const message={who:'船长',text:'法国水手 休息'}
  selectLanguage('en')
  assert.equal(logText(message,players),message.text)
  assert.equal(displayName(players[0]),'船长')
  assert.equal(logText({text:'船长 登船'},players),'船长 came aboard')
  assert.equal(logText({text:'海岬 登船'},players),'Cape came aboard')
  assert.equal(logText({text:'第 4 只海鸟出现，立即获救！船长、海岬 获胜。'},players),'Fourth bird! Rescued. Victory · 船长, Cape')
  assert.equal(logText({text:message.text},players),'Frenchy rested')
  assert.equal(logText({text:'船长 递给 法国水手 画作 · 3分'}),'Captain gave Painting · 3 pts to Frenchy')
  for(const text of [
    '黄夫人跟饮淡水，解除了 1 次口渴','哈特医生保留了面前的医疗箱',
    '人吃人被阻止，船长仍在船上，无人获得治疗','第 3 天 · 分配 5 张补给',
    '打斗 8 对 8，平局，防守方胜','法国水手 受到 3 点伤害，昏迷',
    '劳伦夫人 失去明牌 画作 · 3分、医疗箱'
  ]) assert.doesNotMatch(logText({text}),han)
  assert.equal(logText({text:'未知事件'}),'未知事件')
  selectLanguage('zh')
  assert.equal(logText(message,players),message.text)
  assert.equal(displayName(players[1]),'海岬')
  assert.equal(logText({text:'船长 休息'}),'船长 休息')
})

test('English validation errors retain variable limits', () => {
  selectLanguage('en')
  assert.equal(errorText('请输入 1 至 180 个字符'),'Enter 1–180 characters.')
  assert.equal(errorText('需要 4 至 8 名玩家'),'Requires 4–8 players.')
  assert.equal(errorText('房间已关闭或房间码无效'),'Room closed or invalid room code.')
  selectLanguage('zh')
  assert.equal(errorText('房间已关闭或房间码无效'),'房间已关闭或房间码无效')
})
