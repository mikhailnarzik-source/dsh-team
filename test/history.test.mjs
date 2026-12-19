/**
 * F7: история как доска «отправлено → в работе → готово» и повтор.
 *
 * Проверяется:
 *  - статусы и переходы sent → work → done (done дальше не идёт);
 *  - три колонки доски, записи в своих колонках, пустая колонка с «—»;
 *  - кнопка «→/✓» двигает статус и пишет историю в localStorage;
 *  - кнопка «↻» возвращает задачу, роли и порядок в поля;
 *  - копирование задания создаёт запись со статусом «отправлено»;
 *  - старая история без статуса читается как «отправлено», лимит 20;
 *  - пустая история — понятное состояние.
 */
import test from 'node:test'
import assert from 'node:assert/strict'
import {
  loadClient,
  renderTeam,
  findAll,
  textsOf,
  buttonByTitle,
  flush,
  plain,
} from './helpers.mjs'

const client = loadClient()
const module = client.module
const t = client.translate

function historyEntry(task, status, at) {
  return {
    task,
    roles: { researcher: true, doer: status !== 'sent', checker: true },
    parallel: status === 'sent',
    status,
    at,
  }
}

const HISTORY = [
  historyEntry('Отправленное задание: ревью синхронизации', 'sent', '2026-12-07T09:05:00.000Z'),
  historyEntry('Задание в работе: миграция данных', 'work', '2026-12-07T09:10:00.000Z'),
  historyEntry('Готовое задание: релиз плагина', 'done', '2026-12-07T09:15:00.000Z'),
]

test('статусы доски: sent → work → done, дальше не идёт', () => {
  assert.deepEqual(plain(module.STATUSES.map((status) => status.id)), ['sent', 'work', 'done'])
  assert.equal(module.normalizeStatus('sent'), 'sent')
  assert.equal(module.normalizeStatus('work'), 'work')
  assert.equal(module.normalizeStatus('done'), 'done')
  assert.equal(module.normalizeStatus('unknown'), 'sent', 'битый статус — «отправлено»')
  assert.equal(module.normalizeStatus(undefined), 'sent')
  assert.equal(module.advanceStatus('sent'), 'work')
  assert.equal(module.advanceStatus('work'), 'done')
  assert.equal(module.advanceStatus('done'), null, 'готово — финал')
  assert.equal(module.advanceStatus('unknown'), 'work')
})

test('доска: три колонки, записи в своих колонках, пустая колонка с «—»', () => {
  const ui = loadClient()
  const { page } = renderTeam(ui, { tab: 'history', history: HISTORY })
  const columns = findAll(page, (element) => element.props.className === 'dsh-team-board-col')
  assert.deepEqual(columns.map((column) => column.props['data-status']), ['sent', 'work', 'done'])

  for (const [index, status] of ['sent', 'work', 'done'].entries()) {
    const rows = findAll(columns[index], (element) => element.props.className === 'dsh-team-board-row')
    assert.equal(rows.length, 1, `в колонке ${status} одна запись`)
    assert.equal(rows[0].props.className, 'dsh-team-board-row')
    assert.ok(findAll(rows[0], (element) => element.props.className === 'dsh-team-board-time')[0], 'время')
    const texts = findAll(rows[0], (element) => element.props.className === 'dsh-team-board-text')[0]
    assert.equal(textsOf(texts).join(''), HISTORY[index].task, 'текст записи')
    const count = findAll(columns[index], (element) => element.props.className === 'dsh-team-board-count')[0]
    assert.equal(textsOf(count).join(''), '1')
  }

  // Колонка без записей: короткая заглушка, а не пустота.
  const empty = renderTeam(loadClient(), { tab: 'history', history: [HISTORY[0]] })
  const doneColumn = findAll(empty.page, (element) => element.props['data-status'] === 'done')[0]
  assert.ok(findAll(doneColumn, (element) => element.props.className === 'dsh-team-board-empty')[0], 'заглушка пустой колонки')

  const css = empty.css
  assert.match(css, /\.dsh-team-board\{[^}]*grid-template-columns:repeat\(3, minmax\(0, 1fr\)\)/, 'три колонки')
  assert.match(css, /\.dsh-team-board-list\{[^}]*max-height:220px[^}]*overflow-y:auto/, 'список колонки прокручивается')
  assert.match(css, /@media \(max-width:640px\)\{[^@]*\.dsh-team-board\{grid-template-columns:minmax\(0, 1fr\)\}/, 'на 640 — одна колонка')
})

