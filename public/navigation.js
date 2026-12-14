// Overboard, thirsty, bird delta, rowing thirst, fighting thirst.
// L = Lady, S = Sir, C = Captain, M = Mate, F = Frenchy, K = Kid.
export const navigation = [
  ['C','S',0,1,1],
  ['K','SCMFK',1,1,1],
  ['L','LSCMF',-1,1,0],
  ['M','CF',0,1,1],
  ['S','CMF',0,1,1],
  ['F','SCMF',0,1,1],
  ['K','LCMF',0,0,0],
  ['S','LC',0,0,1],
  ['K','CMFK',0,0,1],
  ['S','CK',1,1,0],
  ['F','LCM',0,0,1],
  ['F','CMK',0,1,0],
  ['K','LSCMF',0,1,0],
  ['M','CM',0,1,0],
  ['C','M',1,0,1],
  ['M','K',1,0,1],
  ['F','SCM',1,0,0],
  ['S','SC',0,0,0],
  ['M','L',0,0,0],
  ['C','F',0,0,0],
  ['C','C',0,0,0],
  ['','',1,0,0],
  ['LSCMFK','LSCMFK',0,0,1],
  ['LSCMFK','LSCMFK',1,1,1]
].map(([over,thirst,bird,row,fight],i)=>({id:i+1,over,thirst,bird,row:!!row,fight:!!fight}))

// The Chinese reference prints #03 as "everyone except the Kid". Apply
// this and the two universal effects to the entire selected crew. DECK.md
// records the printed example used for each new card.
export function expansionRoutes(order){
  const all=order.join('')
  const extend=list=>list==='LSCMFK'?all:list
  const routes=navigation.map(n=>({...n,over:extend(n.over),thirst:n.id===3?all.replace('K',''):extend(n.thirst)}))
  function add(over,thirst,bird,row,fight,extra={}){
    routes.push({id:routes.length+1,over,thirst,bird,row,fight,...extra})
  }
  if(order.includes('D')){
    add('D','SF',0,false,false)
    add('D','CD',0,true,false)
    add('D','CM',1,true,true)
    add('D','MD',0,false,true)
  }
  if(order.includes('W')){
    add('',order.filter(k=>!'LSM'.includes(k)).join(''),0,false,true,{drinkers:true})
    add('W','LSMF',0,false,false)
    add('W',order.filter(k=>'CMFD'.includes(k)).join(''),1,true,false)
  }
  return routes
}
