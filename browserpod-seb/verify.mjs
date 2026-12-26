import { createHash, timingSafeEqual } from 'node:crypto'

const hex = /^[0-9a-f]{64}$/i

export function verify(url, evidence, keys) {
  const page = new URL(url)
  page.hash = ''
  for (const field of ['bek', 'ck']) {
    const key = keys[field]
    const value = evidence[field]
    if (!hex.test(key)) return 'Server keys missing or malformed'
    if (!value) return 'Missing ' + field
    if (typeof value !== 'string' || !hex.test(value)) return 'Malformed ' + field
    const digest = createHash('sha256').update(page.href + key.toLowerCase()).digest()
    if (!timingSafeEqual(digest, Buffer.from(value, 'hex'))) return 'Incorrect ' + field
  }
  return 'Verified'
}
