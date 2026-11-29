/**
 * Библиотека шаблонов задач «Команда» (идея 8).
 *
 * Проверяется:
 *  - prompts/*.md: четыре файла, ровно те же строки, что вшиты в client.js,
 *    плейсхолдеры {workspace}/{plugin}/{date} и русский текст;
 *  - карточка «Шаблоны задач» и 4 карточки-шаблона с шагами, полями и кнопками;
 *  - «Создать задачу из шаблона» подставляет правильный текст, роли и порядок;
 *  - «Скопировать» кладёт текст в буфер и в историю;
 *  - подстановка значений, пустые значения оставляют плейсхолдер;
 *  - UI по гайду: карточки 14, кнопки 36/32 radius 10, поля 34/9, justify,
 *    адаптив 640/480.
 *
 * `client.js` исполняется в vm с поддельным window.__ModuleLoader__, React
 * с запоминанием сеттеров useState и localStorage — без браузера.
 */
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile, readdir } from 'node:fs/promises'
import vm from 'node:vm'

const ROOT = new URL('..', import.meta.url)
const SOURCE = await readFile(new URL('client.js', ROOT), 'utf8')
const PROMPT_FILES = ['audit.md', 'release.md', 'new-device.md', 'incident.md']

/** Хранилище под localStorage: история лежит в ключе `dsh-team:history`. */
function makeStorage(entries = []) {
  const map = new Map()
  if (entries.length > 0) map.set('dsh-team:history', JSON.stringify(entries))
  return {
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => map.set(key, String(value)),
    removeItem: (key) => map.delete(key),
  }
}

/**
 * Загрузить client.js. React запоминает сеттеры useState по порядку вызова:
 * 0 template, 1 task, 2 roles, 3 parallel, 4 notice, 5 history, 6 templateValues.
 */
function loadClient(historyEntries = []) {
  let registration
  const storage = makeStorage(historyEntries)
  const setters = []
  let stateIndex = 0
  const clipboard = []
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
    useEffect() {},
  }
  const sandbox = {
    window: { __ModuleLoader__: { load(options) { registration = options } }, localStorage: storage },
    localStorage: storage,
    navigator: { clipboard: { writeText: async (text) => { clipboard.push(text) } } },
    console,
  }
  vm.runInNewContext(SOURCE, sandbox, { filename: 'client.js' })

  const module = registration.factory((name) => {
    if (name === 'react') return React
    throw new Error(`неожиданный require: ${name}`)
  })

  const slots = []
  module.apply({
    locale: {
      register() {},
      bind() { return (key) => `t:${key}` },
    },
    slots: {
      inject(name, callback) { callback() },
      register(options, component) { slots.push({ options, component }); return () => {} },
    },
  })
  return { module, slots, setters, clipboard, storage }
}

/** Развернуть функциональные компоненты в узлы { type, props, children }. */
function expand(node) {
  if (node === null || node === undefined || typeof node === 'boolean') return null
  if (Array.isArray(node)) return node.map(expand)
  if (typeof node === 'string' || typeof node === 'number') return String(node)
  if (typeof node.type === 'function') return expand(node.type(node.props ?? {}))
  const raw = node.props?.children
  const list = raw === undefined ? [] : Array.isArray(raw) ? raw.flat(Infinity) : [raw]
  return { type: node.type, props: node.props ?? {}, children: list.map(expand) }
}

function walk(node, visit) {
  if (node === null || node === undefined || typeof node !== 'object') return
  visit(node)
  for (const child of node.children ?? []) walk(child, visit)
}

function findAll(node, predicate) {
  const found = []
  walk(node, (element) => {
    if (predicate(element)) found.push(element)
  })
  return found
}

function textsOf(node, out = []) {
  if (typeof node === 'string') { out.push(node); return out }
  if (node === null || node === undefined || typeof node !== 'object') return out
  for (const child of node.children) textsOf(child, out)
  return out
}

function pageCss(page) {
  return findAll(page, (element) => element.type === 'style').map((element) => textsOf(element).join('')).join('\n')
}

