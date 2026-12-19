/**
 * 1.4.0: архив истории и пресеты команды.
 *
 * Архив: отдельный ключ localStorage и лимит 20, скрытие с активной доски,
 * переключатель «Показать архив», восстановление с сохранением статуса,
 * approvedAt и моделей. Активные записи по-прежнему ограничены 20.
 * Пресеты: роли + порядок + модели (без текста задачи), сохранение, загрузка,
 * переименование, удаление с подтверждением, лимит 20.
 */
import test from 'node:test'
import assert from 'node:assert/strict'
import { loadClient, renderTeam, findAll, textsOf, plain } from './helpers.mjs'

const client = loadClient()
const module = client.module
const t = client.translate

function entry(task, status = 'sent', at = '2026-12-07T09:05:00.000Z', extra = {}) {
  return {
    task,
    roles: { researcher: true, doer: true },
    parallel: false,
    status,
    at,
    ...extra,
  }
}

/* --- Архив истории ------------------------------------------------------- */

test('moveToArchive: запись уходит с доски в архив, исходные массивы не меняются', () => {
  const active = [entry('a'), entry('b', 'work'), entry('c', 'done')]
  const archive = [entry('old', 'done', '2026-12-01T09:00:00.000Z')]
  const before = JSON.stringify(active)
  const moved = module.moveToArchive(active, archive, active[1])
  assert.equal(JSON.stringify(active), before, 'исходный массив не мутирован')
  assert.deepEqual(plain(moved.entries.map((item) => item.task)), ['a', 'c'], 'запись скрыта с доски')
  assert.equal(moved.archive.length, 2, 'добавлена в архив')
  assert.equal(moved.archive[0].task, 'b')
  assert.equal(moved.archive[0].status, 'work', 'статус сохранён')
  assert.equal(typeof moved.archive[0].archivedAt, 'string')
  assert.equal(archive.length, 1, 'входной архив не мутирован')

  const missing = module.moveToArchive(active, archive, entry('нет такой'))
  assert.equal(missing.entries, active, 'чужой записи нет — возвращается тот же массив')
  assert.equal(missing.archive, archive)

  const restored = module.restoreFromArchive(moved.entries, moved.archive, moved.archive[0])
  assert.deepEqual(plain(restored.entries.map((item) => item.task)), ['b', 'a', 'c'], 'вернулась на доску')
  assert.equal(restored.entries[0].status, 'work', 'статус сохранён')
  assert.equal(restored.entries[0].archivedAt, undefined, 'служебная метка архива снята')
  assert.equal(restored.archive.length, 1)
})

test('архив хранит approvedAt и модели; лимиты: доска 20 + архив 20 = 40', () => {
  const decorated = entry('b', 'work', '2026-12-07T09:10:00.000Z', {
    approvedAt: '2026-12-07T09:00:00.000Z',
    roleModels: { doer: { provider: 'deepseek', model: 'deepseek-chat' } },
  })
  const moved = module.moveToArchive([decorated], [], decorated)
  assert.equal(moved.archive[0].approvedAt, '2026-12-07T09:00:00.000Z')
  assert.deepEqual(plain(moved.archive[0].roleModels), { doer: { provider: 'deepseek', model: 'deepseek-chat' } })
  const restored = module.restoreFromArchive([], moved.archive, moved.archive[0])
  assert.equal(restored.entries[0].approvedAt, '2026-12-07T09:00:00.000Z', 'подтверждение пережило архив')
  assert.deepEqual(plain(restored.entries[0].roleModels), { doer: { provider: 'deepseek', model: 'deepseek-chat' } })

  assert.equal(module.HISTORY_LIMIT, 20)
  assert.equal(module.HISTORY_ARCHIVE_LIMIT, 20)
  const many = Array.from({ length: 30 }, (_, index) => entry(`задание ${index}`, 'sent', `2026-12-07T09:${String(index).padStart(2, '0')}:00.000Z`))
  const ui = loadClient()
  ui.module.writeHistory(many)
  ui.module.writeHistoryArchive(many)
  assert.equal(ui.module.readHistory().length, 20, 'активная история — не больше 20')
  assert.equal(ui.module.readHistoryArchive().length, 20, 'архив — не больше 20')
  assert.equal(JSON.parse(ui.storage.raw('dsh-team:history')).length, 20)
  assert.equal(JSON.parse(ui.storage.raw('dsh-team:history-archive')).length, 20)
})

