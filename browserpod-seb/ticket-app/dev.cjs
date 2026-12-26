const http = require('node:http')
const fs = require('node:fs')
const read = path => fs.readFileSync(path, 'utf8')

function buildPage() {
  const dependency = read(require.resolve('is-number'))
  const bundle = [
    'const isNumber = (() => { const module = {exports:{}};',
    dependency,
    'return module.exports })();',
    read('main.js'),
    read('pricing.js')
  ].join('\n')
  return read('index.html')
    .replace('/* styles */', () => read('style.css'))
    .replace('/* bundle */', () => bundle)
}

const server = http.createServer((req, res) => {
  res.setHeader('Cache-Control','no-store')
  if (req.url === '/') {
    res.setHeader('Content-Type','text/html')
    res.end(buildPage())
  } else if (req.url === '/pricing.js') {
    res.setHeader('Content-Type','text/javascript')
    res.end(read('pricing.js'))
  } else {
    res.writeHead(404).end()
  }
})
server.listen(3000,'127.0.0.1', () => console.log('TICKETS_READY'))
