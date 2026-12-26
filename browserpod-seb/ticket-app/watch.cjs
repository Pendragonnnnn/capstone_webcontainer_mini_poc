// The guest can reach its loopback server even without a public Portal.
const http = require('node:http')
async function read(path) {
  return new Promise((resolve,reject) => {
    const request = http.get('http://127.0.0.1:3000' + path, response => {
      let text = ''
      response.setEncoding('utf8')
      response.on('data',chunk => { text += chunk })
      response.on('end',() => {
        if (response.statusCode === 200) resolve(text)
        else reject(Error('GET ' + path + ' failed: ' + response.statusCode))
      })
      response.on('error',reject)
    })
    request.on('error',reject)
  })
}
function send(type,text) {
  const encoded = Buffer.from(text).toString('base64')
  console.log(type + ':' + encoded)
}
async function watch() {
  let previous = await read('/pricing.js')
  send('page',await read('/'))
  for (;;) {
    await new Promise(resolve => setTimeout(resolve,500))
    const current = await read('/pricing.js')
    if (current.trim() && current !== previous) {
      previous = current
      send('pricing',current)
    }
  }
}
watch().catch(error => { console.error(error.message); process.exitCode = 1 })
