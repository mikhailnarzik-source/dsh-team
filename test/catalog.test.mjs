/**
 * F1: каталог шаблонов «Команда» — 8 категорий, поиск, минимум 8 шаблонов.
 *
 * Проверяется:
 *  - prompts/: девять файлов, тексты совпадают с TASK_PROMPTS в client.js;
 *  - каталог: 8 категорий, 9 шаблонов, уникальные id/иконки/тексты,
 *    каждая категория занята, у шаблона есть роли и поля подстановки;
 *  - фильтр по категории и поиску (чистая функция + UI-элементы);
 *  - клик по шаблону заполняет задачу, роли и порядок;
 *  - подсказки title у поиска, категорий и шаблонов.
 */
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile, readdir } from 'node:fs/promises'
import { join } from 'node:path'
import { ROOT, loadClient, renderTeam, findAll, textsOf, plain } from './helpers.mjs'

const PACKAGE_JSON = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8'))
const client = loadClient()
const module = client.module
const t = client.translate

const PROMPT_FILES = [
  'audit.md',
  'release.md',
  'new-device.md',
  'incident.md',
  'migration.md',
  'research.md',
  'documentation.md',
  'review.md',
  'restore-data.md',
]

test('prompts/: девять файлов, тексты совпадают с client.js, плейсхолдеры и разделы на месте', async () => {
  const files = (await readdir(join(ROOT, 'prompts'))).filter((name) => name.endsWith('.md')).sort()
  assert.deepEqual(files, [...PROMPT_FILES].sort(), 'в prompts/ ровно девять файлов')

  const expected = {
    audit: 'audit.md',
    release: 'release.md',
    'new-device': 'new-device.md',
    incident: 'incident.md',
    migration: 'migration.md',
    research: 'research.md',
    documentation: 'documentation.md',
    review: 'review.md',
    'restore-data': 'restore-data.md',
  }
  for (const [key, file] of Object.entries(expected)) {
    const text = await readFile(new URL(`../prompts/${file}`, import.meta.url), 'utf8')
    assert.equal(module.TASK_PROMPTS[key], text, `${file}: client.js и файл не расходятся`)
    assert.ok(text.length > 400, `${file}: содержательный текст`)
    assert.doesNotMatch(text, /^\uFEFF/, `${file}: без BOM`)
    for (const placeholder of ['{workspace}', '{plugin}', '{date}']) {
      assert.ok(text.includes(placeholder), `${file}: есть ${placeholder}`)
    }
    for (const section of ['## Что сделать', '## Критерии готовности', '## Отчёт', '- [ ]']) {
      assert.ok(text.includes(section), `${file}: раздел «${section}»`)
    }
    assert.match(text, /[А-Яа-яЁё]{3}/, `${file}: русский текст`)
  }
  assert.equal(Object.keys(module.TASK_PROMPTS).length, 9, 'ровно девять текстов')
})

test('каталог: 9 шаблонов, 8 категорий, все категории заняты', () => {
  const templates = module.TASK_TEMPLATES
  assert.ok(Array.isArray(templates))
  assert.ok(templates.length >= 8, 'в каталоге минимум восемь шаблонов')
  assert.equal(templates.length, 9)
  assert.deepEqual(
    plain(module.CATEGORIES.map((category) => category.id)),
    ['release', 'audit', 'incident', 'migration', 'research', 'docs', 'review', 'restore'],
    'восемь категорий из задания',
  )
  assert.equal(new Set(templates.map((item) => item.id)).size, templates.length, 'id уникальны')
  assert.equal(new Set(templates.map((item) => item.icon)).size, templates.length, 'иконки уникальны')
  assert.equal(new Set(templates.map((item) => item.prompt)).size, templates.length, 'тексты не повторяются')
  assert.equal(new Set(templates.map((item) => item.titleKey)).size, templates.length, 'подписи уникальны')

  const categories = new Set(module.CATEGORIES.map((category) => category.id))
  for (const item of templates) {
    assert.ok(categories.has(item.category), `${item.id}: категория из списка`)
    assert.ok(module.TASK_PROMPTS[item.id] !== undefined, `${item.id}: текст из prompts/`)
    assert.equal(typeof item.titleKey, 'string')
    assert.equal(typeof item.descKey, 'string')
    assert.ok(module.ROLES.some((role) => item.roles[role.id] === true), `${item.id}: включает роли`)
    assert.equal(typeof item.parallel, 'boolean')
    assert.ok(Array.isArray(item.fields) && item.fields.length >= 3, `${item.id}: поля подстановки`)
    for (const field of item.fields) {
      assert.ok(['workspace', 'plugin', 'file', 'session', 'branch', 'date'].includes(field), `${item.id}: поле ${field}`)
    }
    for (const required of ['workspace', 'plugin', 'date']) {
      assert.ok(item.fields.includes(required), `${item.id}: поле ${required}`)
    }
  }

  const used = new Set(templates.map((item) => item.category))
  assert.equal(used.size, 8, 'каждая из восьми категорий имеет хотя бы один шаблон')
})

