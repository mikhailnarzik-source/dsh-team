/**
 * 1.4.0: реальный выбор провайдера и модели под роль.
 *
 * Проверяется нормализация/валидация полей, миграция старых данных (профиль
 * strong/fast остаётся, provider/model пусты), сохранение в localStorage,
 * восстановление в UI после перезагрузки, явные строки provider/model в
 * задании и Markdown на ru/en и инструкция передавать их инструменту subagent.
 */
import test from 'node:test'
import assert from 'node:assert/strict'
import { loadClient, renderTeam, findAll, textsOf, plain } from './helpers.mjs'

const client = loadClient()
const module = client.module
const t = client.translate

const MODELED = {
  doer: { provider: 'deepseek', model: 'deepseek-chat' },
}

test('нормализация и валидация provider/model: пусто допустимо, мусор и пробелы — нет', () => {
  const models = module.normalizeRoleModels({ doer: { provider: ' deepseek ', model: 'deepseek-chat' } })
  assert.deepEqual(plain(models.doer), { provider: 'deepseek', model: 'deepseek-chat' })
  for (const role of module.ROLES) {
    assert.ok(models[role.id] !== undefined && models[role.id] !== null, `${role.id}: запись есть`)
    assert.deepEqual(
      plain(models[role.id]),
      role.id === 'doer' ? { provider: 'deepseek', model: 'deepseek-chat' } : { provider: '', model: '' },
      `${role.id}: пустые поля по умолчанию`,
    )
    assert.equal(typeof models[role.id].provider, 'string')
    assert.equal(typeof models[role.id].model, 'string')
  }
  assert.deepEqual(plain(models.researcher), { provider: '', model: '' }, 'незаполненная роль — пустые поля')

  assert.equal(module.normalizeModelValue('  deepseek  ', 'provider'), 'deepseek')
  assert.equal(module.normalizeModelValue('', 'provider'), '', 'пустое поле допустимо')
  assert.equal(module.normalizeModelValue('bad provider', 'provider'), '', 'пробел — недопустим')
  assert.equal(module.normalizeModelValue('private value with space', 'model'), '', 'секрет с пробелом не проходит')
  assert.equal(module.normalizeModelValue('x'.repeat(81), 'provider'), '', 'слишком длинный provider')
  assert.equal(module.normalizeModelValue('x'.repeat(121), 'model'), '', 'слишком длинный model')
  assert.equal(module.normalizeModelValue('deepseek/DeepSeek-Chat_v3:latest@beta', 'model'), 'deepseek/DeepSeek-Chat_v3:latest@beta', 'допустимые символы сохраняются')

  assert.equal(module.modelFieldError('', 'provider'), '', 'пустое — без ошибки')
  assert.equal(module.modelFieldError('   ', 'model'), '', 'пробелы — пустое')
  assert.equal(module.modelFieldError('bad provider', 'provider'), 'modelFieldInvalid')
  assert.equal(module.modelFieldError('x'.repeat(81), 'provider'), 'modelFieldLong')
  assert.equal(module.modelFieldError('deepseek-chat', 'model'), '')

  assert.equal(module.compactRoleModels({}), null, 'пустая настройка не пишется в хранилище')
  assert.deepEqual(plain(module.compactRoleModels(MODELED)), MODELED)
})

test('старые данные: профиль strong/fast остаётся, конкретные provider/model пусты', () => {
  const oldHistory = [{ task: 'старое', roles: { doer: true }, parallel: true, status: 'sent', at: '2026-12-01T10:00:00.000Z' }]
  const ui = loadClient({ 'dsh-team:history': oldHistory, 'dsh-team:templates': [{ id: 'u1', name: 'старый', task: 'текст', roles: { doer: true }, parallel: true }] })
  const entry = ui.module.readHistory()[0]
  assert.equal(entry.roles.doer, true)
  assert.equal(entry.roleModels, undefined, 'у старой записи нет выдуманных моделей')
  assert.equal(entry.approvedAt, undefined)
  const models = ui.module.readRoleModels()
  for (const role of ui.module.ROLES) {
    assert.deepEqual(plain(models[role.id]), { provider: '', model: '' })
    assert.ok(['strong', 'fast'].includes(role.modelTier), 'старый профиль роли на месте')
  }
  assert.equal(ui.module.readUserTemplates()[0].task, 'текст', 'старые шаблоны читаются как раньше')
})

