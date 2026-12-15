// Ordered from bow to stern. Single-letter keys are stable across seat changes.
export const baseRoles = {
  L:{name:'劳伦夫人',short:'夫人',en:'Lady Lauren',size:4,vp:8,skill:'珠宝的总分翻倍。'},
  S:{name:'斯蒂芬爵士',short:'爵士',en:'Sir Stephen',size:5,vp:7,skill:'画作的总分翻倍。'},
  C:{name:'船长',short:'船长',en:'Captain',size:7,vp:5,skill:'每张现金得 2 分。'},
  M:{name:'大副',short:'大副',en:'Mate',size:8,vp:4,skill:'体型为 8，是船上力量最强的角色。'},
  F:{name:'法国水手',short:'水手',en:'Frenchy',size:6,vp:6,skill:'免受普通落水伤害，鱼饵照常生效。'},
  K:{name:'小孩',short:'小孩',en:'Kid',size:3,vp:9,skill:'抢随机暗牌时，对方不能拒绝。抢明牌仍可被拒绝。'}
}
export const crew = Object.keys(baseRoles)
export const roles = {
  ...baseRoles,
  D:{name:'哈特医生',short:'医生',en:'Dr. Harter',size:4,vp:8,art:'doctor',skill:'使用医疗箱后可以将它留在面前，下轮再用。落水仍会丢失亮出的医疗箱。'},
  W:{name:'黄夫人',short:'黄夫人',en:'Madame Wong',size:3,vp:9,art:'traveller',skill:'别人用水或喝酒时可立即跟饮，无需出牌。水可跟饮多次，酒连同自己喝的每轮限一口。'}
}
export const baseStock = {
  water:{name:'淡水',count:16,info:'口渴结算时，给一名角色抵消 1 次口渴。用后弃掉。'},
  cash:{name:'现金',count:6,info:'留在船上每张值 1 分，船长每张得 2 分。'},
  jewels:{name:'珠宝',count:3,info:'持有 1、2、3 张时共得 1、4、8 分。劳伦夫人得分翻倍。'},
  painting:{name:'画作',count:3,info:'两张各值 3 分，一张值 2 分。斯蒂芬爵士得分翻倍。'},
  medical:{name:'医疗箱',count:3,action:true,art:'bag',info:'消耗行动，为自己或其他存活角色治疗 1 伤，可唤醒昏迷者。用后弃掉。'},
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
export const items={
  ...baseStock,
  medical:{...baseStock.medical,info:baseStock.medical.info+'哈特医生可改为保留在面前。'},
  cannibal:{name:'人吃人',count:1,action:true,art:'tin',info:'消耗行动，指定一名仍在船上的死者。其他清醒者可发起打斗阻止。无人反对或你方获胜时移除死者，所有存活者各恢复 1 点体力。用后弃置。'},
  wine:{name:'借酒壮胆',count:3,art:'bottle',info:'亮牌后可喝一口，本轮战力 +3，轮末多渴 1 次。仅亮牌不算喝。每人每轮限一口，酒牌留在面前，失去酒牌不取消效果。'}
}
export const cardName=c=>items[c.kind].name+(c.value?' · '+c.value+t('分',' pts'):'')
export const awake=p=>!p.lost && p.wounds<roles[p.role].size
export const alive=p=>!p.lost && p.wounds<=roles[p.role].size
export const strength=p=>roles[p.role].size+(p.drank?3:0)+p.face.reduce((n,c)=>n+(c.kind==='flare'?0:items[c.kind].power||0),0)
export const phaseTitle={supply:'分配补给',action:'轮流行动',row:'划船选牌',respond:'回应请求',fight:'打斗',navigate:'选择航向',over:'落水救援',thirst:'分配淡水',end:'结算',follow:'黄夫人跟饮',object:'是否反对'}
export function affected(list,roster){
  return roster.filter(p=>!p.lost && list.includes(p.role))
}

// The server and all room messages keep the original Chinese vocabulary.
// Only the viewing client selects a language, including in mixed-language rooms.
export let english = false
export const t = (zh,en) => english ? en : zh
export function selectLanguage(language) {
  english = language === 'en'
}

export function installLanguage(refresh) {
  const url = new URL(location.href)
  let saved
  try {saved = localStorage.getItem('boat:lang')} catch {}
  const valid = value => ['zh','en'].includes(value)
  const requested = url.searchParams.get('lang')
  const button = document.getElementById('language')
  const labels = []
  for (const attr of ['text','aria-label','placeholder','title']) {
    for (const el of document.querySelectorAll('[data-en-'+attr+']')) {
      const zh = attr === 'text' ? el.textContent : el.getAttribute(attr)
      const en = el.getAttribute('data-en-'+attr)
      labels.push(() => {
        if (attr === 'text') el.textContent = t(zh,en)
        else el.setAttribute(attr,t(zh,en))
      })
    }
  }
  function apply(language) {
    selectLanguage(language)
    try {localStorage.setItem('boat:lang', language)} catch {}
    document.documentElement.lang = t('zh-CN','en')
    button.textContent = t('EN','中文')
    button.lang = t('en','zh-CN')
    button.title = t('Switch to English','切换至中文')
    button.setAttribute('aria-label',button.title)
    for (const update of labels) update()
    refresh()
  }
  button.onclick = () => {
    // Read the current URL, including any room hash added after joining.
    const current = new URL(location.href)
    const next = t('en','zh')
    current.searchParams.set('lang',next)
    history.replaceState(history.state,'',current)
    apply(next)
  }
  apply(valid(requested) ? requested : valid(saved) ? saved : /^en\b/i.test(navigator.language) ? 'en' : 'zh')
}

const roleText = {
  L:['Lady','Score double for jewels.'],
  S:['Sir','Score double for paintings.'],
  C:['Capt.','Each cash card is worth 2 points.'],
  M:['Mate','Your size of 8 makes you the strongest passenger.'],
  F:['French','You take no ordinary overboard damage. Chum still hurts you.'],
  K:['Kid','Nobody can refuse when you take a random hidden card. They can still defend a face-up card.'],
  D:['Doc','After healing someone, you may keep the first aid kit face up for a later turn. You still lose it if you fall overboard.'],
  W:['Wong','When someone else uses water or drinks wine, you may drink with them without playing a card. There is no limit on water. You may drink wine only once per round, including your own.']
}
const itemText = {
  water:['Water','Cancel 1 thirst for any passenger during the thirst phase. Discard after use.'],
  cash:['Cash','Worth 1 point each if still aboard, or 2 points each for the Captain.'],
  jewels:['Jewels','One, two or three cards score 1, 4 or 8 points in total. Lady Lauren scores double.'],
  painting:['Painting','Two paintings are worth 3 points each and one is worth 2. Sir Stephen scores double.'],
  medical:['First aid','Spend your action to heal 1 wound on any living passenger, including yourself. This can wake someone up. Discard after use.'],
  oars:['Oar','You can row without an oar. Each face-up oar adds 1 strength and lets you see 1 extra navigation card when rowing.'],
  club:['Club','Adds 2 strength while face up.'],
  knife:['Knife','Adds 3 strength while face up.'],
  hook:['Hook','Adds 4 strength while face up.'],
  flare:['Flare','Spend your action to draw 3 navigation cards, resolving only their birds in order. Alternatively, add 8 strength to your side in a fight. Discard after either use.'],
  ring:['Life ring','Prevents ordinary overboard damage. You may throw it to someone else. Give it to an unconscious passenger during the action phase, before they fall in. Keep it if you fall overboard.'],
  parasol:['Parasol','Spend your action to open it and prevent 1 thirst each round. Revealing it alone does not open it. Lost if you fall overboard.'],
  chum:['Chum','Play during the overboard phase to deal 1 extra wound to everyone in the water. Triggers automatically if face up when you fall in. The effects of two buckets add up.'],
  compass:['Compass','At the helm, add 1 card from the navigation deck to your options.'],
  cannibal:['Cannibal','Spend your action to select a dead passenger still aboard. Other conscious passengers may fight to stop you. If unopposed or your side wins, remove the body and heal 1 wound on every living passenger. Discard after use.'],
  wine:['Wine','Drink after revealing to gain 3 strength this round and 1 extra thirst at the end. Revealing alone has no effect. One drink per passenger per round. The card stays face up. Losing it does not cancel the effects.']
}
const phases = {supply:'Supplies',action:'Actions',row:'Rowing',respond:'Response',fight:'Fight',navigate:'Navigation',over:'Overboard',thirst:'Thirst',end:'Scores',follow:'Shared drink',object:'Objections'}

// A getter keeps imported definitions live across switches without changing
// role IDs, card IDs or any data the server receives.
function localized(target,key,translation) {
  const original=target[key]
  Object.defineProperty(target,key,{enumerable:true,get:()=>t(original,translation)})
}
const terms = new Map()
// Public log vocabulary must remain stable even when this device switches to English.
const roleCodes = new Map(), itemCodes = new Map()
export const loggedRole = name => roleCodes.get(name)
export const loggedItem = label => itemCodes.get(label?.split(' · ')[0])
for (const [key,role] of Object.entries(roles)) {
  const [short,skill]=roleText[key]
  roleCodes.set(role.name,key)
  terms.set(role.name,role.en)
  localized(role,'name',role.en)
  localized(role,'short',short)
  localized(role,'skill',skill)
}
for (const [key,item] of Object.entries(items)) {
  const [name,info]=itemText[key]
  itemCodes.set(item.name,key)
  terms.set(item.name,name)
  localized(item,'name',name)
  localized(item,'info',key==='medical'?info+' Dr. Harter may keep it face up instead.':info)
}
localized(baseStock.medical,'name',itemText.medical[0])
localized(baseStock.medical,'info',itemText.medical[1])
for (const [key,title] of Object.entries(phases)) localized(phaseTitle,key,title)

// Only use on role/card fields in system events, never on speech or nicknames.
export function eventTerms(text) {
  if (!english) return text
  for (const [zh,en] of terms) text=text.replaceAll(zh,en)
  return text.replace(/(\d+)分/g,'$1 pts').replaceAll('、',', ')
}
