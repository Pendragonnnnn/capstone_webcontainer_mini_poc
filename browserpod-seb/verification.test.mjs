import test from 'node:test'
import assert from 'node:assert/strict'
import {createHash,randomBytes} from 'node:crypto'
import {spawn} from 'node:child_process'
import {once} from 'node:events'

const origin = 'http://127.0.0.1:8787'
const random = ()=>randomBytes(32).toString('hex')
const hash = (url,key)=>createHash('sha256').update(url+key).digest('hex')

for (const mode of ['headers','js']) test(mode,async()=>{
  const bek = random(), ck = random()
  const child = spawn(process.execPath,['server.mjs'],{
    cwd:new URL('.',import.meta.url),env:{...process.env,MODE:mode,SEB_BEK:bek,SEB_CK:ck,ORIGIN:origin,BIND:'127.0.0.1'}
  })
  try {
    await once(child.stdout,'data')
    for (const scenario of ['valid','wrong BEK','wrong CK','missing','different URL']) {
      const {url} = await fetch(origin)
      const page = scenario==='different URL' ? origin : url
      const evidence = {bek:hash(page,scenario==='wrong BEK'?random():bek),ck:hash(page,scenario==='wrong CK'?random():ck)}
      const headers = {origin,'Content-Type':'application/json'}
      let body = '{}'
      if (scenario!=='missing') {
        if (mode==='js') body = JSON.stringify(evidence)
        else {
          headers['X-SafeExamBrowser-RequestHash']=evidence.bek
          headers['X-SafeExamBrowser-ConfigKeyHash']=evidence.ck
        }
      }
      const options = {method:'POST',headers,body}
      assert.equal((await fetch(url,options)).status,scenario==='valid'?200:403,scenario)
      assert.equal((await fetch(url,options)).status,404,'single use')
    }
  } finally {
    child.kill()
    await once(child,'exit')
  }
})
