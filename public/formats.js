import { crew, items, baseStock, t } from './data.js'
import { navigation, expansionRoutes } from './navigation.js'

// The server and browser share only the published, unshuffled deck definitions.
// A room keeps one format from creation through rematches. Never accept card
// data, seat counts, or role definitions from a player's request.
function variant(zh,en,doctor,wong){
  const order=[...'LSCM',...(wong?['W']:[]),'F',...(doctor?['D']:[]),'K']
  const stock={...baseStock}
  if(doctor){
    stock.medical={...items.medical,count:baseStock.medical.count+1,
      get name(){return items.medical.name},get info(){return items.medical.info}}
    stock.cannibal=items.cannibal
  }
  if(wong)stock.wine=items.wine
  return {get title(){return t(zh,en)},order,min:4,stock,routes:expansionRoutes(order)}
}
export const formats = {
  base: { get title(){return t('基础版','Base game')}, order:crew, min:4, stock:baseStock, routes:navigation },
  cannibal: variant('食人族','Cannibals',true,false),
  courage: variant('借酒壮胆','Liquid Courage',false,true),
  both: variant('双扩展','Both expansions',true,true)
}

export function formatFor(id = 'base') {
  if (typeof id === 'string' && Object.hasOwn(formats, id)) return formats[id]
}

export function rangeLabel(format, divider = ' — ') {
  const max = format.order.length
  return format.min === max ? String(max) : format.min + divider + max
}

export function countCards({stock, routes, order}) {
  return order.length * 4 + routes.length + Object.values(stock).reduce((n, c) => n + c.count, 0)
}
