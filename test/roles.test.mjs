/**
 * F3 и F4: зависимости этапов и не меньше десяти ролей.
 *
 * Проверяется:
 *  - 11 ролей, у каждой есть «что делает» и «что вернёт» на двух языках;
 *  - этапы фиксированы: анализ → проектирование → реализация → проверка →
 *    выпуск → сводка, у каждого есть роли;
 *  - buildPlan строит порядок по зависимостям, роли одного этапа — ветви;
 *  - в собранном задании этапы идут в правильном порядке, роли описаны;
 *  - порядок не зависит от порядка ключей в объекте ролей;
 *  - U3: шаблон с ролями из разных этапов даёт правильный порядок.
 */
import test from 'node:test'
import assert from 'node:assert/strict'
import { loadClient, renderTeam, findAll, textsOf, plain } from './helpers.mjs'

const client = loadClient()
const module = client.module
const t = client.translate
const STAGE_ORDER = ['analyze', 'design', 'implement', 'verify', 'deliver', 'summary']

/** Позиция подстроки: для проверки порядка этапов в тексте. */
const positionOf = (text, needle) => {
  const index = text.indexOf(needle)
  assert.notEqual(index, -1, `в тексте нет «${needle}»`)
  return index
}

test('роли: не меньше десяти, у каждой описание и результат', () => {
  assert.ok(Array.isArray(module.ROLES))
  assert.ok(module.ROLES.length >= 10, 'минимум десять ролей')
  assert.equal(module.ROLES.length, 11)
  assert.equal(new Set(module.ROLES.map((role) => role.id)).size, module.ROLES.length, 'id уникальны')
  assert.equal(new Set(module.ROLES.map((role) => role.icon)).size, module.ROLES.length, 'иконки уникальны')

  // Старые id сохранены: по ним собираются шаблоны и история прежних версий.
  for (const legacy of ['researcher', 'doer', 'checker']) {
    assert.ok(module.ROLES.some((role) => role.id === legacy), `роль ${legacy} сохранена`)
  }

  for (const role of module.ROLES) {
    assert.ok(STAGE_ORDER.includes(role.stage), `${role.id}: этап из списка`)
    for (const key of [role.labelKey, role.doesKey, role.returnsKey]) {
      assert.equal(typeof key, 'string')
      assert.equal(typeof client.dictionary.ru[key], 'string', `${role.id}: ru ${key}`)
      assert.equal(typeof client.dictionary.en[key], 'string', `${role.id}: en ${key}`)
      assert.ok(client.dictionary.ru[key].length >= 6, `${role.id}: содержательный русский текст ${key}`)
    }
    assert.notEqual(client.dictionary.ru[role.doesKey], client.dictionary.ru[role.returnsKey], `${role.id}: «делает» ≠ «вернёт»`)
  }
})

test('этапы: фиксированный порядок, каждый этап с ролями', () => {
  assert.deepEqual(plain(module.STAGES.map((stage) => stage.id)), STAGE_ORDER)
  for (const stage of module.STAGES) {
    assert.equal(typeof client.dictionary.ru[stage.labelKey], 'string', `этап ${stage.id}: подпись`)
    assert.ok(module.ROLES.some((role) => role.stage === stage.id), `этап ${stage.id}: есть роли`)
  }
  assert.equal(module.CHECKLIST.length, 7, 'чек-лист результата из семи пунктов')
})

test('buildPlan: порядок этапов по зависимостям, роли одного этапа — одна ветвь', () => {
  const plan = module.buildPlan({ doer: true, designer: true, researcher: true })
  assert.deepEqual(plain(plan.map((group) => group.stage.id)), ['analyze', 'design', 'implement'])
  assert.deepEqual(plain(plan.map((group) => group.roles.map((role) => role.id))), [['researcher'], ['designer'], ['doer']])

  const independent = module.buildPlan({ doer: true, designer: true, researcher: true, tester: true, release: true, integrator: true })
  assert.deepEqual(
    plain(independent.map((group) => group.stage.id)),
    ['analyze', 'design', 'implement', 'verify', 'deliver', 'summary'],
  )

  const branch = module.buildPlan({ tester: true, checker: true, security: true })
  assert.equal(branch.length, 1, 'все роли одного этапа — одна группа')
  assert.equal(branch[0].stage.id, 'verify')
  assert.deepEqual(plain(branch[0].roles.map((role) => role.id)), ['tester', 'checker', 'security'])

  assert.equal(module.buildPlan({}).length, 0, 'без ролей плана нет')
  assert.equal(module.buildPlan([]).length, 0, 'массив ролей тоже понимается')
  assert.equal(JSON.stringify(module.buildPlan(['doer'])), JSON.stringify(module.buildPlan({ doer: true })), 'массив и объект дают одно')
})

