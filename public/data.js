// Ordered from bow to stern. Single-letter keys are stable across seat changes.
export const roles = {
  L:{name:'劳伦夫人',short:'夫人',en:'Lady Lauren',size:4,vp:8,skill:'珠宝的总分翻倍。'},
  S:{name:'斯蒂芬爵士',short:'爵士',en:'Sir Stephen',size:5,vp:7,skill:'画作的总分翻倍。'},
  C:{name:'船长',short:'船长',en:'Captain',size:7,vp:5,skill:'每张现金得 2 分。'},
  M:{name:'大副',short:'大副',en:'Mate',size:8,vp:4,skill:'体型为 8，是船上力量最强的角色。'},
  F:{name:'法国水手',short:'水手',en:'Frenchy',size:6,vp:6,skill:'免受普通落水伤害，鱼饵照常生效。'},
  K:{name:'小孩',short:'小孩',en:'Kid',size:3,vp:9,skill:'抢随机暗牌时，对方不能拒绝。抢明牌仍可被拒绝。'}
}
export const crew = Object.keys(roles)
export const items = {
  water:{name:'淡水',count:16,info:'口渴结算时，给一名角色抵消 1 次口渴。用后弃掉。'},
  cash:{name:'现金',count:6,info:'留在船上每张值 1 分，船长每张得 2 分。'},
  jewels:{name:'珠宝',count:3,info:'持有 1、2、3 张时共得 1、4、8 分。劳伦夫人得分翻倍。'},
  painting:{name:'画作',count:3,info:'两张各值 3 分，一张值 2 分。斯蒂芬爵士得分翻倍。'},
  medical:{name:'医疗包',count:3,action:true,info:'消耗行动，为一名尚未死亡的角色治疗 1 伤，可以唤醒昏迷者。用后弃掉。'},
  oars:{name:'船桨',count:2,power:1,info:'没有船桨也能划船。每支亮出的桨提供 1 点战力，划船时多看 1 张航海牌。'},
  club:{name:'短棍',count:1,power:2,info:'亮出后战力 +2。'},
  knife:{name:'小刀',count:1,power:3,info:'亮出后战力 +3。'},
  hook:{name:'铁钩',count:1,power:4,info:'亮出后战力 +4。'},
  flare:{name:'信号枪',count:1,action:true,power:8,info:'消耗行动，翻 3 张航海牌，只依次结算海鸟。也可在打斗中让己方战力 +8。两种用法均会弃掉此牌。'},
  ring:{name:'救生圈',count:1,info:'免去普通落水伤害，也能抛给他人。行动时可给昏迷者戴上，须在落水前完成。落水后保留。'},
  parasol:{name:'阳伞',count:1,action:true,info:'消耗行动撑开。每轮减少 1 次口渴，落水时失去。仅亮出不等于撑开。'},
  chum:{name:'鱼饵桶',count:2,info:'落水时可打出，使所有落水者额外受 1 伤。携带明置鱼饵桶落水自动触发，两桶伤害叠加。'},
  compass:{name:'指南针',count:1,info:'掌舵时可从牌堆顶额外加入 1 张航海牌供选择。'}
}
export const cardName=c=>items[c.kind].name+(c.value?' · '+c.value+'分':'')
export const awake=p=>!p.lost && p.wounds<roles[p.role].size
export const alive=p=>!p.lost && p.wounds<=roles[p.role].size
export const strength=p=>roles[p.role].size+p.face.reduce((n,c)=>n+(c.kind==='flare'?0:items[c.kind].power||0),0)
export const phaseTitle={supply:'分配补给',action:'轮流行动',row:'划船选牌',respond:'回应请求',fight:'打斗',navigate:'选择航向',over:'落水救援',thirst:'分配淡水',end:'结算'}
export function affected(list,roster){
  return roster.filter(p=>!p.lost && list.includes(p.role))
}
