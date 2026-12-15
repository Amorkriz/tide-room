import { english,t,roles } from './data.js'
import { formatFor, rangeLabel } from './formats.js'

export const birdWord = n => n > 0 ? t('海鸟 +1','Bird +1') : n < 0 ? t('海鸟 −1','Bird −1') : t('无海鸟','No birds')
export const extraThirst = n => [n.row && t('划船','rowers'), n.fight && t('打斗','fighters')].filter(Boolean).join(t('、',', ')) || t('无','none')
export const navId = n => String(n.id).padStart(2, '0')

export function guide(id) {
  const format = formatFor(id)
  const { order, stock, routes } = format
  const doctor = order.includes('D'), wong = order.includes('W')
  const list = keys => order.every(k => keys.includes(k)) ? t('全员','Everyone') : [...keys].map(k => roles[k].short).join(t('、',', ')) || t('无人','Nobody')
  const total = Object.values(stock).reduce((n,c) => n+c.count,0)
  if (english) return renderGuide(englishGuide({format,order,stock,routes,doctor,wong,list,total}))
  const sections = [
    ['第一次上船', [
      rangeLabel(format,' 至 ')+' 人同船。海鸟累计到 4 只就获救，<strong>总分最高的人获胜</strong>。即使你的角色死亡，你也可能赢。',
      '开局先看自己的角色、爱慕对象和憎恨对象。角色公开，爱恨保密。你希望爱的人活下来，恨的人死去。每人起手有 1 张物资。',
      '每天先分补给，再轮流行动，最后由船尾掌舵。轮到你时按提示选择。第一次玩可以先留一张淡水，轮到你行动时点<strong>划船 · 看 2 张</strong>。没有船桨也能划船。'
    ]],
    ['船头到船尾 · '+order.length+' 名角色', [
      '以下是初始座次。人数少于角色数时，移除缺席角色及其对应的座位、爱慕和憎恨牌。体型决定基础战力和能承受的伤数，生存分用于结算。',
      ...order.map(k => roles[k]).map(r =>
        `<strong>${r.name}</strong> · 体型 ${r.size} · 生存 ${r.vp} 分<br>${r.skill}`)
    ]],
    ['每天第一步 · 分配补给', [
      '按清醒人数从物资堆抽牌。最靠近船头的清醒者先看，选 1 张留下。其余传给下一位清醒者，每人留 1 张，依次传到船尾。',
      (wong?'分配时仅可转交酒牌。':'分配时不能交易。')+'物资不够时发完为止，耗尽后跳过补给，弃牌不洗回。'
    ]],
    ['每天第二步 · 轮流行动', [
      '按当天开始时的座次，从船头到船尾依次行动。每人只选下面一项，换座不会多得一次行动。',
      '<strong>划船</strong>　<strong>无需船桨</strong>。分完补给，轮到你时点金色的「划船」。私下看 2 张航海牌，每支事先亮出的船桨多看 1 张。点选的牌面朝下留给船尾，其余放回堆底。全留或全放回都可以。头像右下角的「划」会保留到当天结束。',
      '<strong>换座</strong>　向另一人提出交换位置。靠船头能先挑补给，靠船尾有机会掌舵。',
      '<strong>抢劫</strong>　指定对方的 1 张明牌，或从对方手里随机抽 1 张暗牌。小孩抢暗牌时，对方无法拒绝。',
      '<strong>特殊行动</strong>　用医疗箱治疗、撑开阳伞、用信号枪寻找海鸟'+(doctor?'或打出人吃人':'')+'。每种都用掉当天的行动。',
      '<strong>什么也不做</strong>　结束自己的行动，仍可回应别人。'
    ]],
    ['明牌、暗牌和交易', [
      '手里的物资是暗牌，只有你能看。清醒时可以随时亮牌，一旦亮出，即使被抢走或交给别人也保持公开。小孩抢暗牌立即完成，无法临时亮牌躲避。只亮牌不耗行动，也不会自动治疗、撑伞或寻找海鸟。',
      '行动阶段可以协商交换物资，打斗期间只能谈条件，不能交牌。战后是否兑现承诺由玩家决定。',
      '亮出的物资容易被指定抢走，落水时也可能丢失。使用过的淡水、医疗箱、信号枪和鱼饵桶会弃掉。'+(doctor?'哈特医生可保留医疗箱。':'')
    ]],
    ['拒绝换座或抢劫 · 打斗', [
      '有人要跟你换座或抢你的物资时，只有你清醒并拒绝，才会引发打斗。小孩抢暗牌时直接拿走，不能抵抗。',
      '提出要求的一方进攻，拒绝的一方防守。其他清醒者可选边帮忙或旁观，加入后不能退出。参战不耗行动。',
      '双方分别加总参战者的体型和物资提供的战力。<strong>平手由防守方获胜。</strong>输的一方每人受 1 伤。只有进攻方赢了才会换座或取得物资。若被索要的牌已用掉，或要抢暗牌但对方已没有暗牌，打赢也拿不到牌。',
      '无论胜负，发起者的行动结束。所有参战者头像左下角标「斗」，包括帮忙的人。一天可以同时有「斗」和「划」。'
    ]],
    ['每天第三步 · 掌舵与海鸟', [
      '最靠近船尾的清醒者查看划船留下的航海牌，选 1 张执行，其余放回堆底。若没有备选，就执行牌堆顶的 1 张。',
      '依次处理<strong>海鸟、落水、口渴</strong>。普通海鸟加 1 只，打叉海鸟减 1 只，最少为 0。达到 4 只立即计分，跳过其余事件。',
      '当天结束后，执行过的航海牌也放回堆底。清除划船和打斗标记，按新座次开始下一天。'
    ]],
    ['落水 · 救生圈和鱼饵', [
      '落水通常受 1 伤。法国水手、已有救生圈或及时接到救生圈的人免受这次伤害。每打出一桶鱼饵，所有落水者额外受 1 伤。落水者亮出的鱼饵桶自动触发，两桶共加 2 伤，水手和有救生圈的人也会受伤。',
      '大家确认前都能打出鱼饵桶或抛出救生圈。落水者失去救生圈以外的所有明牌，暗牌保留。水中昏迷且没有救生圈的人死亡。如果落水前已昏迷，须事先有明置的救生圈才有救。同伴可以在行动阶段给昏迷者戴上救生圈。',
      '活下来的人在口渴结算前回船。水中死亡的人连同座位和全部物资一起移出。'
    ]],
    ['口渴 · 一天最多'+(wong?'四':'三')+'次', [
      '航海牌点名你口渴，算 1 次。当天划过船且牌上有船桨，再算 1 次。当天参战且牌上有打斗标志，再算 1 次。打过多场也只算一次参战。',
      (wong?'喝过酒再多算 1 次。':'')+'每次口渴都需 1 张淡水，否则受 1 伤。可以给自己用，也可以帮别人。撑开的阳伞每天抵消 1 次口渴。'
    ]],
    ['伤势、昏迷和死亡', [
      '伤数小于体型时清醒，等于体型时昏迷，超过体型时死亡。物资增加的战力不提高受伤上限。',
      '昏迷者仍算活着，但不能拿牌、出牌、行动或参战。其他人可以帮他用淡水或医疗箱。伤数降到体型以下就会醒来。',
      '死者不能复活。留在船上的遗体仍保有物资。对昏迷者或船上死者提出抢劫、换座时，对方不能抵抗。'
    ]],
    ['获救计分 · 爱恨的特殊情况', [
      '<strong>生存</strong>　自己活着，得到自己的生存分。昏迷也算活着。',
      '<strong>财宝</strong>　只要仍在船上，手中和面前的现金、珠宝、画作都计分，死亡也算。',
      '<strong>爱与恨</strong>　爱的人活着，加对方的生存分。恨的人死亡，加对方的体型分。即使自己死亡，这两项也照算。',
      '<strong>爱自己</strong>　活下来可得两份自己的生存分，一份来自生存，一份来自爱慕。',
      '<strong>恨自己</strong>　自己的生死不计分。除自己和爱慕对象外，每死一名角色，加那人的体型分。爱慕照算，同时爱恨自己时，活下来只得一份自己的生存分。',
      '<strong>爱和恨都指向同一位同伴</strong>　他活着就拿他的生存分，他死了就拿他的体型分。'
    ]],
    ['物资速查 · 共 '+total+' 张', Object.values(stock).map(c =>
      `<strong>${c.name} × ${c.count}</strong><br>${c.info}`)],
    ['航海牌速查 · 共 '+routes.length+' 张', [
      '编号对应牌面与航行日志。每局会洗牌，这里不显示实际顺序。未参局和已离船的角色跳过。点名、划船、打斗三种口渴可叠加。',
      ...routes.map(n => `<strong>${navId(n)}　${birdWord(n.bird)}</strong>　额外口渴 · ${extraThirst(n)}<br>落水 · ${n.drinkers?'本轮饮酒者':list(n.over)}<br>点名口渴 · ${list(n.thirst)}`),
      '第 03 张按中文实体牌处理，小孩免于点名口渴，划船口渴仍生效。'+(doctor?'医生扩展有两张航海牌参照俄文及波兰文版。':'')
    ]]
  ]
  const expansions=[]
  if(doctor)expansions.push(['食人族 · 哈特医生与人吃人',[
    '哈特医生坐在法国水手与小孩之间。用医疗箱治疗后可以将它亮在面前，下次行动还能用。落水时照常丢失亮出的医疗箱。',
    '轮到你行动时，点「人吃人」指定一名仍留在船上的死者。昏迷者还活着，不能选。本次行动和这张牌都会用掉。',
    '其他清醒者可以选择不反对，或发起打斗来阻止。反对者进攻，用牌者防守。先结算打斗伤害，若用牌者落败，保留死者且无人恢复。',
    '无人阻止或防守获胜时，移除死者、座位和所持物资。船上所有存活者各恢复 1 点体力，包括用牌者和昏迷者，最多恢复到初始体力。'
  ]])
  if(wong)expansions.push(['借酒壮胆 · 黄夫人与跟饮',[
    '黄夫人坐在大副与法国水手之间。别人喝酒时，她可以立刻跟饮，免费获得同样的效果。自己喝和跟饮合计每轮最多一口。',
    '点酒牌可只亮牌，或亮牌并喝酒。喝酒不消耗行动，本轮每次参战都增加 3 点战力，轮末额外口渴 1 次。头像旁的「酒」是提醒，不计入伤势。',
    '酒牌会留在面前，下轮可以再喝。除打斗和落水期间外可交给别人。被抢、转交或落水失去酒牌后，饮酒者仍保留本轮效果。若航海牌指定饮酒者落水，跟饮酒的黄夫人也算。',
    '别人用水解渴时，仍口渴的黄夫人可立刻跟饮，每次解除自己的 1 次口渴，不影响对方。当轮可以跟饮多次水。'
  ]])
  sections.splice(1,0,...expansions)
  return renderGuide(sections)
}

