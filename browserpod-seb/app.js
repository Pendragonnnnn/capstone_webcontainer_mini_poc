const el = selector => document.querySelector(selector)
const mode = document.body.dataset.mode
const info = [navigator.userAgent, navigator.platform, window.SafeExamBrowser?.version || 'No SEB version', mode]
el('#info').textContent = info.join(' · ')
const results = {}
const violations = []
window.addEventListener('securitypolicyviolation',event=>{
  violations.push(event.effectiveDirective + ' ' + event.blockedURI.split('?')[0])
})
const phase = el('#phase')
const frame = el('iframe')
const rows = {}
const tests = ['SEB verification','Initialize','Hello World','Virtual files','Multiple files','Dependency','HTTP server','Interactive preview','stdout + stderr','File update','Restart']
let edgeKey = ''
let network = 'local snapshot'
let sdk, pod, terminal, output, portal, serverError

function render(name, status = 'Not tested', ms = null, details = '') {
  results[name] = {status, ms, details}
  if (!rows[name]) {
    const row = document.createElement('div')
    row.className = 'row'
    row.innerHTML = '<b></b><span></span><small></small><pre></pre>'
    row.firstChild.textContent = name
    el(tests.includes(name) || frontendTests.includes(name) ? '#tests' : '#caps').append(row)
    rows[name] = row
  }
  const [,badge,time,note] = rows[name].children
  badge.textContent = status
  badge.className = status === 'Supported' ? 'ok' : status === 'Not tested' ? '' : 'bad'
  time.textContent = ms === null ? '' : ms + ' ms'
  note.textContent = details
  note.hidden = !details
  el('textarea').value = JSON.stringify({info,network,violations,results},null,2)
}

function check(ok, message) {
  if (!ok) throw Error(message)
}
function limit(task, ms) {
  let timer
  const timeout = new Promise((_,reject) => {
    timer = setTimeout(()=>reject(Error('Timeout after ' + ms + ' ms')),ms)
  })
  return Promise.race([task,timeout]).finally(()=>clearTimeout(timer))
}
async function test(name, available, fn, ms = 6000) {
  phase.textContent = name
  if (!el('#progress').hidden) el('#progress').textContent = 'Running · ' + name
  if (!available) {
    render(name,'Not supported')
    return false
  }
  const start = performance.now()
  try {
    const detail = await limit(Promise.resolve().then(fn),ms)
    render(name,'Supported',Math.round(performance.now()-start),detail || '')
    return true
  } catch (error) {
    let reason = String(error?.stack || error)
    if (edgeKey) reason = reason.replaceAll(edgeKey,'[redacted]')
    render(name,'Available but execution failed',Math.round(performance.now()-start),reason)
    return false
  }
}
function workerProbe() {
  const url = URL.createObjectURL(new Blob(['onmessage=e=>postMessage(e.data+1)'],{type:'text/javascript'}))
  let worker
  return limit(new Promise((resolve,reject)=>{
    worker = new Worker(url)
    worker.onerror = e=>reject(Error(e.message))
    worker.onmessage = e=>e.data === 42 ? resolve() : reject(Error('Wrong reply'))
    worker.postMessage(41)
  }),4000).finally(()=>{worker?.terminate();URL.revokeObjectURL(url)})
}
function database() {
  return new Promise((resolve,reject)=>{
    const name = 'probe-' + Date.now()
    const req = indexedDB.open(name,1)
    req.onupgradeneeded = ()=>req.result.createObjectStore('probe')
    req.onerror = ()=>reject(req.error)
    req.onsuccess = ()=>{
      const db = req.result
      const tx = db.transaction('probe','readwrite')
      const store = tx.objectStore('probe')
      store.put('yes',1)
      const read = store.get(1)
      tx.onabort = ()=>reject(tx.error)
      tx.oncomplete = ()=>{
        db.close()
        indexedDB.deleteDatabase(name)
        if (read.result === 'yes') resolve()
        else reject(Error('Bad database read'))
      }
    }
  })
}
function preview(html, version, url) {
  let receive
  return limit(new Promise(resolve=>{
    receive = event=>{
      if (event.source === frame.contentWindow && event.data === 'clicked-' + version) resolve()
    }
    window.addEventListener('message',receive)
    frame.hidden = false
    if (url) {
      frame.removeAttribute('srcdoc')
      frame.src = new URL('/?v='+version,url).href
    } else frame.srcdoc = html
  }),20000).finally(()=>window.removeEventListener('message',receive))
}
function page(version) {
  return '<!doctype html><button>Preview '+version+'</button><script>const b=document.querySelector("button");b.onclick=()=>{b.textContent="Clicked '+version+'";parent.postMessage("clicked-'+version+'","*")};b.click()</script>'
}
function probeResizableMemory() {
  const memory = new WebAssembly.Memory({initial:1,maximum:2,shared:true})
  const buffer = memory.toResizableBuffer()
  memory.grow(1)
  check(buffer.byteLength === 131072,'Shared Wasm buffer did not grow')
}

