import { createHash, timingSafeEqual } from 'node:crypto'
import { createReadStream, statSync } from 'node:fs'
import { createServer } from 'node:http'
import { pipeline } from 'node:stream/promises'
const digest = process.env.BACKUP_TOKEN_SHA256 || ''
if (!/^[a-f0-9]{64}$/.test(digest)) throw Error('Missing strong token digest')
const expected = Buffer.from(digest, 'hex')
const source = '/snapshot.aes256gcm'
const size = statSync(source).size
if (size === 0) throw Error('Empty backup')
let used = false
const server = createServer(async (req, res) => {
  res.setHeader('Cache-Control', 'private, no-store')
  const m = /^Bearer ([a-f0-9]{64})$/.exec(req.headers.authorization || '')
  const auth = m && timingSafeEqual(expected, createHash('sha256').update(m[1]).digest())
  if (used || !auth || req.method !== 'GET' || req.url !== '/_migration/encrypted-snapshot') {
    res.writeHead(404).end()
    return
  }
  used = true
  res.writeHead(200, { 'Content-Type': 'application/octet-stream', 'Content-Length': size, 'X-Content-Type-Options': 'nosniff' })
  try { await pipeline(createReadStream(source), res) } catch { res.destroy() }
  finally { server.close(() => process.exit(0)); setTimeout(() => process.exit(0), 2000).unref() }
})
server.requestTimeout = 30_000
server.headersTimeout = 10_000
server.listen(8080, '0.0.0.0')
setTimeout(() => process.exit(0), 240_000).unref()