function renderGuide(sections) {
  return sections.map(([title, paragraphs], i) =>
    `<details${i === 0 ? ' open' : ''}><summary>${title}</summary>${paragraphs.map(p => `<p>${p}</p>`).join('')}</details>`
  ).join('')
}

function englishGuide({format,order,stock,routes,doctor,wong,list,total}) {
  const sections = [
    ['First time aboard', [
      rangeLabel(format,'–')+' players. The fourth bird means rescue. <strong>The highest score wins</strong>, even if your passenger has died.',
      'Check your role, the passenger you love and the one you hate. Roles are public. Love and hate are secret. You want your love to survive and your enemy to die. Everyone starts with one supply.',
      'Each day you pick supplies, take turns acting, then let the stern steer. For your first game, try keeping water and choosing <strong>Row · View 2</strong> on your turn. You can row without an oar.'
    ]]
  ]
  if (doctor) sections.push(['Cannibals · Dr. Harter and the Cannibal card',[
    'Dr. Harter sits between Frenchy and the Kid. After healing someone, the doctor may keep the first aid kit face up to use on a later turn. A face-up kit is still lost overboard.',
    'As your action, play Cannibal and choose a dead passenger still on the boat. An unconscious passenger is alive and cannot be chosen. Discard the card.',
    'Other conscious passengers may allow it or start a fight to stop it. Objectors attack and the person playing the card defends. Resolve fight wounds first. If the attackers win, the body stays aboard and nobody heals.',
    'If nobody objects or the defenders win, remove the body, its seat and supplies. Everyone still alive aboard heals 1 wound, including the person who played the card and any unconscious passengers. Health cannot exceed its starting value.'
  ]])
  if (wong) sections.push(['Liquid Courage · Madame Wong and shared drinks',[
    'Madame Wong sits between the Mate and Frenchy. When someone drinks wine, she may drink with them for free and gain the same effects. She can drink wine once per round, whether shared or her own.',
    'Tap Wine to reveal it or to reveal and drink. Drinking takes no action and adds 3 strength in every fight this round, plus 1 thirst at the end. The W by your portrait is a reminder, not a wound.',
    'Keep Wine face up to use again next round. You may pass it except during fights and the overboard phase. You keep the effects for the round if the card changes hands or falls overboard. Madame Wong counts as a wine drinker on navigation cards even if she shared.',
    'When someone else uses water, a thirsty Madame Wong may share it to cancel 1 of her own thirst without affecting the other passenger. She can share water more than once per round.'
  ]])
  sections.push(
    ['Bow to stern · '+order.length+' roles', [
      'This is the starting order. Remove unused roles and their seat, love and hate cards. Size sets your base strength and wound limit. Survival points count at rescue.',
      ...order.map(key => {
        const r=roles[key]
        return '<strong>'+r.name+'</strong> · Size '+r.size+' · Survival '+r.vp+' pts<br>'+r.skill
      })
    ]],
    ['Step 1 · Pick supplies', [
      'Draw one supply per conscious passenger. The conscious passenger nearest the bow looks first, keeps one and passes the rest on. Each conscious passenger keeps one in turn, moving toward the stern.',
      (wong?'Only wine can be passed to another passenger during this phase.':'Trading is closed during this phase.')+' Deal until the deck runs out. Skip supplies once it is empty. Discards never return to the deck.'
    ]],
    ['Step 2 · Take turns', [
      'Act once each, from bow to stern in the order you started the day. Swapping seats does not give you an extra action. Choose one of the following.',
      '<strong>Row</strong> · No oar required. After supplies, tap the gold Row button on your turn. Look privately at 2 navigation cards, plus 1 per oar already face up. Save any number face down for the helm. Return the rest to the bottom of the deck. The R on your portrait lasts until day’s end.',
      '<strong>Swap seats</strong> · Ask another passenger to trade places. Seats near the bow get an earlier pick of supplies. The stern gets a chance to steer.',
      '<strong>Rob</strong> · Demand a particular face-up card or a random hidden card. Nobody can refuse when the Kid takes a random hidden card.',
      '<strong>Special action</strong> · Use a first aid kit, open a parasol, look for birds with a flare'+(doctor?' or play Cannibal':'')+'. Each uses your action for the day.',
      '<strong>Rest</strong> · End your turn. You may still respond to others.'
    ]],
    ['Hidden cards, face-up cards and trades', [
      'Only you see your hand. While conscious, you may reveal supplies at any time. They stay face up even if stolen or given away. The Kid takes a hidden card immediately, before anyone can reveal it to escape. Revealing costs no action and does not automatically heal, open a parasol or look for birds.',
      'Negotiate and trade during the action phase. In a fight, you may negotiate but cannot pass cards. Honoring a promise afterward is up to you.',
      'Face-up cards can be targeted and can be lost overboard. Discard water, first aid kits, flares and chum after use.'+(doctor?' Dr. Harter may keep a kit.':'')
    ]],
    ['Fights over seats and supplies', [
      'A passenger must be conscious and refuse a demand for a fight to start. When the Kid takes a hidden card there is no chance to resist.',
      'The one making the demand attacks. The one refusing defends. Other conscious passengers can pick a side or stay out. Once in, you cannot withdraw. Joining costs no action.',
      'Add up size and strength bonuses on each side. <strong>Defenders win ties.</strong> Each loser takes 1 wound. Only a winning attacker gets the swap or the card. If the requested card is gone or the target has no hidden cards left, the attacker takes nothing.',
      'The initiator’s turn ends either way. Everyone who fought, including helpers, gets an F on their portrait. You can have both F and R in one day.'
    ]],
    ['Step 3 · Steer and spot birds', [
      'The conscious passenger nearest the stern chooses one saved navigation card. Put the rest at the bottom of the deck. If there are no options, use the top card.',
      'Resolve <strong>birds, overboard and thirst</strong> in order. A bird adds 1. A crossed-out bird removes 1, down to a minimum of zero. At 4 birds, score immediately and skip everything else.',
      'At day’s end, put the chosen card on the bottom too. Clear rowing and fighting markers and begin the next day in the new seating order.'
    ]],
    ['Overboard · Life rings and chum', [
      'Falling in usually causes 1 wound. Frenchy and passengers who have or receive a life ring in time avoid that wound. Each bucket of chum adds 1 wound to everyone in the water, even Frenchy and people with rings. Face-up chum triggers automatically when its owner falls in. Two buckets cause 2 extra wounds.',
      'Play chum or throw a ring before everyone confirms. Anyone overboard loses all face-up supplies except life rings. Hidden cards stay. An unconscious passenger in the water without a ring dies. If already unconscious before falling in, they need a ring face up beforehand. You can give them one during the action phase.',
      'Survivors return before thirst is resolved. Remove anyone who died at sea, their seat and all their supplies.'
    ]],
    ['Thirst · Up to '+(wong?'4':'3')+' per day', [
      'Gain 1 thirst if named on the navigation card, 1 more if you rowed and it shows an oar, and 1 more if you fought and it shows a fight. Any number of fights counts just once.',
      (wong?'Wine adds 1 more thirst. ':'')+'Spend one water card per thirst or take 1 wound for each left. Use water on yourself or someone else. An open parasol prevents 1 thirst a day.'
    ]],
    ['Wounds, unconsciousness and death', [
      'With fewer wounds than your size you are awake. Equal means unconscious. More means dead. Extra strength from supplies never raises your wound limit.',
      'Unconscious passengers are alive but cannot take or play cards, act or fight. Others may give them water or use a first aid kit on them. Healing below their size wakes them.',
      'Death is permanent. Bodies still aboard keep their supplies. Unconscious or dead passengers cannot resist robbery or seat swaps.'
    ]],
    ['Scoring at rescue · Love and hate', [
      '<strong>Survival</strong> · Score your survival points if alive, even if unconscious.',
      '<strong>Treasure</strong> · If still aboard, score cash, jewels and paintings in hand or face up, even if dead.',
      '<strong>Love and hate</strong> · If your love survives, score their survival points. If your enemy dies, score their size. Both apply even after your own death.',
      '<strong>Love yourself</strong> · Survive to score twice, once for survival and once for love.',
      '<strong>Hate yourself</strong> · You score nothing for your own survival or death. Score the size of every dead passenger except yourself and your love. Love still scores normally. If you both love and hate yourself, surviving gives you just one set of survival points.',
      '<strong>Love and hate the same other passenger</strong> · Score their survival points if alive or their size if dead.'
    ]],
    ['Supplies · '+total+' cards',Object.values(stock).map(c=>'<strong>'+c.name+' × '+c.count+'</strong><br>'+c.info)],
    ['Navigation · '+routes.length+' cards',[
      'Numbers match the cards and log. The deck is shuffled each game, so this list does not reveal the order. Skip absent passengers and anyone removed. Named thirst, rowing and fighting can all add up.',
      ...routes.map(n=>'<strong>'+navId(n)+' · '+birdWord(n.bird)+'</strong> · Extra thirst · '+extraThirst(n)+'<br>Overboard · '+(n.drinkers?'Wine drinkers':list(n.over))+'<br>Thirst · '+list(n.thirst)),
      'Card 03 follows the Chinese edition. The Kid is exempt from named thirst but can still get thirsty from rowing.'+(doctor?' Two doctor expansion routes follow the Russian and Polish editions.':'')
    ]]
  )
  return sections
}