test('архив: переключатель, кнопки появляются только в режиме архива, восстановление работает', () => {
  const active = [entry('первое'), entry('второе', 'done', '2026-12-07T09:06:00.000Z')]

  // По умолчанию: архив скрыт, у строк доски прежние кнопки (регресс старых тестов).
  const hidden = loadClient()
  let page = renderTeam(hidden, { tab: 'history', history: active }).page
  assert.equal(findAll(page, (element) => element.props['data-archive-toggle'])[0].props.checked, false)
  assert.equal(findAll(page, (element) => element.props['data-archive-restore'] !== undefined).length, 0)
  assert.equal(findAll(page, (element) => element.props['data-archive-action'] !== undefined).length, 0)
  assert.equal(findAll(page, (element) => element.props.className === 'dsh-team-board-row').length, 2)

  // Включаем «Показать архив».
  findAll(page, (element) => element.props['data-archive-toggle'])[0].props.onChange({ target: { checked: true } })
  assert.equal(hidden.setters[19].value, true, 'состояние переключателя')

  // В режиме архива у активных записей есть кнопка «В архив», а пустой архив объясняется.
  const first = loadClient()
  page = renderTeam(first, { tab: 'history', history: active, showArchive: true }).page
  const actions = findAll(page, (element) => element.type === 'button' && element.props['data-archive-action'] !== undefined)
  assert.equal(actions.length, 2, 'кнопка архивирования у каждой активной записи')
  assert.ok(textsOf(page).join(' ').includes(t('archiveEmpty')), 'пустой архив')
  actions[0].props.onClick()
  assert.deepEqual(plain(first.setters[11].value.map((item) => item.task)), ['второе'], 'запись скрыта с доски')
  assert.deepEqual(plain(first.setters[20].value.map((item) => item.task)), ['первое'], 'запись в архиве')
  assert.equal(first.setters[5].value, t('archiveDone'))
  const storedHistory = JSON.parse(first.storage.raw('dsh-team:history'))
  const storedArchive = JSON.parse(first.storage.raw('dsh-team:history-archive'))
  assert.equal(storedHistory.length, 1, 'доска записана')
  assert.equal(storedArchive[0].task, 'первое', 'архив записан отдельно')
  assert.equal(storedArchive[0].status, 'sent')

  // Новая «перезагрузка»: запись видна в архиве, «Восстановить» возвращает её на доску.
  const second = loadClient({ 'dsh-team:history': storedHistory, 'dsh-team:history-archive': storedArchive })
  page = renderTeam(second, {
    tab: 'history',
    showArchive: true,
  }).page
  const items = findAll(page, (element) => element.props['data-archive-item'] !== undefined)
  assert.equal(items.length, 1, 'запись видна в архиве')
  assert.ok(textsOf(items[0]).join(' ').includes('первое'))
  assert.ok(textsOf(page).join(' ').includes(t('archiveToggle').split('{count}')[0].trim()), 'подпись переключателя')
  const restore = findAll(items[0], (element) => element.type === 'button' && element.props['data-archive-restore'] !== undefined)[0]
  assert.ok(restore, 'кнопка восстановления')
  restore.props.onClick()
  assert.equal(second.setters[11].value.length, 2, 'запись вернулась на доску')
  assert.equal(second.setters[20].value.length, 0, 'архив опустел')
  assert.equal(second.setters[5].value, t('archiveRestored'))
  assert.deepEqual(JSON.parse(second.storage.raw('dsh-team:history-archive')), [], 'пустой архив записан')
  assert.equal(JSON.parse(second.storage.raw('dsh-team:history')).some((item) => item.task === 'первое'), true)
})

test('старые данные без архива читаются: архив пуст, история прежняя', () => {
  const ui = loadClient({ 'dsh-team:history': [entry('старое')] })
  assert.equal(ui.module.readHistoryArchive().length, 0)
  assert.equal(ui.module.readHistory().length, 1)
})

/* --- Пресеты команды ----------------------------------------------------- */