test('задание и Markdown: у каждой роли provider/model и инструкция про subagent (ru/en)', () => {
  const check = (mod, dict) => {
    const roles = { researcher: true, doer: true }
    const roleModels = {
      doer: { provider: 'deepseek', model: 'deepseek-chat' },
      researcher: { provider: '', model: '' },
    }
    const request = mod.buildRequest({ task: 'задача', roles, roleModels })
    assert.ok(request.includes(`${dict.roleDoer} — provider: deepseek, model: deepseek-chat`), 'исполнитель: provider/model')
    assert.ok(
      request.includes(`${dict.roleResearcher} — provider: ${dict.modelUnset}, model: ${dict.modelUnset}`),
      'роль без модели явно помечена как «не задан»',
    )
    assert.ok(request.includes(dict.modelAssignmentsLabel), 'заголовок блока моделей')
    assert.ok(request.includes(dict.modelAssignmentNote), 'инструкция агенту')
    assert.ok(request.includes('subagent'), 'назван реальный инструмент')
    assert.ok(request.includes('provider') && request.includes('model'), 'названы параметры инструмента')
    assert.ok(request.includes(dict.modelPlanNote), 'прежняя рекомендация профилей сохранена')

    const markdown = mod.buildMarkdown({ task: 'задача', roles, roleModels })
    assert.ok(markdown.includes(`## ${dict.modelAssignmentsLabel}`), 'Markdown: раздел моделей')
    assert.ok(markdown.includes(`${dict.roleDoer} — provider: deepseek, model: deepseek-chat`))
    assert.ok(markdown.includes(dict.modelAssignmentNote))
  }
  check(module, client.dictionary.ru)
  const enClient = loadClient({}, { locale: 'en' })
  check(enClient.module, enClient.dictionary.en)
})

test('UI ролей: поля provider/model с datalist, подсказкой и aria-invalid', () => {
  const ui = loadClient()
  const { page } = renderTeam(ui, { tab: 'roles', roleModels: { doer: { provider: 'deepseek', model: 'deepseek-chat' } } })
  const provider = findAll(page, (element) => element.props['data-role-provider'] === 'doer')[0]
  const model = findAll(page, (element) => element.props['data-role-model'] === 'doer')[0]
  assert.ok(provider && model, 'поля есть в карточке роли')
  assert.equal(provider.props.value, 'deepseek', 'значение из состояния')
  assert.equal(model.props.value, 'deepseek-chat')
  assert.equal(provider.props.list, 'dsh-team-provider-hints')
  assert.equal(model.props.list, 'dsh-team-model-hints')
  assert.ok(provider.props['aria-label'].includes(t('roleDoer')), 'aria-label называет роль')
  assert.equal(provider.props['aria-invalid'], 'false')
  assert.equal(provider.props.title, t('modelFieldHint'))

  const datalists = findAll(page, (element) => element.type === 'datalist')
  assert.ok(datalists.length >= 2, 'datalist подсказок')
  const providerOptions = findAll(datalists[0], (element) => element.type === 'option')
  assert.ok(providerOptions.length >= 3, 'подсказки провайдеров')
  assert.ok(providerOptions.some((option) => option.props.value === 'deepseek'))
  const modelOptions = findAll(datalists[1], (element) => element.type === 'option')
  assert.ok(modelOptions.some((option) => option.props.value === 'deepseek-chat'))

  // Пустые поля у роли без настроек — но сами поля отрисованы.
  const empty = findAll(page, (element) => element.props['data-role-provider'] === 'researcher')[0]
  assert.equal(empty.props.value, '')
})

