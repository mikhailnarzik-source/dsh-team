#!/usr/bin/env node
/**
 * Мини-сервер для headless-стенда: Playwright MCP блокирует file://, поэтому
 * стенд отдаётся по http. Только чтение файлов внутри рабочей папки.
 *
 * Запуск: node tools/serve-stand.mjs [port]
 */
import { createServer } from 'node:http'
import { readFile, stat } from 'node:fs/promises'
import { dirname, extname, join, normalize, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

const WORKSPACE = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..')
const PORT = Number(process.argv[2] ?? 8137)
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
}

createServer(async (request, response) => {
  try {
    const pathname = decodeURIComponent(new URL(request.url, 'http://127.0.0.1').pathname)
    const target = normalize(join(WORKSPACE, pathname))
    if (!target.startsWith(WORKSPACE + sep)) {
      response.writeHead(403).end('forbidden')
      return
    }
    const info = await stat(target)
    if (!info.isFile()) {
      response.writeHead(404).end('not found')
      return
    }
    const body = await readFile(target)
    response.writeHead(200, { 'content-type': TYPES[extname(target).toLowerCase()] ?? 'application/octet-stream' })
    response.end(body)
  } catch {
    response.writeHead(404).end('not found')
  }
}).listen(PORT, '127.0.0.1', () => {
  console.log(`stand server: http://127.0.0.1:${PORT}/docs/screenshots/ideas/ideas-team-stand.html`)
})