test('пресет: роли, порядок и модели сохраняются, текст задачи — нет; лимит 20', () => {
  const preset = module.presetFromState({
    name: '  Команда   ревью ',
    roles: { doer: true, checker: true, researcher: false },
    parallel: false,
    roleModels: { doer: { provider: 'deepseek', model: 'deepseek-chat' } },
  })
  assert.equal(preset.name, 'Команда ревью', 'пробелы схлопнуты')
  assert.equal(preset.roles.doer, true)
  assert.equal(preset.roles.checker, true)
  assert.equal(preset.roles.researcher, false)
  assert.equal(preset.parallel, false)
  assert.equal(preset.roleModels.doer.model, 'deepseek-chat')
  assert.equal('task' in preset, false, 'текст задачи в пресет не входит')
  assert.equal(typeof preset.id, 'string')

  const many = Array.from({ length: 25 }, (_, index) => module.presetFromState({ name: `Пресет ${index}`, roles: { doer: true } }))
  const ui = loadClient()
  ui.module.writePresets(many)
  assert.equal(ui.module.readPresets().length, 20, 'читается не больше 20')
  assert.equal(JSON.parse(ui.storage.raw('dsh-team:presets')).length, 20, 'в хранилище не больше 20')
  assert.equal(ui.module.PRESET_LIMIT, 20)
  assert.equal(module.normalizePresetName('x'.repeat(120)).length, 80, 'длина названия ограничена')
})

test('UI пресетов: сохранить, увидеть после перезагрузки, загрузить в форму', () => {
  const initial = {
    tab: 'roles',
    roles: { doer: true, checker: true },
    parallel: false,
    roleModels: { doer: { provider: 'deepseek', model: 'deepseek-chat' } },
  }
  const typed = loadClient()
  const { page } = renderTeam(typed, initial)
  assert.ok(findAll(page, (element) => element.props['data-preset-save'] !== undefined)[0], 'карточка пресетов')
  assert.ok(textsOf(page).join(' ').includes(t('presetsEmpty')), 'пустое состояние')

  findAll(page, (element) => element.props['data-preset-name'] !== undefined)[0]
    .props.onChange({ target: { value: '  Команда   ревью ' } })
  assert.equal(typed.setters[23].value, '  Команда   ревью ', 'в поле — то, что печатает пользователь')

  // Ререндер с введённым названием (новый клиент — как после ввода в React).
  const saving = loadClient()
  const form = renderTeam(saving, { ...initial, presetName: typed.setters[23].value }).page
  findAll(form, (element) => element.props['data-preset-save'] !== undefined)[0].props.onClick()
  const saved = saving.setters[22].value
  assert.equal(saved.length, 1)
  assert.equal(saved[0].name, 'Команда ревью')
  assert.equal(saved[0].parallel, false)
  assert.equal(saved[0].roles.doer, true)
  assert.equal(saved[0].roles.researcher, false)
  assert.equal(saved[0].roleModels.doer.provider, 'deepseek')
  assert.equal(saving.setters[23].value, '', 'поле названия очищено')
  assert.equal(saving.setters[5].value, t('presetSaved'))

  const stored = JSON.parse(saving.storage.raw('dsh-team:presets'))
  assert.equal(stored[0].name, 'Команда ревью')
  assert.equal(stored[0].roleModels.doer.provider, 'deepseek')
  assert.equal('task' in stored[0], false)

  // Перезагрузка: пресет читается из localStorage и загружается в форму.
  const reloaded = loadClient({ 'dsh-team:presets': stored })
  const screen = renderTeam(reloaded, { tab: 'roles', roles: { researcher: true }, parallel: true })
  const load = findAll(screen.page, (element) => element.type === 'button' && element.props['data-preset-load'] !== undefined)[0]
  assert.ok(load, 'кнопка загрузки пресета')
  load.props.onClick()
  assert.equal(reloaded.setters[3].value.doer, true)
  assert.equal(reloaded.setters[3].value.checker, true)
  assert.equal(reloaded.setters[3].value.researcher, false)
  assert.equal(reloaded.setters[4].value, false, 'порядок из пресета')
  assert.equal(reloaded.setters[21].value.doer.model, 'deepseek-chat', 'модели из пресета')
  assert.equal(reloaded.setters[14].value, 'build', 'переход на сборку')
  assert.equal(reloaded.setters[5].value, t('presetLoaded'))
})

