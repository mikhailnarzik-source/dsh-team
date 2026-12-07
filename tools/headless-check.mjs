#!/usr/bin/env node
/**
 * Headless-проверка стенда «Команды» через Chrome DevTools Protocol.
 *
 * Открывает стенд (tools/serve-stand.mjs), на ширинах 1280/1024/768/480
 * проверяет отсутствие горизонтального вылета, достижимость нижнего блока и
 * снимает скриншоты в docs/screenshots/ideas/. Без Playwright и npm-пакетов:
 * только Chrome + встроенный WebSocket Node 24.
 */
import { spawn } from 'node:child_process'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { fileURLToPath } from 'node:url'

const ROOT = fileURLToPath(new URL('..', import.meta.url))
const CHROME = process.env.CHROME_PATH || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'
const PORT = 9333
const BASE = 'http://127.0.0.1:8137/.publish/dsh-team/.stand/ideas-team-stand.html'
const SHOTS = join(ROOT, '.stand')

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

async function waitForChrome() {
  for (let attempt = 0; attempt < 60; attempt += 1) {
    try {
      const response = await fetch(`http://127.0.0.1:${PORT}/json/version`)
      if (response.ok) return
    } catch {
      // Chrome ещё стартует
    }
    await sleep(250)
  }
  throw new Error('Chrome не отдал DevTools за 15 секунд')
}

function connect(wsUrl) {
  const socket = new WebSocket(wsUrl)
  const pending = new Map()
  const events = []
  let nextId = 1
  socket.addEventListener('message', (event) => {
    const message = JSON.parse(String(event.data))
    if (message.id !== undefined) {
      const handler = pending.get(message.id)
      if (handler !== undefined) {
        pending.delete(message.id)
        if (message.error) handler.reject(new Error(message.error.message))
        else handler.resolve(message.result)
      }
    } else {
      events.push(message)
    }
  })
  const ready = new Promise((resolve, reject) => {
    socket.addEventListener('open', resolve)
    socket.addEventListener('error', reject)
  })
  const send = (method, params = {}) =>
    new Promise((resolve, reject) => {
      const id = nextId++
      pending.set(id, { resolve, reject })
      socket.send(JSON.stringify({ id, method, params }))
    })
  return { socket, ready, send, events }
}