test('порядок не зависит от порядка ключей: implement → design → analyze всё равно даёт анализ первым', () => {
  const first = module.buildRequest({ task: 'задача', roles: { doer: true, designer: true, researcher: true } })
  const second = module.buildRequest({ task: 'задача', roles: { researcher: true, designer: true, doer: true } })
  assert.equal(first, second)
  assert.ok(
    positionOf(first, t('stageAnalyze')) < positionOf(first, t('stageDesign')),
    'анализ раньше проектирования',
  )
  assert.ok(
    positionOf(first, t('stageDesign')) < positionOf(first, t('stageImplement')),
    'проектирование раньше реализации',
  )
})

test('U3: buildRequest — этапы по порядку, роли с описанием, правило и финал', () => {
  const request = module.buildRequest({
    task: 'починить синхронизацию',
    roles: { doer: true, designer: true, researcher: true, tester: true, checker: true, release: true, integrator: true },
    parallel: true,
  })

  for (const stage of module.STAGES) {
    assert.ok(request.includes(t(stage.labelKey)), `в задании есть этап «${t(stage.labelKey)}»`)
  }
  const order = ['analyze', 'design', 'implement', 'verify', 'deliver', 'summary'].map((id) => {
    const stage = module.STAGES.find((item) => item.id === id)
    return positionOf(request, t(stage.labelKey))
  })
  assert.deepEqual([...order], [...order].sort((a, b) => a - b), 'этапы в тексте по порядку зависимостей')

  assert.ok(request.includes(t('roleResearcher')), 'роль исследователя')
  assert.ok(request.includes(t('roleDesigner')) && request.includes(t('roleDoer')), 'архитектор и исполнитель')
  assert.ok(request.includes(t('roleResearcherDoes')), 'что делает роль')
  assert.ok(request.includes(t('roleResearcherReturns')), 'что вернёт роль')
  assert.ok(request.includes(t('orderRule')), 'правило порядка')
  assert.ok(request.includes(t('finalLine')), 'финальная строка')
  assert.ok(request.includes(t('planParallel')), 'роли одного этапа помечены параллельными')
  assert.ok(request.includes('- [ ] '), 'чек-лист результата в задании')
  assert.ok(request.includes('починить синхронизацию'))
})

test('порядок внутри этапа: параллельно и по очереди — разные строки', () => {
  const parallel = module.buildRequest({ task: 'x', roles: { tester: true, checker: true }, parallel: true })
  const sequential = module.buildRequest({ task: 'x', roles: { tester: true, checker: true }, parallel: false })
  const tester = `${t('roleTester')} (${t('modelFast')})`
  const checker = `${t('roleChecker')} (${t('modelStrong')})`
  assert.ok(parallel.includes(`${t('planParallel')}: ${tester}, ${checker}`))
  assert.ok(sequential.includes(`${t('planSequential')}: ${tester} → ${checker}`))
  assert.notEqual(parallel, sequential)
})

test('buildRequestParts: подставленные значения помечены, пустые — pending', () => {
  const lines = module.buildRequestParts({
    task: 'Папка {workspace}, плагин {plugin}, файл {file}, ветка {branch}, сессия {session}',
    roles: { researcher: true },
    values: { workspace: 'E:\\work', plugin: 'dsh-team', file: 'src/client.js', branch: 'main', session: '' },
  })
  const parts = Array.from(lines.flat())
  const values = parts.filter((part) => part.kind === 'value').map((part) => part.text)
  const pending = parts.filter((part) => part.kind === 'pending').map((part) => part.text)
  assert.deepEqual(values, ['E:\\work', 'dsh-team', 'src/client.js', 'main'], 'подставленные значения помечены')
  assert.deepEqual(pending, ['{session}'], 'пустое значение осталось плейсхолдером')
  assert.equal(module.buildRequest({ task: 'дата {date}', roles: {} }).includes('{date}'), false, 'дата подставляется всегда')
})

