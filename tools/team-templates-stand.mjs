#!/usr/bin/env node
/**
 * Headless-стенд страницы «Команда» для скриншотов и проверки вёрстки.
 *
 * Собирает .stand/ideas-team-stand.html из РЕАЛЬНОГО client.js: страница
 * рендерится тем же путём, что в тестах (минимальный React), CSS — реальный CSS
 * плагина. Своей копии вёрстки в стенде нет. `.stand` — временные артефакты
 * проверки, в пакет не входят.
 *
 * Токены оформления — те же, что в живом DSH (светлая/тёмная тема).
 * Открыть: ideas-team-stand.html?theme=dark|light&view=filled|empty
 *
 * Запуск: node tools/team-templates-stand.mjs
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const OUT_DIR = join(ROOT, '.stand')
const OUTPUT = join(OUT_DIR, 'ideas-team-stand.html')

const source = await readFile(join(ROOT, 'client.js'), 'utf8')
let registration
const storage = { getItem: () => null, setItem: () => {}, removeItem: () => {} }
globalThis.window = { __ModuleLoader__: { load: (entry) => { registration = entry } }, localStorage: storage }
globalThis.localStorage = storage
new Function(source)()

/** Минимальный React: хуки отдают начальные значения, событий в стенде нет. */
const React = {
  createElement: (type, props, ...children) => ({
    type,
    props: {
      ...(props ?? {}),
      children: children.length === 0 ? undefined : children.length === 1 ? children[0] : children,
    },
  }),
  useState: (initial) => [typeof initial === 'function' ? initial() : initial, () => {}],
  useEffect() {},
  useCallback: (fn) => fn,
  useMemo: (fn) => fn(),
  useRef: (value) => ({ current: value }),
}
const module = registration.factory((id) => {
  if (id === 'react') return React
  throw new Error(`неожиданный require: ${id}`)
})

let translations = {}
module.apply({
  locale: {
    register(_ns, dictionary) { translations = dictionary.ru ?? dictionary.en ?? {} },
    bind: () => (key) => translations[key] ?? key,
  },
  slots: {
    inject(_name, callback) { callback() },
    register() { return () => {} },
  },
  effect: (fn) => fn(),
})

/** Демо-состояние: заполненное задание, история на доске, отмеченный чек-лист. */
const migration = module.TASK_TEMPLATES.find((item) => item.id === 'migration')
const FILLED = {
  task: migration.prompt,
  roles: { data: true, tester: true, checker: true, integrator: true },
  parallel: false,
  values: { workspace: 'E:\\Projects\\dsh', plugin: 'dsh-team', session: 'a1b2c3' },
  checklist: { scope: true, diff: true, tests: true, report: true },
  roleModels: {
    tester: { provider: 'deepseek', model: 'deepseek-chat' },
    checker: { provider: 'deepseek', model: 'deepseek-reasoner' },
  },
  presets: [
    {
      id: 'preset-demo-1',
      name: 'Команда ревью',
      roles: { checker: true, security: true },
      parallel: true,
      roleModels: { checker: { provider: 'deepseek', model: 'deepseek-reasoner' } },
      at: '2026-12-07T09:00:00.000Z',
    },
  ],
  showArchive: true,
  historyArchive: [
    {
      task: 'Аудит старого плагина: риски и пробелы в тестах.',
      roles: { researcher: true, checker: true },
      parallel: true,
      status: 'done',
      at: '2026-12-05T09:00:00.000Z',
      archivedAt: '2026-12-06T09:00:00.000Z',
    },
  ],
  userTemplates: [
    {
      id: 'user-demo-1',
      name: 'Ревью синхронизации',
      task: 'Проведи ревью {file}: найди ошибки и риски, предложи конкретные правки.',
      roles: { checker: true, security: true },
      parallel: true,
      at: '2026-12-06T10:00:00.000Z',
    },
  ],
  history: [
    {
      task: 'Миграция данных: перенести схему storages без потерь.',
      roles: { data: true, tester: true },
      parallel: false,
      status: 'sent',
      at: '2026-12-07T09:05:00.000Z',
    },
    {
      task: 'Ревью плагина синхронизации: ошибки и риски, конкретные правки.',
      roles: { checker: true, security: true },
      parallel: true,
      status: 'work',
      at: '2026-12-07T09:20:00.000Z',
    },
    {
      task: 'Релиз dsh-team: сверить версию, тесты и дифф, подготовить откат.',
      roles: { tester: true, release: true },
      parallel: false,
      status: 'done',
      at: '2026-12-07T09:40:00.000Z',
    },
  ],
}
const EMPTY = {}

