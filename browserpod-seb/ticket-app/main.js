const amount = document.querySelector('#count')
const total = document.querySelector('#total')
const less = document.querySelector('#less')
const more = document.querySelector('#more')
const instance = crypto.randomUUID()
let price

function render() {
  const count = Number(amount.value)
  less.disabled = count <= 1
  document.querySelector('#rate').textContent = '$' + price + ' per ticket'
  total.textContent = '$' + count * price
  parent.postMessage({type:'tickets', instance, count, price, total:total.textContent}, '*')
}
function setPrice(value) {
  if (!isNumber(value) || value <= 0) throw Error('Invalid price')
  price = Number(value)
  render()
}
more.onclick = () => { amount.value = Number(amount.value) + 1; render() }
less.onclick = () => { amount.value = Number(amount.value) - 1; render() }

window.addEventListener('message', event => {
  if (event.source !== parent) return
  if (event.data.type === 'check-controls') {
    const controlsReady = [less,more].every(button=>{
      const box = button.getBoundingClientRect()
      return !button.disabled && box.width > 0 && box.height > 0 &&
        document.elementFromPoint(box.x + box.width/2,box.y + box.height/2) === button
    })
    parent.postMessage({type:'tickets', instance, count:Number(amount.value), price, total:total.textContent, controlsReady}, '*')
  }
  if (event.data.type === 'increment') more.click()
  if (event.data.type === 'pricing') {
    const script = document.createElement('script')
    script.textContent = event.data.source
    document.head.append(script)
    script.remove()
  }
})