test('кнопка статуса двигает отправлено → в работе и пишет в localStorage', () => {
  const ui = loadClient()
  const { page } = renderTeam(ui, { tab: 'history', history: HISTORY })
  const sentColumn = findAll(page, (element) => element.props['data-status'] === 'sent')[0]
  const row = findAll(sentColumn, (element) => element.props.className === 'dsh-team-board-row')[0]
  const buttons = findAll(row, (element) => element.type === 'button')
  assert.equal(buttons.length, 2, 'в отправленном: в работу и повторить')
  assert.equal(buttons[0].props.title, `${t('advanceWork')}: ${HISTORY[0].task}`)
  assert.equal(buttons[0].props['aria-label'], `${t('advanceWork')}: ${HISTORY[0].task}`, 'aria-label называет задачу')
  assert.equal(buttons[1].props.title, `${t('historyRepeatTitle')}: ${HISTORY[0].task}`)
  assert.equal(buttons[1].props['aria-label'], `${t('repeat')}: ${HISTORY[0].task}`, 'повтор называет задачу')
  buttons[0].props.onClick()
  const next = ui.setters[11].value
  assert.equal(next.find((entry) => entry.task === HISTORY[0].task).status, 'work', 'статус обновлён')
  const stored = JSON.parse(ui.storage.raw('dsh-team:history'))
  assert.equal(stored.find((entry) => entry.task === HISTORY[0].task).status, 'work', 'история записана')
  assert.equal(ui.setters[5].value, t('historyAdvanced'))

  // В «готово» кнопки перехода нет, только повтор.
  const doneColumn = findAll(page, (element) => element.props['data-status'] === 'done')[0]
  const doneRow = findAll(doneColumn, (element) => element.props.className === 'dsh-team-board-row')[0]
  const doneButtons = findAll(doneRow, (element) => element.type === 'button')
  assert.equal(doneButtons.length, 1, 'у готовой записи только «Повторить»')
  assert.equal(doneButtons[0].props.title, `${t('historyRepeatTitle')}: ${HISTORY[2].task}`)
  assert.equal(doneButtons[0].props['aria-label'], `${t('repeat')}: ${HISTORY[2].task}`)
})

test('повтор одним кликом: задача, роли и порядок возвращаются в поля', () => {
  const ui = loadClient()
  const { page } = renderTeam(ui, { tab: 'history', history: HISTORY })
  const doneColumn = findAll(page, (element) => element.props['data-status'] === 'done')[0]
  const row = findAll(doneColumn, (element) => element.props.className === 'dsh-team-board-row')[0]
  const repeat = findAll(row, (element) => element.type === 'button')[0]
  repeat.props.onClick()
  assert.equal(ui.setters[2].value, HISTORY[2].task, 'задача вернулась')
  assert.equal(ui.setters[3].value.researcher, true, 'роли вернулись')
  assert.equal(ui.setters[3].value.doer, true)
  assert.equal(ui.setters[4].value, false, 'порядок вернулся')
  assert.equal(ui.setters[5].value, '', 'уведомление сброшено')
})

test('копирование задания создаёт запись «отправлено» на доске', async () => {
  const ui = loadClient()
  const task = 'Проверить доску истории и повтор задания.'
  const { page } = renderTeam(ui, { task, roles: { researcher: true, checker: true }, parallel: false })
  const copy = buttonByTitle(page, t('titleCopy'))
  copy.props.onClick()
  await flush()
  assert.equal(ui.clipboard.length, 1, 'задание в буфере')
  const entries = ui.setters[11].value
  assert.equal(entries.length, 1)
  assert.equal(entries[0].task, task)
  assert.equal(entries[0].status, 'sent', 'новая запись — «отправлено»')
  assert.equal(entries[0].parallel, false)
  assert.equal(ui.setters[5].value, t('copied'))
  const stored = JSON.parse(ui.storage.raw('dsh-team:history'))
  assert.equal(stored[0].task, task)
  assert.equal(stored[0].status, 'sent')
})