/** Отрисовать страницу плагина и вернуть дерево, CSS и записанные сеттеры. */
function renderPage(historyEntries = []) {
  const client = loadClient(historyEntries)
  const section = client.slots.find((item) => item.options.name === 'plugins.detail.section')
  assert.ok(section, 'секция plugins.detail.section не зарегистрирована')
  const tree = expand(section.component({ subject: { kind: 'bundle', pkg: { name: 'dsh-team' } } }))
  return { page: tree, css: pageCss(tree), client }
}

function templatesCard(page) {
  return findAll(page, (element) => element.type === 'section')
    .find((card) => textsOf(findAll(card, (element) => element.props?.className === 'dsh-team-card-title')[0]).join('') === 't:templatesLabel')
}

function templateTile(page, id) {
  return findAll(page, (element) => element.props?.className === 'dsh-team-template' && element.props?.['data-template'] === id)[0]
}

function buttonsOf(node) {
  return findAll(node, (element) => element.type === 'button' && String(element.props?.className ?? '').startsWith('dsh-team-btn'))
}

const first = renderPage()
const module = first.client.module

test('prompts/: четыре файла, тексты совпадают со статическими строками client.js', async () => {
  const files = (await readdir(new URL('prompts/', ROOT))).filter((name) => name.endsWith('.md')).sort()
  assert.deepEqual(files, [...PROMPT_FILES].sort(), 'в prompts/ ровно четыре файла')

  for (const [key, file] of [
    ['audit', 'audit.md'],
    ['release', 'release.md'],
    ['new-device', 'new-device.md'],
    ['incident', 'incident.md'],
  ]) {
    const text = await readFile(new URL(`prompts/${file}`, ROOT), 'utf8')
    assert.equal(module.TASK_PROMPTS[key], text, `${file}: client.js и файл не расходятся`)
    assert.ok(text.length > 500, `${file}: содержательный текст`)
    assert.doesNotMatch(text, /^\uFEFF/, `${file}: без BOM`)
    for (const placeholder of ['{workspace}', '{plugin}', '{date}']) {
      assert.ok(text.includes(placeholder), `${file}: есть ${placeholder}`)
    }
    for (const section of ['## Что сделать', '## Критерии готовности', '## Отчёт', '- [ ]']) {
      assert.ok(text.includes(section), `${file}: раздел «${section}»`)
    }
    assert.match(text, /[А-Яа-яЁё]{3}/, `${file}: русский текст`)
  }

  // Все шаблоны уникальны и собраны в библиотеку в нужном порядке.
  assert.equal(module.TASK_TEMPLATES.map((item) => item.id).join(','), 'audit,release,new-device,incident')
  assert.equal(new Set(module.TASK_TEMPLATES.map((item) => item.prompt)).size, 4, 'тексты не повторяются')
  assert.equal(new Set(module.TASK_TEMPLATES.map((item) => item.icon)).size, 4, 'иконки разные')
})

test('карточка «Шаблоны задач»: 4 шаблона с описанием, шагами, полями и кнопками', () => {
  const card = templatesCard(first.page)
  assert.ok(card, 'карточки «Шаблоны задач» нет на странице')

  const tiles = findAll(card, (element) => element.props?.className === 'dsh-team-template')
  assert.equal(tiles.length, 4, 'четыре карточки-шаблона')

  for (const item of module.TASK_TEMPLATES) {
    const tile = templateTile(first.page, item.id)
    assert.ok(tile, `карточка шаблона ${item.id}`)
    assert.equal(textsOf(findAll(tile, (element) => element.props?.className === 'dsh-team-template-title')[0]).join(''), `t:${item.titleKey}`)
    assert.equal(textsOf(findAll(tile, (element) => element.props?.className === 'dsh-team-template-desc')[0]).join(''), `t:${item.descKey}`)
    const steps = findAll(tile, (element) => element.props?.className === 'dsh-team-template-step')
    assert.equal(steps.length, 4, `${item.id}: четыре шага`)
    for (const step of steps) assert.ok(textsOf(step).join('').startsWith('t:task'), `${item.id}: шаг — локальная строка`)
    const fields = findAll(tile, (element) => element.props?.className === 'dsh-team-template-field')
    assert.deepEqual(fields.map((field) => textsOf(field).join('')), ['{workspace}', '{plugin}', '{date}'], `${item.id}: поля подстановки`)
    const buttons = buttonsOf(tile)
    assert.equal(buttons.length, 2, `${item.id}: создать и скопировать`)
    assert.equal(textsOf(buttons[0]).join(''), 't:createFromTemplate')
    assert.equal(textsOf(buttons[1]).join(''), 't:copyTemplate')
    assert.equal(buttons[0].props.title, 't:titleCreateFromTemplate', `${item.id}: подсказка у «Создать»`)
    assert.equal(buttons[1].props.title, 't:titleCopyTemplate', `${item.id}: подсказка у «Скопировать»`)
  }

  // Значения для подстановки: два поля 34/9 и авто-дата.
  assert.equal(findAll(card, (element) => element.props?.className === 'dsh-team-input').length, 2, 'два поля значений')
  assert.equal(findAll(card, (element) => element.props?.className === 'dsh-team-value-date-text')[0].children[0], module.todayIso())
  assert.equal(findAll(card, (element) => element.props?.className === 'dsh-team-value').length, 2)
})