/** Демо-сессии для стандартного хука useSessions (как их отдаёт слот DSH). */
const DEMO_SESSIONS = {
  ids: ['session-a', 'session-b'],
  byId: {
    'session-a': { id: 'session-a', displayTitle: 'DSH HOME — миграция', updatedAt: 200, origin: 'agent', cwd: 'C:\\Projects\\dsh' },
    'session-b': { id: 'session-b', displayTitle: 'DSH JOB — релиз', updatedAt: 100, origin: 'agent', cwd: 'C:\\Projects\\job' },
  },
  phase: 'ready',
  projectionsBySession: {},
}
const DEMO_TABS = ['build', 'roles', 'templates', 'history']

function expand(node) {
  if (node === null || node === undefined || typeof node === 'boolean') return null
  if (Array.isArray(node)) return node.map(expand)
  if (typeof node === 'string' || typeof node === 'number') return String(node)
  if (typeof node.type === 'function') return expand(node.type(node.props ?? {}))
  const raw = node.props?.children ?? node.children
  const list = raw === undefined ? [] : Array.isArray(raw) ? raw.flat(Infinity) : [raw]
  return { type: node.type, props: node.props ?? {}, children: list.map(expand) }
}

const UNITLESS = new Set(['flex', 'flexGrow', 'flexShrink', 'lineHeight', 'opacity', 'zIndex', 'fontWeight', 'order'])
const VOID = new Set(['input', 'br', 'img', 'hr', 'meta', 'link'])

function esc(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
}

function styleAttr(style) {
  const parts = []
  for (const [key, value] of Object.entries(style ?? {})) {
    if (value === undefined || value === null) continue
    const cssKey = key.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)
    const cssValue = typeof value === 'number' && !UNITLESS.has(key) ? `${value}px` : String(value)
    parts.push(`${cssKey}:${cssValue}`)
  }
  return parts.join(';')
}

function attrsOf(node) {
  const attrs = []
  for (const [key, value] of Object.entries(node.props ?? {})) {
    if (key === 'children' || key === 'key' || typeof value === 'function' || value === undefined) continue
    if (key === 'style') {
      if (value && Object.keys(value).length > 0) attrs.push(`style="${esc(styleAttr(value))}"`)
      continue
    }
    if (key === 'className') {
      if (value) attrs.push(`class="${esc(value)}"`)
      continue
    }
    if (value === false || value === null) continue
    if (value === true) {
      attrs.push(key)
      continue
    }
    attrs.push(`${key}="${esc(value)}"`)
  }
  return attrs.length === 0 ? '' : ' ' + attrs.join(' ')
}

function html(node) {
  if (node === null || node === undefined) return ''
  if (Array.isArray(node)) return node.map(html).join('')
  if (typeof node === 'string') return esc(node)
  if (node.type === 'style') return `<style>${node.children.join('')}</style>`
  const attrs = attrsOf(node)
  if (VOID.has(node.type)) return `<${node.type}${attrs}>`
  const content = node.children
    .map((child) => (node.type === 'textarea' || node.type === 'style' ? String(child) : html(child)))
    .join('')
  return `<${node.type}${attrs}>${content}</${node.type}>`
}

function renderDemo(initial) {
  return html(expand(module.TeamPage({
    initial,
    useSessions: (selector) => selector(DEMO_SESSIONS),
  })))
}

const filledHtml = renderDemo(FILLED)
const tabHtml = JSON.stringify(Object.fromEntries(
  DEMO_TABS.map((tab) => [tab, renderDemo({ ...FILLED, tab, targetSessionId: 'session-a' })]),
))
const emptyHtml = renderDemo(EMPTY)