const evaluateLayout = `(() => {
  const page = document.querySelector('.dsh-team-page')
  const viewport = { width: innerWidth, height: innerHeight }
  const overflow = []
  for (const element of document.querySelectorAll('body *')) {
    const rect = element.getBoundingClientRect()
    if (rect.width === 0 || rect.height === 0) continue
    if (rect.right > innerWidth + 1 || rect.left < -1) {
      overflow.push({ tag: element.tagName, cls: String(element.className).slice(0, 70), left: Math.round(rect.left), right: Math.round(rect.right) })
    }
  }
  const docOverflow = document.documentElement.scrollWidth - innerWidth
  const pageOverflow = page ? page.scrollWidth - page.clientWidth : null
  let bottomReachable = null
  let lastBottom = null
  let pageBottom = null
  if (page) {
    page.scrollTop = page.scrollHeight
    const last = page.lastElementChild
    const lastRect = last.getBoundingClientRect()
    const pageRect = page.getBoundingClientRect()
    bottomReachable = lastRect.top < pageRect.bottom && lastRect.bottom <= pageRect.bottom + 2
    lastBottom = Math.round(lastRect.bottom)
    pageBottom = Math.round(pageRect.bottom)
    page.scrollTop = 0
  }
  const layout = document.querySelector('.dsh-team-layout')
  const experiment = (() => {
    const side = document.querySelector('.dsh-team-side')
    const card = side.firstElementChild
    const width = () => Math.round(card.getBoundingClientRect().width)
    const results = { base: width() }
    const saved = { wrap: side.style.flexWrap, flex: card.style.flex, align: side.style.alignItems, width: card.style.width }
    side.style.flexWrap = 'nowrap'
    results.nowrap = width()
    side.style.flexWrap = saved.wrap
    card.style.flex = '0 0 auto'
    results.flexAuto = width()
    card.style.flex = saved.flex
    side.style.alignItems = 'flex-start'
    results.alignStart = width()
    side.style.alignItems = saved.align
    card.style.width = '100%'
    results.width100 = width()
    card.style.width = saved.width
    return results
  })()
  return {
    experiment,
    viewport,
    media900: window.matchMedia('(max-width:900px)').matches,
    media480: window.matchMedia('(max-width:480px)').matches,
    layoutColumns: layout ? getComputedStyle(layout).gridTemplateColumns : null,
    sideDirection: getComputedStyle(document.querySelector('.dsh-team-side')).flexDirection,
    docOverflow,
    pageOverflow,
    bodyScrollWidth: document.body.scrollWidth,
    overflowCount: overflow.length,
    overflow: overflow.slice(0, 8),
    rects: {
      page: page ? { left: Math.round(page.getBoundingClientRect().left), width: Math.round(page.getBoundingClientRect().width), scrollWidth: page.scrollWidth, clientWidth: page.clientWidth } : null,
      layout: layout ? { width: Math.round(layout.getBoundingClientRect().width), scrollWidth: layout.scrollWidth, clientWidth: layout.clientWidth } : null,
      side: { width: Math.round(document.querySelector('.dsh-team-side').getBoundingClientRect().width), scrollWidth: document.querySelector('.dsh-team-side').scrollWidth },
      main: { width: Math.round(document.querySelector('.dsh-team-main').getBoundingClientRect().width), scrollWidth: document.querySelector('.dsh-team-main').scrollWidth },
      cards: Array.from(document.querySelectorAll('.dsh-team-card')).map((card) => {
        const rect = card.getBoundingClientRect()
        return { title: String(card.querySelector('.dsh-team-card-title')?.textContent).slice(0, 24), left: Math.round(rect.left), width: Math.round(rect.width), scrollWidth: card.scrollWidth }
      }),
      sideStyle: (() => {
        const side = document.querySelector('.dsh-team-side')
        const style = getComputedStyle(side)
        const card = side.firstElementChild
        const cardStyle = getComputedStyle(card)
        return {
          side: { display: style.display, flexDirection: style.flexDirection, flexWrap: style.flexWrap, alignItems: style.alignItems, height: style.height, width: style.width },
          card: { flex: cardStyle.flex, alignSelf: cardStyle.alignSelf, minWidth: cardStyle.minWidth, width: cardStyle.width, height: cardStyle.height, boxSizing: cardStyle.boxSizing },
        }
      })(),
      widest: Array.from(document.querySelectorAll('body *'))
        .map((el) => ({ el, diff: el.scrollWidth - el.clientWidth }))
        .filter((item) => item.diff > 2)
        .sort((a, b) => b.diff - a.diff)
        .slice(0, 6)
        .map((item) => ({ cls: String(item.el.className).slice(0, 60) || item.el.tagName, diff: item.diff, clientWidth: item.el.clientWidth })),
    },
    bottomReachable,
    lastBottom,
    pageBottom,
    pageScrollHeight: page ? page.scrollHeight : null,
    pageClientHeight: page ? page.clientHeight : null,
  }
})()`

const scratch = await mkdtemp(join(tmpdir(), 'dsh-team-stand-'))
const chrome = spawn(
  CHROME,
  [
    '--headless=new',
    `--remote-debugging-port=${PORT}`,
    `--user-data-dir=${scratch}`,
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-gpu',
    '--disable-extensions',
    '--hide-scrollbars',
    'about:blank',
  ],
  { stdio: 'ignore' },
)