test('renderTemplate: подставляет значения, пустые оставляет плейсхолдерами, дату берёт сегодня', () => {
  const template = module.TASK_TEMPLATES[0]
  const full = module.renderTemplate(template, { workspace: 'E:\\work', plugin: 'dsh-test', date: '2026-11-29' })
  assert.match(full, /^# Аудит архитектуры: E:\\work/)
  assert.ok(full.includes('Плагин/проект: dsh-test'))
  assert.ok(full.includes('Дата: 2026-11-29'))
  assert.ok(!full.includes('{workspace}') && !full.includes('{plugin}') && !full.includes('{date}'), 'плейсхолдеров не осталось')

  const empty = module.renderTemplate(template, {})
  assert.ok(empty.includes('{workspace}') && empty.includes('{plugin}'), 'пустые значения не затирают шаблон')
  assert.ok(empty.includes(`Дата: ${module.todayIso()}`), 'дата подставлена сегодняшняя')
  assert.equal(module.renderTemplate('без полей', {}), 'без полей')

  const patch = module.buildTemplateTask(template, { workspace: 'E:\\work', plugin: 'dsh-test' })
  assert.equal(patch.task, module.renderTemplate(template, { workspace: 'E:\\work', plugin: 'dsh-test' }))
  assert.deepEqual(patch.roles, template.roles)
  assert.equal(patch.parallel, template.parallel)
  assert.notEqual(patch.roles, template.roles, 'роли копируются, а не берутся по ссылке')

  // У других шаблонов — свои роли и порядок запуска.
  assert.equal(module.TASK_TEMPLATES[1].parallel, false)
  assert.equal(module.TASK_TEMPLATES[2].id, 'new-device')
})

test('«Создать задачу из шаблона»: поле задачи, роли, порядок и сообщение', () => {
  const { page, client } = renderPage()
  const expected = module.renderTemplate(module.TASK_TEMPLATES[0], {})
  const tile = templateTile(page, 'audit')
  const create = buttonsOf(tile)[0]
  create.props.onClick()
  assert.equal(client.setters[1].called, true, 'setTask вызван')
  assert.equal(client.setters[1].value, expected, 'в поле задачи — полный текст шаблона')
  assert.equal(JSON.stringify(client.setters[2].value), JSON.stringify(module.TASK_TEMPLATES[0].roles), 'роли шаблона')
  assert.equal(client.setters[3].value, true, 'порядок из шаблона')
  assert.equal(client.setters[0].value, 'custom', 'встроенный селектор переключён на «свою задачу»')
  assert.equal(client.setters[4].value, 't:templateCreated', 'сообщение о создании')
})

test('поля подстановки: onChange обновляет значения, кнопка «Создать» учитывает их', () => {
  // Рендер с другим начальным состоянием проверяем через handler: сеттер
  // templateValues получает объект, а чистая функция даёт правильный текст.
  const { page, client } = renderPage()
  const inputs = findAll(page, (element) => element.props?.className === 'dsh-team-input')
  assert.equal(inputs[0].props.value, '')
  assert.equal(inputs[1].props.value, '')
  assert.equal(inputs[0].props.placeholder, 't:workspacePlaceholder')
  assert.equal(inputs[1].props.placeholder, 't:pluginPlaceholder')
  inputs[0].props.onChange({ target: { value: 'E:\\work' } })
  assert.equal(JSON.stringify(client.setters[6].value), JSON.stringify({ workspace: 'E:\\work', plugin: '' }), 'workspace записан')
  inputs[1].props.onChange({ target: { value: 'dsh-team' } })
  assert.equal(JSON.stringify(client.setters[6].value), JSON.stringify({ workspace: '', plugin: 'dsh-team' }), 'plugin записан')

  // Та же подстановка, что сделает «Создать» при заполненных полях.
  const text = module.renderTemplate(module.TASK_TEMPLATES[0], { workspace: 'E:\\work', plugin: 'dsh-team' })
  assert.ok(text.includes('E:\\work') && text.includes('dsh-team'))
})

test('«Скопировать» у шаблона: текст в буфер и в историю', async () => {
  const { page, client } = renderPage()
  const expected = module.renderTemplate(module.TASK_TEMPLATES[3], {})
  const copy = buttonsOf(templateTile(page, 'incident'))[1]
  copy.props.onClick()
  await new Promise((resolve) => setImmediate(resolve))

  assert.deepEqual(client.clipboard, [expected], 'в буфер обмена — текст шаблона')
  assert.equal(client.setters[4].value, 't:templateCopied', 'сообщение о копировании')
  const entry = client.setters[5].value[0]
  assert.equal(entry.task, expected, 'история: текст шаблона')
  assert.equal(JSON.stringify(entry.roles), JSON.stringify(module.TASK_TEMPLATES[3].roles))
  assert.equal(entry.parallel, module.TASK_TEMPLATES[3].parallel)
  assert.equal(typeof entry.at, 'string')
  // Строка шаблона попала и в localStorage истории.
  const stored = JSON.parse(client.storage.getItem('dsh-team:history'))
  assert.equal(stored[0].task, expected)
})

test('UI по гайду: карточки 14, кнопки 36/32 radius 10, поля 34/9, justify, адаптив', () => {
  const { css } = first
  assert.match(css, /\.dsh-team-template-grid\{[^}]*grid-template-columns:repeat\(auto-fit, minmax\(min\(100%, 320px\), 1fr\)\)/, 'сетка auto-fit minmax 320')
  assert.match(css, /\.dsh-team-template\{[^}]*border-radius:14px[^}]*border:1px solid var\(--dsw-alias-border-l1\)/, 'карточка-шаблон: 14 и рамка')
  assert.match(css, /\.dsh-team-template-actions\{[^}]*flex-wrap:wrap[^}]*margin-top:auto/, 'кнопки переносятся, футер прижат')
  assert.match(css, /\.dsh-team-template-desc\{[^}]*text-align:justify[^}]*hyphens:auto/, 'описание по ширине')
  assert.match(css, /\.dsh-team-template-field\{[^}]*height:32px[^}]*border-radius:10px/, 'поле-тег {workspace} — чип 32/10')
  assert.match(css, /\.dsh-team-input\{[^}]*height:34px[^}]*border-radius:9px/, 'поле значения 34/9')
  assert.match(css, /\.dsh-team-btn\{[^}]*height:36px[^}]*border-radius:10px/, 'кнопки 36/10')
  assert.match(css, /\.dsh-team-btn\.is-small\{height:32px\}/)
  assert.match(css, /\.dsh-team-template-step::before\{content:'✓'/, 'шаги с галочкой')
  assert.match(css, /@media \(max-width:640px\)\{[^@]*\.dsh-team-value\{flex-basis:100%\}/, 'на 640 значения на всю строку')
  assert.match(css, /@media \(max-width:480px\)\{[^@]*\.dsh-team-template-grid\{grid-template-columns:1fr\}/, 'на 480 шаблоны в одну колонку')
  assert.match(css, /@media \(max-width:480px\)\{[^@]*\.dsh-team-value-date\{width:100%\}/, 'на 480 дата на всю строку')
  assert.match(css, /\.dsh-team-template-icon\{[^}]*width:30px;height:30px;border-radius:10px/, 'иконка-квадрат шаблона')
})

test('версия плагина не менялась (1.1.20)', async () => {
  const pkg = JSON.parse(await readFile(new URL('package.json', ROOT), 'utf8'))
  assert.equal(pkg.version, '1.1.20')
  assert.ok(pkg.files.includes('prompts'), 'package.json публикует prompts')
})