const memoryProbe = 'WebAssembly.Memory.toResizableBuffer'
async function capabilities() {
  const wasm = window.WebAssembly
  const bytes = [0,97,115,109,1,0,0,0]
  const shared = window.SharedArrayBuffer
  const atomic = window.Atomics
  await test('Secure context',window.isSecureContext,()=>{})
  await test('Cross-origin isolation',window.crossOriginIsolated,()=>{})
  await test('WebAssembly',wasm,async()=>{await wasm.instantiate(new Uint8Array(bytes))})
  await test('Wasm threads',wasm && shared,async()=>{
    const memory = new wasm.Memory({initial:1,maximum:2,shared:true})
    check(memory.buffer instanceof shared,'Memory not shared')
    await wasm.instantiate(new Uint8Array([...bytes,1,4,1,96,0,0,3,2,1,0,5,4,1,3,1,2,10,11,1,9,0,65,0,254,16,2,0,26,11]))
  })
  await test('Wasm SIMD',wasm,async()=>{
    await wasm.instantiate(new Uint8Array([...bytes,1,4,1,96,0,0,3,2,1,0,10,9,1,7,0,65,0,253,15,26,11]))
  })
  await test('SharedArrayBuffer',shared,()=>{new shared(4)})
  await test(memoryProbe,shared && wasm?.Memory?.prototype.toResizableBuffer,probeResizableMemory)
  await test('Atomics',atomic && shared,()=>{
    const data = new Int32Array(new shared(4))
    atomic.add(data,0,1)
    check(atomic.load(data,0)===1,'Unexpected value')
  })
  await test('Atomics.waitAsync',atomic?.waitAsync && shared,async()=>{
    const data = new Int32Array(new shared(4))
    const pending = atomic.waitAsync(data,0,0,1500)
    atomic.notify(data,0)
    check(await pending.value === 'ok','Wakeup failed')
  })
  await test('Web Worker',window.Worker,workerProbe)
  await test('Service Worker','serviceWorker' in navigator,async()=>{
    const reg = await navigator.serviceWorker.register('/sw.js',{scope:'/probe/'})
    await reg.unregister()
  })
  await test('IndexedDB','indexedDB' in window,database)
  await test('OPFS',navigator.storage?.getDirectory,async()=>{await navigator.storage.getDirectory()})
  for (const type of ['localStorage','sessionStorage']) await test(type,type in window,()=>{
    const storage = window[type]
    storage.setItem('aegis-probe','ok')
    check(storage.getItem('aegis-probe')==='ok','Read failed')
    storage.removeItem('aegis-probe')
  })
  await test('WebSocket',window.WebSocket,()=> 'API present only. No echo endpoint.')
  await test('Sandboxed iframe','srcdoc' in frame,()=>preview(page(0),0))
  frame.hidden = true
  await test('COOP / COEP',window.fetch,async()=>{
    const {headers} = await fetch('/style.css')
    const policies = ['Opener','Embedder'].map(k=>headers.get('Cross-Origin-'+k+'-Policy'))
    check(policies.join() === 'same-origin,require-corp',policies.join())
    return policies.join(' / ')
  })
}
async function verify() {
  let security = window.SafeExamBrowser?.security
  if (mode === 'js' && security?.updateKeys && !(security.browserExamKey && security.configKey)) {
    await limit(new Promise(resolve=>security.updateKeys(()=>resolve())),4000)
    security = window.SafeExamBrowser.security
  }
  const body = mode === 'js' ? {bek:security?.browserExamKey,ck:security?.configKey} : {}
  const response = await fetch(location.pathname,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})
  const result = await response.text()
  check(response.ok,result)
  return result
}
async function boot() {
  if (!sdk) await loadSDK()
  const start = performance.now()
  const stages = []
  async function stage(name, fn) {
    phase.textContent = name
    const before = performance.now()
    const value = await limit(fn(), Math.max(1, 89000 - (before - start))).catch(error=>{
      throw Error(name + ' failed: ' + error.message)
    })
    stages.push(name + ' ' + Math.round(performance.now()-before) + ' ms')
    return value
  }
  const options = edgeKey ? {apiKey:edgeKey} : {
    network: await stage('Create fetch network',()=>sdk.createFetchNetwork({fetch:sdk.opinionatedFetch}))
  }
  pod = await stage('BrowserPod.boot',()=>sdk.boot(options))
  const decoder = new TextDecoder()
  terminal = await stage('Create terminal',()=>pod.createCustomTerminal({
    onOutput:bytes=>{output += decoder.decode(bytes.slice(),{stream:true})}
  }))
  if (edgeKey) pod.onPortal(event=>{if (Number(event.port)===3000) portal=event.url})
  return [network,...stages].join(' · ')
}
async function loadSDK() {
  sdk = (await import('https://rt.browserpod.io/5.0.0/browserpod.js')).BrowserPod
  check(sdk?.boot,'SDK missing boot method')
}
const dir = '/home/user/'
async function write(name,text) {
  const file = await pod.createFile(dir+name,'utf-8')
  try { await file.write(text) } finally {await file.close()}
}
async function run(args, marker, executable='node') {
  output = ''
  const code = await pod.run(executable,args,{terminal,echo:false})
  check(code===0 && output.includes(marker), 'Exit '+code+' / '+output.slice(-1500))
  return output.trim().slice(-500)
}
const request = "require('http').get('http://127.0.0.1:3000/',r=>r.pipe(process.stdout))"
async function show(version) {
  const html = await run(['-e',request],'Preview '+version)
  if (edgeKey) check(portal,'No Edge Portal received')
  await preview(html,version,portal)
  return network+' · simulated click acknowledged, version '+version
}
async function exercise(frontend) {
  const step = (i,fn)=>test(tests[i],true,fn,90000)
  if (!await test('Dynamic SDK import',true,loadSDK,45000)) return
  if (results[memoryProbe].status !== 'Supported') {
    render('Initialize','Not supported',0,'Boot skipped. BrowserPod 5 requires working shared WebAssembly.Memory.toResizableBuffer(). Check the embedded browser version.')
    return
  }
  if (!await step(1,boot)) return
  if (frontend) return runFrontend()
  await step(2,()=>run(['-e','console.log("Hello World")'],'Hello World'))
  await step(3,async()=>{
    await write('value.cjs','module.exports=42')
    const file = await pod.openFile(dir+'value.cjs','utf-8')
    try {check(await file.read(100)==='module.exports=42','Read mismatch')} finally {await file.close()}
  })
  await step(4,async()=>{
    await write('main.cjs',"console.log('result='+require('./value.cjs'))")
    return run(['main.cjs'],'result=42')
  })
  await step(5,async()=>{
    await write('package.json','{"name":"probe","version":"1.0.0"}')
    await run(['install','--ignore-scripts','--no-audit','--no-fund','--fetch-retries=0','is-number@7.0.0'],'','npm')
    return run(['-e',"console.log(require('is-number')(42))"],'true')
  })
  const started = await step(6,async()=>{
    await write('index.html',page(1))
    await write('server.cjs',`require('http').createServer((req,res)=>{
      res.setHeader('Content-Type','text/html')
      res.setHeader('Cross-Origin-Embedder-Policy','require-corp')
      res.setHeader('Cross-Origin-Resource-Policy','cross-origin')
      res.end(require('fs').readFileSync('index.html'))
    }).listen(3000,'0.0.0.0',()=>console.log('listening'))`)
    let log = ''
    const consoleStream = await pod.createCustomTerminal({onOutput:b=>{log+=new TextDecoder().decode(b.slice())}})
    Promise.resolve(pod.run('node',['server.cjs'],{terminal:consoleStream})).then(
      code=>{serverError='Exit '+code},error=>{serverError=String(error)})
    for (let i=0;i<300 && !serverError && (!log.includes('listening') || (edgeKey && !portal));i++)
      await new Promise(resolve=>setTimeout(resolve,100))
    check(!serverError && log.includes('listening'),(serverError || 'Server timeout')+' '+log)
    await run(['-e',request],'Preview 1')
    return 'HTTP GET from guest succeeded'
  })
  if (started) await step(7,()=>show(1))
  await step(8,async()=>{
    const log = await run(['-e',"console.log('OUT_42');console.error('ERR_42')"],'OUT_42')
    check(log.includes('ERR_42'),'Missing stderr')
    return log
  })
  if (started) await step(9,async()=>{
    await write('index.html',page(2))
    return show(2)
  })
  try {
    sessionStorage.setItem('restart',JSON.stringify({results,network,violations,start:Date.now(),mode}))
    location.replace('/')
    return true
  } catch (error) {render('Restart','Available but execution failed',0,String(error))}
}
async function main() {
  const suite = el('#suite')
  suite.onchange = () => {
    const frontend = suite.value === 'frontend'
    el('#go').textContent = frontend ? 'Run calculator test' : 'Run tests'
    el('#baseline').hidden = frontend
    el('#hint').hidden = !frontend
    for (const name of [...tests.slice(2),...frontendTests]) {
      rows[name]?.remove()
      delete rows[name]
      delete results[name]
    }
    for (const name of frontend ? frontendTests : tests.slice(2)) render(name)
  }
  tests.slice(0,2).forEach(name=>render(name))
  suite.onchange()
  render('Dynamic SDK import')
  let previous
  try {
    previous = JSON.parse(sessionStorage.getItem('restart'))
    sessionStorage.removeItem('restart')
  } catch { /* Storage probes report restricted browser storage. */ }
  if (previous?.mode===mode && Date.now()-previous.start<120000) {
    suite.value = 'baseline'
    suite.onchange()
    suite.disabled = true
    network = previous.network
    violations.push(...previous.violations)
    for (const [name,r] of Object.entries(previous.results)) render(name,r.status,r.ms,r.details)
    await test('Restart',true,async()=>{
      await verify()
      await boot()
      await run(['-e',"console.log('fresh')"],'fresh')
      return 'Fresh keyless boot after navigation, including reload: '+(Date.now()-previous.start)+' ms'
    },90000)
    phase.textContent = 'Complete'
    return
  }
  await capabilities()
  phase.textContent = 'Ready'
  el('#go').disabled = false
  el('#go').onclick = async()=>{
    el('#go').disabled = true
    suite.disabled = true
    const frontend = suite.value === 'frontend'
    edgeKey = frontend ? '' : el('#edge').value.trim()
    if (frontend) network = 'Frontend · guest HTTP polling'
    el('#edge').value = ''
    if (edgeKey) network = 'Edge Portal'
    const progress = el('#progress')
    progress.hidden = false
    if (!await test(tests[0],true,verify)) {
      phase.textContent='Verification blocked'
      progress.textContent = 'Verification blocked. See the SEB verification result below.'
      return
    }
    if (await exercise(frontend)) return
    if (frontend) {
      const failed = ['Dynamic SDK import', tests[1], ...frontendTests].find(name=>results[name].status !== 'Supported')
      if (failed) {
        phase.textContent = 'Stopped at ' + failed
        progress.textContent = phase.textContent + ' · ' + (results[failed].details.split('\n')[0] || results[failed].status)
        progress.scrollIntoView({block:'center'})
        return
      }
      progress.textContent = 'Calculator ready · Click +, then Edit pricing.js, then −.'
      frame.scrollIntoView({block:'center'})
    } else progress.hidden = true
    phase.textContent='Complete'
  }
}
main().catch(error=>{phase.textContent=String(error)})