test('UI ролей и порядка: 11 карточек, этапы в панели по порядку', () => {
  const { page, css } = renderTeam(client, { tab: 'roles' })
  const roleCards = findAll(page, (element) => /^dsh-team-role( |$)/.test(String(element.props.className ?? '')))
  assert.equal(roleCards.length, module.ROLES.length, 'карточка на каждую роль')
  for (const [index, card] of roleCards.entries()) {
    const role = module.ROLES[index]
    assert.equal(card.props['data-role'], role.id)
    const checkbox = findAll(card, (element) => element.type === 'input' && element.props.type === 'checkbox')[0]
    assert.ok(checkbox, `${role.id}: чекбокс`)
    const text = textsOf(card).join(' ')
    assert.ok(text.includes(t(role.labelKey)), `${role.id}: имя`)
    assert.ok(text.includes(t(role.doesKey)), `${role.id}: что делает`)
    assert.ok(text.includes(t(role.returnsKey)), `${role.id}: что вернёт`)
    assert.ok(text.includes(t(module.STAGES.find((stage) => stage.id === role.stage).labelKey)), `${role.id}: этап`)
  }

  checkboxToggle: {
    const doer = roleCards.find((card) => card.props['data-role'] === 'doer')
    const checkbox = findAll(doer, (element) => element.type === 'input')[0]
    checkbox.props.onChange()
    assert.equal(client.setters[3].value.doer, false, 'роль снимается')
  }

  const steps = findAll(page, (element) => element.props.className === 'dsh-team-plan-step')
  // По умолчанию выбраны исследователь, исполнитель и проверяющий.
  assert.deepEqual(steps.map((step) => step.props['data-stage']), ['analyze', 'implement', 'verify'], 'этапы по порядку')
  for (const step of steps) {
    assert.ok(findAll(step, (element) => element.props.className === 'dsh-team-plan-chip').length >= 1)
  }
  assert.match(css, /\.dsh-team-plan-step\{[^}]*display:flex/, 'шаг плана — строка')
  assert.match(css, /\.dsh-team-roles\{[^}]*repeat\(auto-fit, minmax\(min\(100%, 232px\), 1fr\)\)/, 'сетка ролей auto-fit')
  assert.match(css, /\.dsh-team-role\.is-selected\{[^}]*brand-primary/, 'выбранная роль подсвечена')
})

test('профили моделей ролей: modelTier strong/fast у каждой роли, формат roles не меняется', () => {
  const expected = {
    researcher: 'strong',
    analyst: 'strong',
    data: 'fast',
    designer: 'strong',
    doer: 'fast',
    tester: 'fast',
    checker: 'strong',
    security: 'strong',
    writer: 'fast',
    release: 'fast',
    integrator: 'strong',
  }
  assert.deepEqual(
    plain(Object.fromEntries(module.ROLES.map((role) => [role.id, role.modelTier]))),
    expected,
    'у каждой роли осмысленный профиль модели',
  )
  for (const key of ['modelStrong', 'modelFast', 'modelTierHint', 'modelPlanNote']) {
    assert.equal(typeof client.dictionary.ru[key], 'string', `ru ${key}`)
    assert.equal(typeof client.dictionary.en[key], 'string', `en ${key}`)
  }
  assert.equal(client.dictionary.ru.modelStrong, 'Сильная модель')
  assert.equal(client.dictionary.ru.modelFast, 'Быстрая модель')

  const flags = module.normalizeRoles({ researcher: true, doer: true })
  assert.deepEqual(plain(Object.keys(flags).sort()), plain(module.ROLES.map((role) => role.id).sort()), 'флаги ролей — только id ролей')
  for (const value of Object.values(flags)) assert.equal(typeof value, 'boolean')
})