test('UI: ввод сохраняется в localStorage, переживает перезагрузку, ошибка не пишется', () => {
  // Первый ввод: только провайдер. Каждый следующий рендер — новый клиент,
  // как после перезагрузки страницы.
  const first = loadClient()
  let { page } = renderTeam(first, { tab: 'roles', roleModels: { doer: { provider: '', model: '' } } })
  findAll(page, (element) => element.props['data-role-provider'] === 'doer')[0]
    .props.onChange({ target: { value: 'deepseek' } })
  assert.equal(first.setters[21].value.doer.provider, 'deepseek', 'состояние обновлено')
  let stored = JSON.parse(first.storage.raw('dsh-team:role-models'))
  assert.equal(stored.doer.provider, 'deepseek')
  assert.equal(stored.doer.model, '', 'пустая модель не теряется как ключ роли')

  // «Перезагрузка»: провайдер восстановлен из localStorage, модель ещё пуста.
  const second = loadClient({ 'dsh-team:role-models': stored })
  ;({ page } = renderTeam(second, { tab: 'roles' }))
  assert.equal(findAll(page, (element) => element.props['data-role-provider'] === 'doer')[0].props.value, 'deepseek')
  assert.equal(findAll(page, (element) => element.props['data-role-model'] === 'doer')[0].props.value, '')
  findAll(page, (element) => element.props['data-role-model'] === 'doer')[0]
    .props.onChange({ target: { value: 'deepseek-chat' } })
  assert.equal(second.setters[21].value.doer.model, 'deepseek-chat')
  stored = JSON.parse(second.storage.raw('dsh-team:role-models'))
  assert.deepEqual(stored.doer, { provider: 'deepseek', model: 'deepseek-chat' })

  // Ещё одна «перезагрузка»: оба поля на месте.
  const third = loadClient({ 'dsh-team:role-models': stored })
  const screen = renderTeam(third, { tab: 'roles' })
  assert.equal(findAll(screen.page, (element) => element.props['data-role-provider'] === 'doer')[0].props.value, 'deepseek')
  assert.equal(findAll(screen.page, (element) => element.props['data-role-model'] === 'doer')[0].props.value, 'deepseek-chat')

  // Некорректное значение: видимая ошибка в карточке, поле не очищается.
  const invalid = loadClient()
  ;({ page } = renderTeam(invalid, {
    tab: 'roles',
    roleModels: { doer: { provider: 'bad provider', model: 'deepseek-chat' } },
  }))
  const error = findAll(page, (element) => element.props['data-role-error'] === 'doer')[0]
  assert.ok(error, 'ошибка показана в карточке')
  assert.equal(textsOf(error).join(''), t('modelFieldInvalid'))
  assert.equal(findAll(page, (element) => element.props['data-role-provider'] === 'doer')[0].props['aria-invalid'], 'true')
  assert.equal(findAll(page, (element) => element.props['data-role-model'] === 'doer')[0].props.value, 'deepseek-chat', 'соседнее поле не сброшено')

  // Некорректный ввод не попадает в localStorage (но остаётся в состоянии поля).
  const typing = loadClient()
  ;({ page } = renderTeam(typing, {
    tab: 'roles',
    roleModels: { doer: { provider: 'deepseek', model: 'deepseek-chat' } },
  }))
  findAll(page, (element) => element.props['data-role-provider'] === 'doer')[0]
    .props.onChange({ target: { value: 'bad provider' } })
  assert.equal(typing.setters[21].value.doer.provider, 'bad provider', 'в поле остаётся то, что печатает пользователь')
  assert.deepEqual(
    JSON.parse(typing.storage.raw('dsh-team:role-models')),
    { doer: { provider: '', model: 'deepseek-chat' } },
    'невалидный provider не сохраняется, валидная модель остаётся',
  )
})

test('сводка плана: роли с provider/model и порядок без моделей-«фантомов»', () => {
  const ui = loadClient()
  const { page } = renderTeam(ui, {
    task: 'Проверить синхронизацию',
    roles: { researcher: true, doer: true },
    roleModels: MODELED,
    values: { date: '2026-12-19' },
  })
  const rows = findAll(page, (element) => element.props['data-plan-model'] !== undefined)
  assert.deepEqual(rows.map((row) => row.props['data-plan-model']), ['researcher', 'doer'])
  const text = textsOf(page).join(' ')
  assert.ok(text.includes(`${t('roleDoer')} — provider: deepseek, model: deepseek-chat`), 'сводка показывает модель исполнителя')
  assert.ok(text.includes(`${t('roleResearcher')} — provider: ${t('modelUnset')}, model: ${t('modelUnset')}`), 'незаданная модель честно помечена')
  assert.ok(text.includes(t('planSummaryOrder').split('{order}')[0].trim()), 'в сводке есть порядок')
})