test('пресеты: переименование и удаление с подтверждением, хранение обновляется', () => {
  const preset = module.presetFromState({ name: 'Старое имя', roles: { doer: true }, parallel: true })
  const initial = { tab: 'roles', presets: [preset] }

  // Клик по «✎» открывает режим переименования.
  const renaming = loadClient()
  let { page } = renderTeam(renaming, initial)
  findAll(page, (element) => element.props['data-preset-rename'] === preset.id)[0].props.onClick()
  assert.equal(renaming.setters[24].value, preset.id, 'режим переименования')
  assert.equal(renaming.setters[25].value, 'Старое имя', 'черновик имени')

  // Ввод нового имени и сохранение.
  const editing = loadClient()
  ;({ page } = renderTeam(editing, { ...initial, editingPresetId: preset.id, presetDraftName: 'Старое имя' }))
  const draft = findAll(page, (element) => element.type === 'input' && element.props.value === 'Старое имя')[0]
  assert.ok(draft, 'поле переименования')
  draft.props.onChange({ target: { value: '  Новое   имя ' } })
  assert.equal(editing.setters[25].value, '  Новое   имя ')
  const saving = loadClient()
  ;({ page } = renderTeam(saving, { ...initial, editingPresetId: preset.id, presetDraftName: editing.setters[25].value }))
  findAll(page, (element) => element.props['data-rename-save'] === preset.id)[0].props.onClick()
  assert.equal(saving.setters[22].value[0].name, 'Новое имя')
  assert.equal(saving.setters[24].value, '')
  assert.equal(saving.setters[25].value, '')
  assert.equal(saving.setters[5].value, t('presetRenamed'))
  const storedPresets = JSON.parse(saving.storage.raw('dsh-team:presets'))
  assert.equal(storedPresets[0].name, 'Новое имя')

  // Пустое имя при переименовании не затирает пресет.
  const blank = loadClient({ 'dsh-team:presets': storedPresets })
  ;({ page } = renderTeam(blank, { tab: 'roles', editingPresetId: preset.id, presetDraftName: '   ' }))
  findAll(page, (element) => element.props['data-rename-save'] === preset.id)[0].props.onClick()
  assert.equal(blank.setters[22].called, false, 'список пресетов не перезаписан')
  assert.equal(JSON.parse(blank.storage.raw('dsh-team:presets'))[0].name, 'Новое имя', 'имя не затёрто')
  assert.equal(blank.setters[5].value, t('presetNameNeeded'))
  assert.equal(blank.setters[6].value, 'error')

  // Удаление: первый клик — подтверждение, второй — удаляет.
  const deleting = loadClient({ 'dsh-team:presets': storedPresets })
  ;({ page } = renderTeam(deleting, { tab: 'roles' }))
  findAll(page, (element) => element.props['data-preset-delete'] === preset.id)[0].props.onClick()
  assert.equal(deleting.setters[26].value, preset.id, 'ожидается подтверждение')
  assert.equal(deleting.setters[22].called, false, 'первый клик ничего не удаляет')

  const confirming = loadClient({ 'dsh-team:presets': storedPresets })
  ;({ page } = renderTeam(confirming, { tab: 'roles', pendingPresetDeleteId: preset.id }))
  const confirm = findAll(page, (element) => element.props['data-confirm-preset-delete'] === preset.id)[0]
  assert.ok(confirm, 'кнопка подтверждения')
  confirm.props.onClick()
  assert.equal(confirming.setters[22].value.length, 0, 'пресет удалён')
  assert.equal(confirming.setters[26].value, '')
  assert.equal(confirming.setters[5].value, t('presetDeleted'))
  assert.deepEqual(JSON.parse(confirming.storage.raw('dsh-team:presets')), [])
})

test('пресет без названия получает имя по умолчанию; пустые данные не ломают чтение', () => {
  const ui = loadClient()
  let { page } = renderTeam(ui, { tab: 'roles', roles: { doer: true } })
  findAll(page, (element) => element.props['data-preset-save'] !== undefined)[0].props.onClick()
  assert.equal(ui.setters[22].value.length, 1)
  assert.equal(ui.setters[22].value[0].name, `${t('presetsLabel')} 1`)

  const broken = loadClient({ 'dsh-team:presets': 'не json', 'dsh-team:role-models': { doer: 'строка' }, 'dsh-team:settings': [] })
  assert.deepEqual(plain(broken.module.readPresets()), [])
  assert.deepEqual(plain(broken.module.readRoleModels().doer), { provider: '', model: '' })
  assert.equal(broken.module.readSettings().requireApproval, true, 'битые настройки — подтверждение включено')
  const screen = renderTeam(broken, { tab: 'roles' })
  assert.ok(findAll(screen.page, (element) => element.props['data-preset-save'] !== undefined)[0], 'страница рендерится')
})