const THEME_TOKENS = `
.stand-theme{--dsw-alias-bg-base:#22242a;--dsw-alias-bg-layer-1:rgba(128,128,128,0.045);--dsw-alias-bg-layer-2:#2b2e36;--dsw-alias-label-primary:#f2f2f2;--dsw-alias-label-secondary:#c6cedb;--dsw-alias-label-tertiary:rgba(128,128,128,0.8);--dsw-alias-border-l1:rgba(128,128,128,0.14);--dsw-alias-border-l2:rgba(128,128,128,0.22);--dsw-alias-border-l3:rgba(128,128,128,0.35);--dsw-alias-border-l4:rgba(150,150,150,0.65);--dsw-alias-interactive-bg-hover:rgba(128,128,128,0.16);--dsw-alias-brand-primary:#4a7dcc;--stand-bg:#1b1d22;--stand-caption:#c6cedb;color-scheme:dark}
.stand-theme[data-theme="light"]{--dsw-alias-bg-base:#ffffff;--dsw-alias-bg-layer-1:rgba(90,98,110,0.05);--dsw-alias-bg-layer-2:#f5f6f8;--dsw-alias-label-primary:#1f2328;--dsw-alias-label-secondary:#3d4450;--dsw-alias-label-tertiary:rgba(90,98,110,0.8);--dsw-alias-border-l1:rgba(90,98,110,0.14);--dsw-alias-border-l2:rgba(90,98,110,0.22);--dsw-alias-border-l3:rgba(90,98,110,0.35);--dsw-alias-border-l4:rgba(90,98,110,0.6);--dsw-alias-interactive-bg-hover:rgba(90,98,110,0.12);--dsw-alias-brand-primary:#3b6fc4;--stand-bg:#eef1f5;--stand-caption:#3d4450;color-scheme:light}
`

const STAND_CSS = `
*{box-sizing:border-box}
html,body{margin:0;padding:0;height:100%}
body{font-family:"Segoe UI",system-ui,-apple-system,"Helvetica Neue",Arial,sans-serif;background:var(--stand-bg,#1b1d22);color:var(--dsw-alias-label-primary,#f2f2f2)}
.stand-shell{height:100%;display:flex;flex-direction:column;min-width:0;min-height:0}
.stand-caption{flex:0 0 auto;padding:8px 14px;font-size:12px;font-weight:600;line-height:16px;color:var(--stand-caption,#c6cedb);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
${THEME_TOKENS}
.stand-theme{flex:1 1 auto;display:flex;min-width:0;min-height:0;background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary)}
.stand-frame{flex:1 1 auto;display:flex;min-width:0;min-height:0;width:100%;background:var(--dsw-alias-bg-base)}
.dsh-team-page{background:var(--dsw-alias-bg-base)}
.dsh-team-card,.dsh-team-pre{background:var(--dsw-alias-bg-layer-1)}
.dsh-team-btn:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover)}
.dsh-team-btn.is-primary:hover:not(:disabled){background:color-mix(in srgb, var(--dsw-alias-brand-primary) 28%, transparent)}
.dsh-team-btn:focus-visible,.dsh-team-input:focus-visible,.dsh-team-area:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px}
.dsh-team-catalog-row:hover{background:color-mix(in srgb, var(--dsw-alias-label-primary) 5%, transparent)}
.dsh-team-board-row:hover{border-color:var(--dsw-alias-border-l3)}
`

const htmlDoc = `<!doctype html>
<html lang="ru">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>dsh-team: Команда — headless-стенд</title>
<style>${STAND_CSS}</style>
</head>
<body>
<div class="stand-shell">
  <div class="stand-caption" id="caption">dsh-team · Команда</div>
  <div class="stand-theme" id="theme" data-theme="dark">
    <div class="stand-frame" id="frame"></div>
  </div>
</div>
<script>
(function () {
  var params = new URLSearchParams(location.search)
  var theme = params.get('theme') === 'light' ? 'light' : 'dark'
  var view = params.get('view') === 'empty' ? 'empty' : 'filled'
  var tab = params.get('tab') || 'build'
  var tabHtml = ${tabHtml}
  document.getElementById('theme').dataset.theme = theme
  document.getElementById('frame').innerHTML = view === 'empty' ? ${JSON.stringify(emptyHtml)} : (tabHtml[tab] || ${JSON.stringify(filledHtml)})
  var caption = document.getElementById('caption')
  if (params.get('caption') === '0' && caption) caption.remove()
  else if (caption) caption.textContent = 'dsh-team · Команда · ' + (view === 'empty' ? 'пусто' : 'заполнено · ' + tab) + ' · ' + (theme === 'light' ? 'светлая тема' : 'тёмная тема')
  if (params.get('scroll') === '0') return
  requestAnimationFrame(function () {
    var page = document.querySelector('.dsh-team-page')
    if (!page) return
    page.scrollTop = params.get('scroll') === 'bottom' ? page.scrollHeight : 0
  })
})()
</script>
</body>
</html>
`

await mkdir(OUT_DIR, { recursive: true })
await writeFile(OUTPUT, htmlDoc, 'utf8')
console.log(`стенд: ${OUTPUT}`)
console.log(`  заполненная разметка: ${filledHtml.length} символов, пустая: ${emptyHtml.length} символов`)
