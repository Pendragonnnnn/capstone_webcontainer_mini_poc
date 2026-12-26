import http from 'node:http'
import https from 'node:https'
import { readFileSync } from 'node:fs'
import { randomUUID } from 'node:crypto'
import { verify } from './verify.mjs'

const env = process.env
const mode = env.MODE || 'none'
if (!['none','headers','js'].includes(mode)) throw Error('Invalid MODE')
const origin = new URL(env.ORIGIN || 'http://127.0.0.1:8787')
const tls = origin.protocol === 'https:'
if (!tls && origin.origin !== 'http://127.0.0.1:8787') throw Error('Use HTTPS outside loopback')
const keys = { bek: env.SEB_BEK, ck: env.SEB_CK }
const pending = new Map()
const assets = new Map(['index.html','app.js','style.css','sw.js'].map(name =>
  ['/' + name, readFileSync(new URL(name, import.meta.url))]))
// Keep the fixture on the existing allowlisted app.js route.
const files = ['index.html','main.js','style.css','pricing.js','package.json','dev.cjs','watch.cjs']
const project = Object.fromEntries(files.map(name => [
  name, readFileSync(new URL('ticket-app/' + name,import.meta.url),'utf8')
]))
assets.set('/app.js', 'const ticketFiles = ' + JSON.stringify(project) + ';\n' +
  readFileSync(new URL('frontend.js',import.meta.url),'utf8') + '\n' + assets.get('/app.js'))

async function handle(req, res) {
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin')
  res.setHeader('Cross-Origin-Embedder-Policy', 'require-corp')
  res.setHeader('Cache-Control', 'no-store')
  res.setHeader('Referrer-Policy', 'no-referrer')
  res.setHeader('X-Frame-Options', 'DENY')
  function send(code, data, type = 'text/plain') {
    res.writeHead(code, {'Content-Type': type + '; charset=utf-8'})
    res.end(data)
  }
  if (req.headers.host !== origin.host) return send(400,'Wrong host')
  const path = req.url
  if (path === '/' && req.method === 'GET') {
    for (const [id, expires] of pending) if (expires <= Date.now()) pending.delete(id)
    if (pending.size >= 1000) return send(429,'Try again later')
    const id = randomUUID()
    pending.set(id, Date.now() + 300000)
    res.setHeader('Location','/run/' + id)
    return send(302,'')
  }
  if (path.startsWith('/run/') && pending.get(path.slice(5)) > Date.now()) {
    if (req.method === 'GET') {
      return send(200,assets.get('/index.html').toString().replace('MODE',mode),'text/html')
    }
    if (req.method === 'POST' && req.headers.origin === origin.origin &&
        req.headers['content-type'] === 'application/json') {
      pending.delete(path.slice(5))
      let body = ''
      for await (const part of req) {
        body += part
        if (body.length > 512) return send(413,'Too large')
      }
      if (mode === 'none') return send(200,'Baseline')
      const evidence = mode === 'headers' ? {
        bek: req.headers['x-safeexambrowser-requesthash'],
        ck: req.headers['x-safeexambrowser-configkeyhash']
      } : JSON.parse(body) || {}
      const result = verify(origin.origin + path, evidence, keys)
      return send(result === 'Verified' ? 200 : 403, result)
    }
  }
  if (req.method === 'GET' && assets.has(path) && path !== '/index.html')
    return send(200,assets.get(path),path.endsWith('.css') ? 'text/css' : 'text/javascript')
  send(404,'Expired or invalid path. Reopen the start URL.')
}
const server = tls ? https.createServer({key:readFileSync(env.TLS_KEY), cert:readFileSync(env.TLS_CERT)}) : http.createServer()
server.on('request',(req,res)=>handle(req,res).catch(()=>res.writeHead(400).end()))
server.listen(Number(origin.port || 443),env.BIND || '127.0.0.1',()=>console.log(origin.href,mode))
