const frontendTests = ['Project files','npm install','Dev server','Live preview','Ticket interaction','Hot price update','Interaction after update','Visible controls']

async function runFrontend() {
  const [files,install,server,live,click,update,again] = frontendTests
  if (!await test(files,true,async()=>{
    for (const [name,contents] of Object.entries(ticketFiles)) await write(name,contents)
    return Object.keys(ticketFiles).join(', ')
  },15000)) return
  if (!await test(install,true,async()=>{
    await run(['install','--ignore-scripts','--no-audit','--no-fund','--fetch-retries=0','--update-notifier=false'],'','npm')
    return run(['-e',"console.log('is-number@'+require('is-number/package.json').version)"],'is-number@7.0.0')
  },120000)) return

  let state, failure, initialDocument
  // Keep the calculator separate from the hidden sandbox probe.
  const frame = document.createElement('iframe')
  frame.title = 'Workshop ticket calculator'
  frame.sandbox = 'allow-scripts'
  frame.className = 'live'
  const feedback = el('#feedback')
  const edit = el('#edit')
  function fail(error) {
    failure = String(error)
    feedback.textContent = failure
    edit.disabled = true
  }
  async function waitFor(predicate,timeout=15000) {
    const deadline = performance.now()+timeout
    while (!predicate()) {
      if (failure) throw Error(failure)
      check(performance.now()<deadline,'Timed out waiting for preview or server signal')
      await new Promise(resolve=>setTimeout(resolve,50))
    }
  }
  async function launch(command,args,onLine) {
    const decoder = new TextDecoder()
    let partial = '', tail = ''
    const stream = await pod.createCustomTerminal({cols:200,rows:30,onOutput:bytes=>{
      partial += decoder.decode(bytes.slice(),{stream:true})
      const lines = partial.split('\n')
      partial = lines.pop()
      for (const line of lines) {
        const clean = line.trim()
        tail = (tail + clean + '\n').slice(-600)
        try { onLine(clean) } catch (error) { fail(error) }
      }
    }})
    Promise.resolve(pod.run(command,args,{terminal:stream,echo:false})).then(
      code=>fail(command+' exited with '+code+' '+tail),fail)
  }
  if (!await test(server,true,async()=>{
    let ready = false
    await launch('npm',['--offline','--update-notifier=false','run','dev'],line=>{if (line.includes('TICKETS_READY')) ready=true})
    await waitFor(()=>ready,45000)
    return 'npm run dev · guest 127.0.0.1:3000'
  },50000)) return

  window.addEventListener('message',event=>{
    if (event.source !== frame.contentWindow || event.data?.type !== 'tickets') return
    state = event.data
    if (initialDocument && state.instance !== initialDocument) fail('Preview reloaded')
  })
  function send(type,source) {
    frame.contentWindow.postMessage({type,source},'*')
  }
  function feed(line) {
    const match = /^(page|pricing):([a-zA-Z0-9+/=]+)$/.exec(line)
    if (!match) return
    const bytes = Uint8Array.from(atob(match[2]),c=>c.charCodeAt(0))
    const source = new TextDecoder().decode(bytes)
    if (match[1]==='page') {
      frame.srcdoc = source
      el('#calculator').replaceChildren(frame)
    } else send('pricing',source)
  }
  if (!await test(live,true,async()=>{
    await launch('node',['watch.cjs'],feed)
    await waitFor(()=>state?.price === 12 && state.count === 1 && state.total === '$12')
    initialDocument = state.instance
    return 'Guest HTTP page rendered · 1 ticket for $12'
  },20000)) return

  async function increment() {
    const {count,price} = state
    send('increment')
    await waitFor(()=>state.count === count+1,4000)
    check(state.instance===initialDocument && state.total==='$'+(count+1)*price,'Unexpected document or total')
    return state.count + ' tickets · ' + state.total
  }
  async function changePrice() {
    const {count,price} = state
    const next = price === 12 ? 18 : 12
    await write('pricing.js','setPrice('+next+')')
    await waitFor(()=>state.price===next,10000)
    check(state.instance===initialDocument && state.count===count && state.total==='$'+count*next,
      'Document, quantity or displayed total changed unexpectedly')
    return 'Same document · '+count+' tickets · $'+price+' → $'+next+' each · total '+state.total
  }
  if (!await test(click,true,increment)) return
  if (!await test(update,true,changePrice,13000)) return
  if (!await test(again,true,increment)) return
  if (!await test('Visible controls',true,async()=>{
    frame.scrollIntoView({block:'center'})
    await waitFor(()=>{
      if (state.controlsReady) return true
      send('check-controls')
      return false
    },5000)
    return 'Both quantity buttons have visible, clickable centers'
  },6000)) return

  edit.hidden = false
  edit.onclick = async()=>{
    edit.disabled = true
    feedback.textContent = 'Waiting for pricing.js…'
    try {
      feedback.textContent = await changePrice()
      edit.disabled = false
    } catch(error) { fail(error) }
  }
}
