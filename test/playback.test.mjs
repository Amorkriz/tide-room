import test from 'node:test'
import assert from 'node:assert/strict'
import {playbackFrames} from '../public/effects.js'
import {selectLanguage} from '../public/data.js'
import {logText} from '../public/receipts.js'

const seats=[...'LSCMFDWK'].map(role=>({id:'seat'+role,role,bot:role!=='L'}))
const state=(rev,...lines)=>({
  rev,started:true,self:'seatL',players:seats,code:'ABCD2345',phase:'action',
  log:lines.map((text,i)=>({n:i+1,...typeof text==='string'?{text}:text}))
})
const frames=(...lines)=>playbackFrames(state(1),state(2,...lines),'sync')

test('playback only includes fresh public events for this room and seat',()=>{
  const before=state(2,'船长 休息')
  const next=state(3,'船长 休息',{who:'船长',text:'大副 给 船长 一份淡水'},'大副 选取了补给')
  assert.deepEqual(playbackFrames(before,next,'sync').map(f=>f.n),[3])
  assert.deepEqual(playbackFrames(null,next,'sync'),[])
  assert.deepEqual(playbackFrames(next,next,'sync'),[])
  assert.deepEqual(playbackFrames(next,before,'sync'),[])
  assert.deepEqual(playbackFrames(before,{...next,self:'seatC'},'sync'),[])
  assert.deepEqual(playbackFrames(before,{...next,code:'OTHER'},'sync'),[])
  assert.deepEqual(playbackFrames(before,{...next,started:false},'sync'),[])
  assert.deepEqual(frames('劳伦夫人 选取了补给'),[])
  assert.equal(playbackFrames(null,next,'create').length,2)
})

test('keep every bot in a batch, using roles rather than positions or names',()=>{
  const messages=['船长 选取了补给','大副 选取了补给','小孩 向 船长 提出索要随机暗牌',
    '小孩 从 船长 拿走了 一张暗牌','船长 递给 大副 画作 · 3分','大副 与 法国水手 交换了座位']
  const next=state(2,...messages)
  next.players=[...seats].reverse()
  const result=playbackFrames(state(1),next,'sync')
  assert.deepEqual(result.map(f=>f.kind),['supply','supply','askCard','take','give','swap'])
  assert.deepEqual(result.map(f=>f.actor),['C','M','K','K','C','M'])
  assert.deepEqual(result.map(f=>f.item),['hidden','hidden','hidden','hidden','painting',undefined])
  assert.deepEqual(result.map(f=>f.target),[undefined,undefined,'C','C','M','F'])
  next.receipts=[{n:4,from:'C',card:{id:'secret',kind:'jewels'}}]
  next.hand=[next.receipts[0].card]
  assert.deepEqual(playbackFrames(state(1),next,'sync'),result)
  selectLanguage('en')
  try {
    assert.deepEqual(playbackFrames(state(1),next,'sync'),result)
    for(const f of result)assert.doesNotMatch(logText(f),/\p{Script=Han}/u)
  } finally {selectLanguage('zh')}
})

test('fight sides, totals, wounds and the final seat exchange remain in order',()=>{
  const list=frames('大副 向 船长 提出交换座位','船长 拒绝，打斗开始','小孩 加入进攻方',
    '法国水手 加入防守方','打斗 14 对 13，进攻方胜','船长 受到 1 点伤害','法国水手 受到 1 点伤害，昏迷','大副 与 船长 交换了座位')
  const fight=list.find(f=>f.kind==='fight')
  assert.deepEqual(fight.attack,['M','K'])
  assert.deepEqual(fight.defend,['C','F'])
  assert.deepEqual(fight.score,[14,13])
  assert.deepEqual(list.filter(f=>f.delta).map(f=>[f.actor,f.delta]),[['C',-1],['F',-1]])
  assert.equal(list.at(-1).kind,'swap')
})

test('navigation, overboard rescue, thirst and expansion effects retain their targets',()=>{
  const [helm,course,over,chum,save,thirst,water,share,use,keep,heal]=frames(
    '小孩 在船尾掌舵','航海 23 · 海鸟 −1','大副、法国水手 落水','船长 的鱼饵桶引来鲨鱼，所有落水者累计额外受 1 伤',
    '黄夫人 为 大副 使用救生圈','口渴 · 船长 ×2、黄夫人 ×1','小孩 给 船长 一份淡水',
    '黄夫人跟饮淡水，解除了 1 次口渴','哈特医生 使用了 医疗箱','哈特医生保留了面前的医疗箱','法国水手 恢复 1 点体力')
  assert.equal(helm.actor,course.actor)
  assert.equal(course.bird,-1)
  assert.deepEqual(over.affected,['M','F'])
  assert.deepEqual(chum.affected,over.affected)
  assert.deepEqual([save.actor,save.item,save.target],['W','ring','M'])
  assert.deepEqual(thirst.affected,['C','W'])
  assert.deepEqual([water.actor,water.item,water.target],['K','water','C'])
  assert.deepEqual([share.actor,share.item,share.target],['W','water','K'])
  assert.equal(use.actor,keep.actor)
  assert.deepEqual([heal.actor,heal.target,heal.delta],['D','F',1])
})
