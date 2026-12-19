/**
 * Общий стенд тестов плагина «Команда».
 *
 * client.js исполняется в vm с поддельным window.__ModuleLoader__, минимальным
 * React (useState запоминает сеттеры по порядку вызова) и localStorage.
 * Разметка и CSS проверяются без браузера; чистая логика доступна через
 * экспорт модуля.
 */
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import vm from 'node:vm'

export const ROOT = fileURLToPath(new URL('..', import.meta.url))
export const SOURCE = await readFile(new URL('../client.js', import.meta.url), 'utf8')
export const PACKAGE = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8'))

/** Снимок списка сессий DSH для стандартного хука useSessions. */
export const TEST_SESSIONS_STATE = {
  ids: ['session-a', 'sub-1', 'session-b'],
  byId: {
    'session-a': { id: 'session-a', displayTitle: 'Основная сессия', updatedAt: 200, origin: 'agent', cwd: 'C:\\harness' },
    'session-b': { id: 'session-b', displayTitle: 'Другая сессия', updatedAt: 100, origin: 'agent', cwd: 'C:\\work' },
    'sub-1': { id: 'sub-1', displayTitle: 'Субагент', updatedAt: 300, origin: 'subagent', cwd: 'C:\\harness' },
  },
  phase: 'ready',
  projectionsBySession: {},
}

/** Пропсы слота DSH с рабочим хуком списка сессий. */
export function sessionsProps() {
  return {
    useSessions: (selector) => selector(TEST_SESSIONS_STATE),
  }
}

/** Хранилище под localStorage: seed — объект {ключ: значение} (значение не строка). */
export function makeStorage(seed = {}) {
  const map = new Map()
  for (const [key, value] of Object.entries(seed)) {
    map.set(key, typeof value === 'string' ? value : JSON.stringify(value))
  }
  return {
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => map.set(key, String(value)),
    removeItem: (key) => map.delete(key),
    raw: (key) => (map.has(key) ? map.get(key) : null),
    dump: () => Object.fromEntries(map),
  }
}

/** Загрузить client.js и применить к заглушке контекста плагина. */
export function loadClient(seed = {}, options = {}) {
  let registration
  const storage = makeStorage(seed)
  const setters = []
  let stateIndex = 0
  const clipboard = []
  const effects = []
  const React = {
    createElement(type, props, ...children) {
      return {
        type,
        props: {
          ...(props ?? {}),
          children: children.length === 0 ? undefined : children.length === 1 ? children[0] : children,
        },
      }
    },
    useState(initial) {
      const index = stateIndex++
      const value = typeof initial === 'function' ? initial() : initial
      setters[index] = (next) => {
        setters[index].value = typeof next === 'function' ? next(value) : next
        setters[index].called = true
      }
      setters[index].value = undefined
      setters[index].called = false
      return [value, setters[index]]
    },
    useEffect(fn) {
      if (options.effects === true && typeof fn === 'function') effects.push(fn)
    },
  }
  const navigatorStub = {
    clipboard: {
      writeText: async (text) => {
        if (options.clipboardFails === true) throw new Error('clipboard denied')
        clipboard.push(text)
      },
    },
  }
  const sandbox = {
    window: { __ModuleLoader__: { load(options) { registration = options } }, localStorage: storage },
    localStorage: storage,
    navigator: navigatorStub,
    console: { log() {}, warn() {}, error() {}, info() {}, debug() {} },
  }
  vm.runInNewContext(SOURCE, sandbox, { filename: 'client.js' })

  const module = registration.factory((name) => {
    if (name === 'react') return React
    throw new Error(`неожиданный require: ${name}`)
  })

  const dictionaries = []
  const slots = []
  module.apply({
    locale: {
      register(_ns, dictionary) {
        dictionaries.push(dictionary)
      },
      bind() {
        return (key) => dictionaries[0]?.ru?.[key] ?? `t:${key}`
      },
      getLocale() {
        return { active: options.locale ?? 'ru' }
      },
    },
    slots: {
      inject(name, callback) {
        callback()
      },
      register(options, component) {
        slots.push({ options, component })
        return () => {}
      },
    },
    effect: (fn) => fn(),
    get(name) {
      return options.services === undefined ? undefined : options.services[name]
    },
  })

  return {
    module,
    slots,
    setters,
    clipboard,
    effects,
    /** Выполнить накопленные useEffect (для проверки авто-переходов истории). */
    runEffects() {
      const list = effects.splice(0, effects.length)
      for (const fn of list) fn()
      return list.length
    },
    storage,
    dictionaries,
    dictionary: dictionaries[0] ?? { en: {}, ru: {} },
    translate: (key) => dictionaries[0]?.ru?.[key] ?? `t:${key}`,
  }
}

/** Развернуть функциональные компоненты в узлы { type, props, children }. */
export function expand(node) {
  if (node === null || node === undefined || typeof node === 'boolean') return null
  if (Array.isArray(node)) return node.map(expand)
  if (typeof node === 'string' || typeof node === 'number') return String(node)
  if (typeof node.type === 'function') return expand(node.type(node.props ?? {}))
  const raw = node.props?.children
  const list = raw === undefined ? [] : Array.isArray(raw) ? raw.flat(Infinity) : [raw]
  return { type: node.type, props: node.props ?? {}, children: list.map(expand) }
}

export function walk(node, visit) {
  if (node === null || node === undefined || typeof node !== 'object') return
  visit(node)
  for (const child of node.children ?? []) walk(child, visit)
}

export function findAll(node, predicate) {
  const found = []
  walk(node, (element) => {
    if (predicate(element)) found.push(element)
  })
  return found
}

export function textsOf(node, out = []) {
  if (typeof node === 'string') {
    out.push(node)
    return out
  }
  if (node === null || node === undefined || typeof node !== 'object') return out
  if (Array.isArray(node)) {
    for (const item of node) textsOf(item, out)
    return out
  }
  for (const child of node.children ?? []) textsOf(child, out)
  return out
}

/** Весь CSS страницы: содержимое тега <style>. */
export function pageCss(page) {
  return findAll(page, (element) => element.type === 'style')
    .map((element) => textsOf(element).join(''))
    .join('\n')
}

/** Отрисовать страницу «Команда» с необязательным начальным состоянием. */
export function renderTeam(client, initial, props) {
  const page = expand(client.module.TeamPage({ ...(props ?? {}), initial: initial === undefined ? {} : initial }))
  return { page, css: pageCss(page) }
}

/** Отрисовать секцию карточки плагина (без начального состояния). */
export function renderDetail(client) {
  const section = client.slots.find((item) => item.options.name === 'plugins.detail.section')
  if (section === undefined) throw new Error('секция plugins.detail.section не зарегистрирована')
  const page = expand(section.component({ subject: { kind: 'bundle', pkg: { name: 'dsh-team' } } }))
  return { page, css: pageCss(page) }
}

/** Найти кнопку по тексту. */
export function buttonByText(page, text) {
  return findAll(page, (element) => element.type === 'button' && textsOf(element).join('').trim() === text)[0]
}

/** Найти кнопку по title-подсказке. */
export function buttonByTitle(page, title) {
  return findAll(page, (element) => element.type === 'button' && element.props?.title === title)[0]
}

/** Дождаться асинхронных обработчиков (clipboard, File.text). */
export function flush() {
  return new Promise((resolve) => setImmediate(resolve))
}

/**
 * Привести значение из песочницы vm к обычным объектам этого realm:
 * assert.deepStrictEqual сравнивает ещё и прототипы, а у vm они свои.
 */
export function plain(value) {
  return JSON.parse(JSON.stringify(value))
}