test('задание и Markdown: рекомендации моделей в строках этапов и отдельным абзацем (ru/en)', () => {
  const check = (mod, dict) => {
    const roles = { researcher: true, doer: true, checker: true }
    const request = mod.buildRequest({ task: 'задача', roles, parallel: true })
    assert.ok(request.includes(`${dict.roleResearcher} (${dict.modelStrong})`), 'роль с сильной моделью в строке этапа')
    assert.ok(request.includes(`${dict.roleDoer} (${dict.modelFast})`), 'роль с быстрой моделью в строке этапа')
    assert.ok(request.includes(dict.modelPlanNote), 'абзац-инструкция про модели в задании')
    assert.ok(request.includes(dict.modelTierHint) === false, 'подсказка UI не попадает в задание')
    const markdown = mod.buildMarkdown({ task: 'задача', roles })
    assert.ok(markdown.includes(`${dict.roleResearcher} (${dict.modelStrong})`), 'Markdown: роль с профилем')
    assert.ok(markdown.includes(`${dict.roleDoer} (${dict.modelFast})`), 'Markdown: роль с профилем')
    assert.ok(markdown.includes(dict.modelPlanNote), 'Markdown: абзац-инструкция')
    // Рекомендация — обычные plain-части, подстановки не задеты.
    const lines = mod.composeRequest({ task: 'папка {workspace}', roles, values: { workspace: 'W' } })
    const note = lines.find((parts) => parts.map((part) => part.text).join('') === dict.modelPlanNote)
    assert.ok(note, 'строка-инструкция в composeRequest')
    assert.ok(note.every((part) => part.kind === 'plain'), 'инструкция — plain-части')
    const taskLine = lines.find((parts) => parts.map((part) => part.text).join('').startsWith(`${dict.taskLabel}: `))
    assert.ok(taskLine.some((part) => part.kind === 'value' && part.text === 'W'), 'подстановка значений не сломана')
  }
  check(module, client.dictionary.ru)
  const enClient = loadClient({}, { locale: 'en' })
  check(enClient.module, enClient.dictionary.en)
})

test('UI ролей: бейдж «Сильная/Быстрая модель» с пояснением и профиль в чипах плана', () => {
  const { page, css } = renderTeam(loadClient(), { tab: 'roles' })
  const cards = findAll(page, (element) => /^dsh-team-role( |$)/.test(String(element.props.className ?? '')))
  assert.equal(cards.length, module.ROLES.length)
  for (const [index, card] of cards.entries()) {
    const role = module.ROLES[index]
    const badge = findAll(card, (element) => element.props['data-model-tier'] !== undefined && String(element.props.className ?? '').includes('dsh-team-role-tier'))[0]
    assert.ok(badge, `${role.id}: бейдж модели`)
    assert.equal(badge.props['data-model-tier'], role.modelTier)
    assert.ok(textsOf(badge).join('').includes(t(role.modelTier === 'strong' ? 'modelStrong' : 'modelFast')), `${role.id}: подпись модели`)
    assert.equal(badge.props.title, t('modelTierHint'), `${role.id}: title — это рекомендация, а не выбор модели`)
  }
  const chips = findAll(page, (element) => element.props.className === 'dsh-team-plan-chip')
  assert.ok(chips.length >= 3)
  for (const chip of chips) {
    assert.ok(['strong', 'fast'].includes(chip.props['data-model-tier']), 'чип плана знает профиль')
    assert.ok(textsOf(chip).join('').includes('(') === false, 'профиль в чипе через разделитель, не скобки')
    assert.ok(textsOf(chip).join('').includes(' · '), 'в чипе есть подпись модели')
    assert.equal(chip.props.title, t('modelTierHint'))
  }
  assert.match(css, /\.dsh-team-role-tier\{/, 'стиль бейджа')
  assert.match(css, /\.dsh-team-role-tier\.is-strong\{[^}]*brand-primary/, 'сильная модель подсвечена темой')

  // Подсказка вкладки объясняет, что это рекомендация, а не переключение модели.
  const hint = findAll(page, (element) => element.props.className === 'dsh-team-hint is-plain')[0]
  assert.ok(textsOf(hint).join('').includes('не переключение модели'))
  // В предпросмотре задания видна инструкция про модели.
  const preview = renderTeam(loadClient(), { task: 'задача', roles: { researcher: true, doer: true } })
  const pre = findAll(preview.page, (element) => element.props.className === 'dsh-team-pre')[0]
  assert.ok(textsOf(pre).join('').includes(t('modelPlanNote')), 'инструкция про модели в предпросмотре')
})