test('старая история без статуса читается как «отправлено», лимит 20', () => {
  const old = [{ task: 'без статуса', roles: { researcher: true }, parallel: false, at: '2026-11-01T10:00:00.000Z' }]
  const ui = loadClient({ 'dsh-team:history': old })
  const entries = ui.module.readHistory()
  assert.equal(entries.length, 1)
  assert.equal(entries[0].status, 'sent', 'статус по умолчанию')
  assert.equal(entries[0].roles.researcher, true)
  assert.equal(entries[0].parallel, false)
  assert.equal(entries[0].roles.doer, false, 'роли дополнены до полного набора')

  const many = Array.from({ length: 30 }, (_, index) => historyEntry(`задание ${index}`, 'sent', '2026-12-07T09:00:00.000Z'))
  const clipped = loadClient({ 'dsh-team:history': many }).module.readHistory()
  assert.equal(clipped.length, 20, 'в истории не больше 20 записей')
})

test('пустая история — состояние с иконкой и подсказкой', () => {
  const ui = loadClient()
  const { page } = renderTeam(ui, { tab: 'history' })
  const empty = findAll(page, (element) => element.props.className === 'dsh-team-history-empty')[0]
  assert.ok(empty, 'пустое состояние')
  const icon = findAll(empty, (element) => element.props.className === 'dsh-team-history-empty-icon')[0]
  assert.equal(textsOf(icon).join(''), '🕘')
  assert.ok(textsOf(empty).join(' ').includes(t('historyEmpty')))
})

/* --- Живые статусы по списку сессий ------------------------------------- */

const LIVE_LIST = {
  ids: ['s-run', 's-idle', 's-unknown'],
  byId: {
    's-run': { id: 's-run', running: true, agentAvailable: true, updatedAt: 500 },
    's-idle': { id: 's-idle', running: false, agentAvailable: true, updatedAt: 400 },
    's-unknown': { id: 's-unknown', running: false, agentAvailable: false },
  },
}

function liveProps(list) {
  return { useSessions: (selector) => selector(list) }
}

function liveEntry(task, status, sessionId) {
  const entry = historyEntry(task, status, '2026-12-07T09:20:00.000Z')
  if (sessionId !== undefined) entry.sessionId = sessionId
  return entry
}

test('живой статус: running / idle / unknown и ничего без sessionId', () => {
  assert.equal(module.liveStatus(LIVE_LIST, 's-run'), 'running')
  assert.equal(module.liveStatus(LIVE_LIST, 's-idle'), 'idle')
  assert.equal(module.liveStatus(LIVE_LIST, 's-unknown'), 'unknown', 'агент недоступен — нет данных о ходе')
  assert.equal(module.liveStatus(LIVE_LIST, 'missing'), 'unknown', 'неизвестная сессия не ломает рендер')
  assert.equal(module.liveStatus(null, 's-run'), 'unknown', 'без списка сессий — нет данных')
  assert.equal(module.liveStatus(LIVE_LIST, undefined), null, 'без sessionId живого статуса нет')
  assert.equal(module.liveStatus(LIVE_LIST, ''), null)
})

test('авто-переход sent → work только для выполняющейся сессии; done и без сессии не трогаем', () => {
  const entries = [
    liveEntry('отправлено, сессия идёт', 'sent', 's-run'),
    liveEntry('отправлено, сессия простаивает', 'sent', 's-idle'),
    liveEntry('отправлено, сессия неизвестна', 'sent', 's-unknown'),
    liveEntry('отправлено, сессии нет', 'sent'),
    liveEntry('уже в работе', 'work', 's-run'),
    liveEntry('готово, сессия идёт', 'done', 's-run'),
  ]
  const next = module.promoteRunningHistory(entries, LIVE_LIST)
  assert.deepEqual(plain(next.map((entry) => entry.status)), ['work', 'sent', 'sent', 'sent', 'work', 'done'])
  assert.equal(next[0].sessionId, 's-run', 'sessionId сохранён')
  assert.equal(module.promoteRunningHistory(next, LIVE_LIST), next, 'повторный вызов ничего не меняет')
  assert.equal(module.promoteRunningHistory(entries, null), entries, 'без списка сессий история не меняется')
  assert.equal(module.countRunning(entries, LIVE_LIST), 3, 'счётчик считает все выполняющиеся записи')
})

