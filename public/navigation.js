// Overboard, thirsty, bird delta, rowing thirst, fighting thirst.
// L = Lady, S = Sir, C = Captain, M = Mate, F = Frenchy, K = Kid.
export const navigation = [
  ['C','S',0,1,1],
  ['K','SCMFK',1,1,1],
  ['L','LSCMFK',-1,1,0],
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
