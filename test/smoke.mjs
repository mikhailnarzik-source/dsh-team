/**
 * Дымовой прогон «Команды»: регистрация, словари, каталог, роли, сборка
 * задания, переменные, свои шаблоны, Markdown и чек-лист — без браузера.
 *
 *   node test/smoke.mjs
 */
import assert from 'node:assert/strict'
import { loadClient, renderTeam, findAll, plain, PACKAGE } from './helpers.mjs'

const client = loadClient()
const { module } = client

/* Регистрация слотов: деталь плагина, main-панель и строка левой панели. */
const detail = client.slots.filter((entry) => entry.options.name === 'plugins.detail.section')
assert.equal(detail.length, 1)
assert.equal(detail[0].options.id, 'dsh-team-detail')
const main = client.slots.find((entry) => entry.options.name === 'main')
assert.ok(main !== undefined, 'main-панель')
assert.equal(main.options.key, 'plugin-team')
const sidebar = client.slots.find((entry) => entry.options.name === 'sidebar.panellist')
assert.ok(sidebar !== undefined, 'строка левой панели по умолчанию закреплена')
assert.equal(sidebar.options.id, 'plugin-team')
assert.equal(sidebar.options.order, 24)

/* Словари: одинаковые ключи, непустые строки в обоих языках. */
const { en, ru } = client.dictionary
const keys = Object.keys(en).sort()
assert.deepEqual(keys, Object.keys(ru).sort(), 'en и ru описывают одни и те же строки')
assert.ok(keys.length > 150, `достаточно подписей: ${keys.length}`)
for (const key of keys) {
  assert.equal(typeof en[key], 'string', `en.${key}`)
  assert.equal(typeof ru[key], 'string', `ru.${key}`)
  assert.ok(en[key].length > 0 && ru[key].length > 0, `${key}: непустые строки`)
}
assert.match(PACKAGE.version, /^\d+\.\d+\.\d+$/)

/* Каталог, роли, этапы, чек-лист. */
assert.equal(module.TASK_TEMPLATES.length, 9)
assert.equal(module.CATEGORIES.length, 8)
assert.equal(module.ROLES.length, 11)
assert.equal(module.STAGES.length, 6)
assert.equal(module.CHECKLIST.length, 7)
assert.equal(module.STATUSES.length, 3)
assert.deepEqual(plain(module.TASK_TEMPLATES.map((item) => item.id)), [
  'audit',
  'release',
  'incident',
  'new-device',
  'migration',
  'research',
  'documentation',
  'review',
  'restore-data',
])

/* Страница рисуется: каркас, вкладки, шаблоны; роли и план — на своей вкладке. */
const { page } = renderTeam(client)
assert.equal(page.type, 'div')
assert.equal(page.props.className, 'dsh-team-page')
assert.equal(page.props.style.maxWidth, 960)
assert.equal(
  findAll(page, (element) => String(element.props.className ?? '').split(' ').includes('dsh-team-template')).length,
  module.TASK_TEMPLATES.length,
)
assert.equal(
  findAll(page, (element) => String(element.props.className ?? '').split(' ').includes('dsh-team-tab')).length,
  module.TABS.length,
)
const rolesPage = renderTeam(client, { tab: 'roles' }).page
assert.equal(
  findAll(rolesPage, (element) => /^dsh-team-role( |$)/.test(String(element.props.className ?? ''))).length,
  module.ROLES.length,
)
assert.deepEqual(
  plain(findAll(rolesPage, (element) => element.props.className === 'dsh-team-plan-step').map((step) => step.props['data-stage'])),
  ['analyze', 'implement', 'verify'],
)

/* Сборка задания: все роли, порядок этапов, чек-лист. */
const allRoles = Object.fromEntries(module.ROLES.map((role) => [role.id, true]))
const request = module.buildRequest({
  task: 'починить синхронизацию в {workspace}, плагин {plugin}',
  roles: allRoles,
  parallel: true,
  checklist: { tests: true },
  values: { workspace: 'E:\\work', plugin: 'dsh-team' },
})
assert.match(request, /починить синхронизацию/)
assert.match(request, /E:\\work/)
assert.match(request, /плагин dsh-team/)
for (const role of module.ROLES) {
  assert.ok(request.includes(client.translate(role.labelKey)), `роль ${role.id} в задании`)
  assert.ok(request.includes(client.translate(role.returnsKey)), `результат ${role.id} в задании`)
}
const stagePositions = plain(module.STAGES.map((stage) => request.indexOf(client.translate(stage.labelKey))))
assert.deepEqual(stagePositions, [...stagePositions].sort((a, b) => a - b), 'этапы по порядку')
assert.ok(request.includes('- [x] '), 'чек-лист с отметкой')
assert.match(request, /параллельно/)

const minimal = module.buildRequest({ task: 'проверить', roles: {}, parallel: false })
assert.match(minimal, /по очереди|без помощников/)

/* Переменные, свои шаблоны, Markdown. */
assert.equal(
  module.renderTemplate('{workspace}/{plugin}/{file}/{session}/{branch}/{date}', {
    workspace: 'W',
    plugin: 'P',
    file: 'F',
    session: 'S',
    branch: 'B',
    date: '2026-12-07',
  }),
  'W/P/F/S/B/2026-12-07',
)
const userTemplate = module.userTemplateFromState({ name: 'Своё', task: 'текст', roles: { doer: true }, parallel: false })
const parsed = module.parseUserTemplates(module.serializeUserTemplates([userTemplate]))
assert.equal(parsed.ok, true)
assert.equal(parsed.templates[0].name, 'Своё')
assert.equal(parsed.templates[0].roles.doer, true)

const markdown = module.buildMarkdown({ task: 'задача', roles: { doer: true, checker: true }, checklist: { tests: true } })
assert.match(markdown, /^# /)
assert.match(markdown, /- \[x\] /)
assert.match(markdown, /## Порядок работы/)

const progress = module.checklistProgress({ tests: true, report: true })
assert.deepEqual({ checked: progress.checked, total: progress.total }, { checked: 2, total: 7 })

console.log('team smoke: OK')
console.log(
  `  шаблонов: ${module.TASK_TEMPLATES.length} | ролей: ${module.ROLES.length} | ` +
    `подписей: ${keys.length} | задание: ${request.split('\n').length} строк`,
)
