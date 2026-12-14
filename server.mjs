import { createServer } from 'node:http'
import { readFileSync } from 'node:fs'
import { request, rooms, TTL } from './table.mjs'

const files = new Map(Object.entries({
  '/':'text/html', '/style.css':'text/css', '/app.js':'text/javascript','/data.js':'text/javascript',
  '/receipts.js':'text/javascript',
  '/motion.css':'text/css', '/effects.js':'text/javascript', '/sound.js':'text/javascript', '/voyage.js':'text/javascript',
  '/formats.js':'text/javascript', '/navigation.js':'text/javascript', '/guide.js':'text/javascript','/illustrations.js':'text/javascript','/cast.webp':'image/webp',
  '/album.html':'text/html','/album.css':'text/css','/album.js':'text/javascript','/passengers.webp':'image/webp',
  '/mark.svg':'image/svg+xml','/compass.svg':'image/svg+xml',
  '/fast-sea.webp':'image/webp','/fast-cast.webp':'image/webp','/fast-portraits.webp':'image/webp',
  '/fast-supplies.webp':'image/webp','/fast-passengers.webp':'image/webp',
  '/sea.webp':'image/webp','/supplies.webp':'image/webp','/portraits.webp':'image/webp'
}).map(([url,type])=>[url,{type,bytes:readFileSync(new URL('./public'+(url==='/'?'/index.html':url),import.meta.url))}]))
const rates = new Map()
setInterval(()=>{
  const now=Date.now()
  for (const [code,room] of rooms) if(now-room.changed > TTL) rooms.delete(code)
  for (const [key,bucket] of rates) if(now >= bucket.until) rates.delete(key)
},30000).unref()
function allow(key,max){
  if(!rates.has(key)||rates.get(key).until<=Date.now()) rates.set(key,{used:0,until:Date.now()+60000})
  return ++rates.get(key).used <= max
}
const app=createServer(async (req,res)=>{
  res.setHeader('X-Content-Type-Options','nosniff')
  res.setHeader('Referrer-Policy','no-referrer')
  res.setHeader('Content-Security-Policy',"default-src 'self'; base-uri 'none'; object-src 'none'; frame-ancestors 'none'; form-action 'self'")
  res.setHeader('Cache-Control','no-store')
  const url=req.url.split('?')[0]
  const json=(data,n=200)=>res.writeHead(n,{'Content-Type':'application/json; charset=utf-8'}).end(JSON.stringify(data))
  if(['HEAD','GET'].includes(req.method)){
    if(url==='/health') return json({ok:true,service:'lifeboat',version:4})
    const file=files.get(url)
    if(file?.type.startsWith('image/'))res.setHeader('Cache-Control','public, max-age=3600')
    if(file) return res.writeHead(200,{'Content-Type':file.type.startsWith('text/')?file.type+'; charset=utf-8':file.type}).end(file.bytes)
  }
  if(url!=='/game'||req.method!=='POST') return json({error:'无此路径'},404)
  try {
    if(req.headers['content-type']?.split(';')[0]!=='application/json' ||
       req.headers['sec-fetch-site']==='cross-site' ||
       (req.headers.origin && new URL(req.headers.origin).host!==req.headers.host)) return json({error:'请在本网站内操作'},403)
    const ip=process.env.TRUST_PROXY==='1'?req.headers['x-real-ip']:req.socket.remoteAddress
    if(!allow(ip,1000)) return json({error:'请稍后再试'},429)
    let body=''
    req.setEncoding('utf8')
    for await (const chunk of req) {
      body+=chunk
      if(body.length>32768) return json({error:'请求过长'},413)
    }
    const b=JSON.parse(body)
    if(b?.op==='create'&&!allow('create:'+ip,12)) return json({error:'创建频繁，请稍后再试'},429)
    const token=req.headers.authorization?.replace(/^Bearer /,'')
    json(request(b, token))
  } catch(e){
    json({error:e.status?e.message:'请求格式错误'},e.status||400)
  }
})
app.requestTimeout=15000
app.listen(Number(process.env.PORT||18767),process.env.HOST||'127.0.0.1',()=>{
  console.log('Lifeboat running on port '+app.address().port)
})