test('история: live-чип на карточке, счётчик и отсутствие чипа без sessionId', () => {
  const ui = loadClient()
  const history = [
    liveEntry('идёт', 'sent', 's-run'),
    liveEntry('простаивает', 'work', 's-idle'),
    liveEntry('нет данных', 'done', 's-unknown'),
    liveEntry('без сессии', 'done'),
  ]
  const { page, css } = renderTeam(ui, { tab: 'history', history }, liveProps(LIVE_LIST))
  const chips = findAll(page, (element) => String(element.props.className ?? '').split(' ').includes('dsh-team-board-live'))
  assert.deepEqual(chips.map((chip) => chip.props['data-live']), ['running', 'idle', 'unknown'], 'чип на каждой записи с сессией')
  assert.equal(chips[0].props.className, 'dsh-team-board-live is-running')
  assert.ok(textsOf(chips[0]).join('').includes(t('liveRunning')), 'текст «Сейчас в работе»')
  assert.ok(textsOf(chips[1]).join('').includes(t('liveIdle')), 'текст «Сейчас не выполняется»')
  assert.ok(textsOf(chips[2]).join('').includes(t('liveUnknown')), 'текст «Нет данных о ходе»')
  for (const chip of chips) {
    assert.ok(String(chip.props['aria-label']).includes(t('liveLabel')), 'aria-label живого статуса')
    assert.ok(String(chip.props.title).includes(t('liveHint')), 'title поясняет источник')
  }
  const noSessionRow = findAll(page, (element) => element.props.className === 'dsh-team-board-row')
    .find((row) => textsOf(row).join(' ').includes('без сессии'))
  assert.equal(findAll(noSessionRow, (element) => element.props['data-live'] !== undefined).length, 0, 'без sessionId чипа нет')
  const summary = findAll(page, (element) => element.props.className === 'dsh-team-live-summary')[0]
  assert.equal(summary.props['data-live-count'], 1)
  assert.equal(textsOf(summary).join(''), `${t('liveRunning')}: 1`)
  const badge = findAll(page, (element) => element.props.className === 'dsh-team-tab-live')[0]
  assert.equal(textsOf(badge).join(''), '1', 'счётчик в заголовке вкладки «История»')
  assert.ok(css.includes('@keyframes dsh-team-live-pulse'), 'пульс активной точки')
  assert.match(css, /prefers-reduced-motion:reduce/, 'анимация отключается при reduced motion')
})

test('эффект: running переводит sent → work и сохраняет историю; без running статус прежний', () => {
  const stored = [
    liveEntry('отправлено, идёт', 'sent', 's-run'),
    liveEntry('отправлено, без сессии', 'sent'),
    liveEntry('готово, идёт', 'done', 's-run'),
  ]
  const ui = loadClient({ 'dsh-team:history': stored }, { effects: true })
  renderTeam(ui, { tab: 'history' }, liveProps(LIVE_LIST))
  assert.equal(ui.runEffects(), 1, 'эффект авто-перехода выполнен')
  const next = ui.setters[11].value
  assert.deepEqual(plain(next.map((entry) => entry.status)), ['work', 'sent', 'done'], 'sent → work, done и без сессии не тронуты')
  const saved = JSON.parse(ui.storage.raw('dsh-team:history'))
  assert.deepEqual(saved.map((entry) => entry.status), ['work', 'sent', 'done'], 'переход сохранён в localStorage')
  assert.equal(module.promoteRunningHistory(next, LIVE_LIST), next, 'повторный эффект не создаёт новых обновлений')

  // Ход закончился: running true → false. В done не переводим.
  const finished = { ids: ['s-run'], byId: { 's-run': { id: 's-run', running: false, agentAvailable: true } } }
  const ui2 = loadClient({ 'dsh-team:history': [liveEntry('было в работе', 'work', 's-run')] }, { effects: true })
  renderTeam(ui2, { tab: 'history' }, liveProps(finished))
  assert.equal(ui2.runEffects(), 1)
  assert.equal(ui2.setters[11].called, false, 'окончание хода не меняет ручную отметку')
  assert.equal(JSON.parse(ui2.storage.raw('dsh-team:history'))[0].status, 'work', 'запись осталась «В работе»')

  // Без useSessions поведение прежнее: эффект ничего не пишет.
  const ui3 = loadClient({ 'dsh-team:history': [liveEntry('без хука', 'sent', 's-run')] }, { effects: true })
  renderTeam(ui3, { tab: 'history' })
  ui3.runEffects()
  assert.equal(ui3.setters[11].called, false)
  assert.equal(JSON.parse(ui3.storage.raw('dsh-team:history'))[0].status, 'sent', 'без списка сессий история не переписывается')
})