test('filterTemplates: категория, поиск по заголовку и описанию, пустой запрос', () => {
  const all = module.TASK_TEMPLATES
  assert.equal(module.filterTemplates(all, '', 'all', t).length, all.length)
  assert.deepEqual(
    plain(module.filterTemplates(all, '', 'review', t).map((item) => item.id)),
    ['review'],
  )
  assert.deepEqual(
    plain(module.filterTemplates(all, '', 'restore', t).map((item) => item.id)),
    ['new-device', 'restore-data'],
  )
  assert.deepEqual(
    plain(module.filterTemplates(all, 'миграц', 'all', t).map((item) => item.id)),
    ['migration'],
  )
  assert.ok(module.filterTemplates(all, 'архитектур', 'all', t).some((item) => item.id === 'audit'), 'поиск по заголовку')
  assert.ok(module.filterTemplates(all, 'бэкап', 'all', t).some((item) => item.id === 'restore-data'), 'поиск по описанию')
  assert.ok(module.filterTemplates(all, 'МИГРАЦИЯ', 'all', t).length > 0, 'регистр не важен')
  assert.equal(module.filterTemplates(all, 'нет-такого', 'all', t).length, 0)
  assert.equal(module.filterTemplates(all, 'миграц', 'audit', t).length, 0)
})

test('UI каталога: поиск, категории, клик по шаблону заполняет задачу и роли', () => {
  const { page, css } = renderTeam(client)
  const search = findAll(page, (element) => element.props.className === 'dsh-team-search')[0]
  assert.ok(search, 'поле поиска')
  assert.equal(search.props.type, 'search')
  assert.equal(search.props.title, t('titleSearch'))

  const categories = findAll(page, (element) => /^dsh-team-category( |$)/.test(String(element.props.className ?? '')))
  assert.equal(categories.length, 9, '«Все» + 8 категорий')
  assert.equal(categories[0].props.className, 'dsh-team-category is-active', 'по умолчанию «Все»')
  categories[2].props.onClick()
  assert.equal(client.setters[1].value, categories[2].props['data-category'], 'клик по категории пишет состояние')

  search.props.onChange({ target: { value: 'релиз' } })
  assert.equal(client.setters[0].value, 'релиз', 'поиск пишет состояние')

  const rows = findAll(page, (element) => element.props.className?.split(' ').includes('dsh-team-template'))
  assert.equal(rows.length, 9, 'все шаблоны в каталоге')
  for (const row of rows) {
    assert.equal(row.type, 'button')
    assert.equal(row.props.title, t('titleTemplate'))
    assert.ok(String(row.props['data-template']).length > 0)
  }

  const audit = rows.find((row) => row.props['data-template'] === 'audit')
  audit.props.onClick()
  const auditItem = module.TASK_TEMPLATES.find((item) => item.id === 'audit')
  assert.equal(client.setters[2].value, auditItem.prompt, 'в задачу — текст шаблона с {переменными}')
  assert.equal(client.setters[3].value.researcher, true, 'роли шаблона')
  assert.equal(client.setters[3].value.checker, true)
  assert.equal(client.setters[4].value, auditItem.parallel, 'порядок из шаблона')
  assert.equal(client.setters[5].value, t('templateApplied'), 'уведомление')
  assert.equal(client.setters[15].value, 'audit', 'выбранный шаблон запоминается для подписи')

  // Сетка и адаптив каталога.
  assert.match(css, /\.dsh-team-template\{[^}]*display:flex[^}]*width:100%[^}]*border-radius:12px/)
  assert.match(css, /\.dsh-team-category\{[^}]*height:32px[^}]*border-radius:10px/)
  assert.match(css, /\.dsh-team-templates\{[^}]*grid-template-columns:repeat\(auto-fit/, 'шаблоны — адаптивная сетка')
  assert.match(css, /@media \(max-width:480px\)\{[^@]*\.dsh-team-templates\{grid-template-columns:minmax\(0, 1fr\)\}/, 'на узком экране — одна колонка')
})

test('UI каталога: пустой результат поиска — понятное состояние', () => {
  const empty = renderTeam(client, { search: 'ничего-такого-нет' })
  const rows = findAll(empty.page, (element) => element.props.className?.split(' ').includes('dsh-team-template'))
  assert.equal(rows.length, 0, 'строк нет')
  const state = findAll(empty.page, (element) => element.props.className === 'dsh-team-empty')[0]
  assert.ok(state, 'пустое состояние')
  assert.equal(textsOf(state).join(' ').includes(t('searchEmpty')), true)
})

test('версия 1.4.0, prompts публикуется в пакете', () => {
  assert.equal(PACKAGE_JSON.version, '1.4.0')
  assert.ok(PACKAGE_JSON.files.includes('prompts'), 'package.json публикует prompts')
})