const report = { checks: [], screenshots: [] }
try {
  await waitForChrome()
  await mkdir(SHOTS, { recursive: true })

  const targets = [
    { name: 'stand-1280-dark.png', url: `${BASE}?theme=dark&view=filled`, width: 1280, height: 900 },
    { name: 'stand-1024-dark.png', url: `${BASE}?theme=dark&view=filled`, width: 1024, height: 900 },
    { name: 'stand-768-dark.png', url: `${BASE}?theme=dark&view=filled`, width: 768, height: 900 },
    { name: 'stand-480-dark.png', url: `${BASE}?theme=dark&view=filled`, width: 480, height: 900 },
    { name: 'stand-1280-light.png', url: `${BASE}?theme=light&view=filled`, width: 1280, height: 900 },
    { name: 'stand-1280-empty.png', url: `${BASE}?theme=dark&view=empty`, width: 1280, height: 900 },
    { name: 'stand-1280-bottom.png', url: `${BASE}?theme=dark&view=filled&scroll=bottom`, width: 1280, height: 900 },
    { name: 'clean-1280.png', url: `${BASE}?theme=dark&view=filled&caption=0`, width: 1280, height: 900 },
    { name: 'clean-1280-bottom.png', url: `${BASE}?theme=dark&view=filled&caption=0&scroll=bottom`, width: 1280, height: 900 },
    { name: 'clean-1280-light.png', url: `${BASE}?theme=light&view=filled&caption=0`, width: 1280, height: 900 },
  ]

  for (const target of targets) {
    const created = await fetch(
      `http://127.0.0.1:${PORT}/json/new?${encodeURIComponent(target.url)}`,
      { method: 'PUT' },
    ).then((response) => response.json())
    const connection = connect(created.webSocketDebuggerUrl)
    await connection.ready
    await connection.send('Page.enable')
    await connection.send('Runtime.enable')
    await connection.send('Emulation.setDeviceMetricsOverride', {
      width: target.width,
      height: target.height,
      deviceScaleFactor: 1,
      mobile: false,
    })
    // Ждём готовности страницы: первый таб холодный и иногда дольше 350 мс.
    for (let attempt = 0; attempt < 40; attempt += 1) {
      const probe = await connection.send('Runtime.evaluate', {
        expression: "document.readyState === 'complete' && document.querySelector('.dsh-team-page') !== null",
        returnByValue: true,
      })
      if (probe.result?.value === true) break
      await sleep(150)
    }
    await sleep(150)
    const { result } = await connection.send('Runtime.evaluate', {
      expression: evaluateLayout,
      returnByValue: true,
    })
    if (target.name.includes('bottom')) {
      await connection.send('Runtime.evaluate', {
        expression: "(() => { const page = document.querySelector('.dsh-team-page'); if (page) page.scrollTop = page.scrollHeight; return page ? page.scrollTop : 0 })()",
        returnByValue: true,
      })
      await sleep(200)
    }
    const shot = await connection.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false })
    await writeFile(join(SHOTS, target.name), Buffer.from(shot.data, 'base64'))
    report.checks.push({ name: target.name, ...result.value })
    report.screenshots.push(join(SHOTS, target.name))
    connection.socket.close()
    await fetch(`http://127.0.0.1:${PORT}/json/close/${created.id}`)
  }
} finally {
  try { chrome.kill() } catch {}
  await sleep(500)
  try {
    await rm(scratch, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 })
  } catch {
    // профиль Chrome может быть ещё занят — временный каталог не важен
  }
}

const failures = report.checks.filter(
  (check) =>
    check.docOverflow > 0 ||
    check.pageOverflow > 1 ||
    check.overflowCount > 0 ||
    check.bottomReachable !== true,
)
report.ok = failures.length === 0
await writeFile(join(ROOT, '.stand', 'headless-report.json'), JSON.stringify(report, null, 2), 'utf8')
console.log(JSON.stringify({ ok: report.ok, failures: failures.map((item) => item.name), screenshots: report.screenshots.length }))
process.exitCode = report.ok ? 0 : 1
