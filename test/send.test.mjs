/**
 * Отправка готового задания в выбранную сессию DSH.
 *
 * Проверяется: список сессий (без субагентов), выбор обязателен, сообщение
 * уходит через ctx.sessions.using → session.prompt('queue'), история получает
 * запись «в работе» с сессией, успех/ошибка показываются понятно, а без
 * сервиса сессий/хука страница остаётся рабочей через копирование.
 */
import test from 'node:test'
import assert from 'node:assert/strict'
import { loadClient, renderTeam, findAll, textsOf, buttonByTitle, flush, sessionsProps, plain } from './helpers.mjs'

function makeServices(promptResult = { ok: true, value: { accepted: true } }) {
  const calls = { using: [], prompts: [], opened: [], modes: [] }
  const sessions = {
    using: async (id, options, operation) => {
      calls.using.push({ id, options })
      const reference = {
        binding: {
          session: {
            prompt: async (content, mode) => {
              calls.prompts.push(content)
              calls.modes.push(mode)
              return promptResult
            },
          },
        },
      }
      return operation(reference)
    },
  }
  const uiWorkspace = {
    openSession: (id) => {
      calls.opened.push(id)
    },
  }
  return { services: { sessions, uiWorkspace }, calls }
}

const TASK = 'Проверить {workspace} и {plugin}'
const ROLES = { researcher: true, checker: true }
const VALUES = { workspace: 'E:\\work', plugin: 'dsh-team' }

function buildScenario(initial = {}, promptResult = undefined) {
  const fake = makeServices(promptResult)
  const ui = loadClient({}, { services: fake.services })
  const screen = renderTeam(ui, { task: TASK, roles: ROLES, values: VALUES, ...initial }, sessionsProps())
  return { ui, fake, screen }
}

test('выбор сессии: только обычные сессии, свежие сверху, субагенты скрыты', () => {
  const { screen } = buildScenario()
  const select = findAll(screen.page, (element) => element.props['data-session-select'] !== undefined)[0]
  assert.ok(select, 'выпадающий список сессий')
  const options = findAll(select, (element) => element.type === 'option')
  assert.deepEqual(textsOf(select).join(' ').includes('Субагент'), false, 'субагент не предлагается')
  assert.deepEqual(options.map((option) => option.props.value), ['', 'session-a', 'session-b'], 'свежие сессии первыми')
  assert.equal(textsOf(select).join(' ').includes('Основная сессия'), true)
})

test('без выбранной сессии и без задачи отправка не происходит, но объясняет причину', async () => {
  const empty = buildScenario({ task: '', targetSessionId: '' })
  buttonByTitle(empty.screen.page, empty.ui.translate('titleSend')).props.onClick()
  await flush()
  assert.equal(empty.ui.setters[5].value, empty.ui.translate('needTask'), 'сначала нужна задача')
  assert.equal(empty.ui.setters[6].value, 'error')
  assert.equal(empty.fake.calls.using.length, 0)

  const noSession = buildScenario({ targetSessionId: '' })
  buttonByTitle(noSession.screen.page, noSession.ui.translate('titleSend')).props.onClick()
  await flush()
  assert.equal(noSession.ui.setters[5].value, noSession.ui.translate('needSession'), 'нужно выбрать сессию')
  assert.equal(noSession.ui.setters[6].value, 'error')
  assert.equal(noSession.fake.calls.using.length, 0)
})

test('отправка: задание уходит сообщением в выбранную сессию и попадает в историю', async () => {
  const { ui, fake, screen } = buildScenario({ targetSessionId: 'session-a' })
  const send = buttonByTitle(screen.page, ui.translate('titleSend'))
  assert.ok(send, 'кнопка отправки')
  send.props.onClick()
  await flush()

  assert.equal(fake.calls.using.length, 1, 'сессия удержана через сервис')
  assert.equal(fake.calls.using[0].id, 'session-a')
  assert.equal(fake.calls.using[0].options.source, 'dshTeam', 'источник удержания — плагин команды')
  assert.equal(fake.calls.modes[0], 'queue', 'сообщение ставится в очередь, а не прерывает работу')
  const expected = ui.module.buildRequest({
    task: TASK,
    roles: ROLES,
    parallel: true,
    checklist: ui.module.readChecklist(),
    values: VALUES,
  })
  assert.equal(fake.calls.prompts[0][0].type, 'text')
  assert.equal(fake.calls.prompts[0][0].text, expected, 'в сессию уходит ровно готовое задание')

  assert.equal(ui.setters[5].value, ui.translate('sent'), 'успешное уведомление')
  assert.equal(ui.setters[6].value, 'ok')
  assert.deepEqual(plain(ui.setters[18].value), { id: 'session-a', title: 'Основная сессия' }, 'видно, куда отправлено')
  const entries = JSON.parse(ui.storage.raw('dsh-team:history'))
  assert.equal(entries.length, 1)
  assert.equal(entries[0].status, 'work', 'отправленное — «в работе»')
  assert.equal(entries[0].sessionId, 'session-a')
  assert.equal(entries[0].sessionTitle, 'Основная сессия')
  assert.equal(entries[0].task, TASK)
  assert.equal(ui.setters[17].value, false, 'после отправки кнопка снова активна')
})

test('ошибка сессии показывается понятно и не создаёт запись истории', async () => {
  const { ui, fake, screen } = buildScenario({ targetSessionId: 'session-b' }, { ok: false, error: { message: 'нет доступа' } })
  buttonByTitle(screen.page, ui.translate('titleSend')).props.onClick()
  await flush()
  assert.ok(ui.setters[5].value.includes(ui.translate('sendFailed')), 'сообщение об ошибке')
  assert.ok(ui.setters[5].value.includes('нет доступа'), 'причина ошибки видна')
  assert.equal(ui.setters[6].value, 'error')
  assert.equal(ui.storage.raw('dsh-team:history'), null, 'неудачная отправка не попадает в историю')
  assert.equal(ui.setters[18].called, false, 'блок «отправлено» не показывается')
  assert.equal(fake.calls.prompts.length, 1)
})

test('без сервиса сессий отправка честно недоступна, копирование остаётся', async () => {
  const ui = loadClient()
  const screen = renderTeam(ui, { task: TASK, roles: ROLES, targetSessionId: 'session-a' }, sessionsProps())
  buttonByTitle(screen.page, ui.translate('titleSend')).props.onClick()
  await flush()
  assert.equal(ui.setters[5].value, ui.translate('sendUnavailable'))
  assert.equal(ui.setters[6].value, 'error')

  // Без хука сессий (стенд, сторонний хост) остаются копирование и экспорт.
  const fallback = loadClient()
  const plainScreen = renderTeam(fallback, { task: TASK })
  assert.equal(findAll(plainScreen.page, (element) => element.props['data-session-select'] !== undefined).length, 0)
  assert.ok(textsOf(plainScreen.page).join(' ').includes(fallback.translate('sendHookUnavailable')))
  assert.ok(buttonByTitle(plainScreen.page, fallback.translate('titleCopy')))
  assert.ok(buttonByTitle(plainScreen.page, fallback.translate('titleExport')))
})

test('«Открыть сессию» после отправки и из истории вызывает навигацию DSH', () => {
  const opened = buildScenario({ targetSessionId: 'session-a', sentTo: { id: 'session-a', title: 'Основная сессия' } })
  const openAfterSend = buttonByTitle(opened.screen.page, opened.ui.translate('titleOpenSession'))
  assert.ok(openAfterSend, 'кнопка открытия после отправки')
  assert.ok(textsOf(opened.screen.page).join(' ').includes('Отправлено в сессию «Основная сессия»'))
  openAfterSend.props.onClick()
  assert.deepEqual(opened.fake.calls.opened, ['session-a'])

  const historyEntry = {
    task: 'Старое отправленное задание',
    roles: ROLES,
    parallel: true,
    status: 'work',
    at: '2026-12-16T10:00:00.000Z',
    sessionId: 'session-b',
    sessionTitle: 'Другая сессия',
  }
  const fake = makeServices()
  const ui = loadClient({}, { services: fake.services })
  const page = renderTeam(ui, { tab: 'history', history: [historyEntry] }).page
  const row = findAll(page, (element) => element.props.className === 'dsh-team-board-row')[0]
  const text = textsOf(row).join(' ')
  assert.ok(text.includes('Сессия: Другая сессия'), 'в истории видно сессию')
  const open = findAll(row, (element) => element.type === 'button' && element.props.title === ui.translate('titleOpenSession'))[0]
  assert.ok(open, 'кнопка открытия в строке истории')
  open.props.onClick()
  assert.deepEqual(fake.calls.opened, ['session-b'])
})

test('старая история без сессии не получает лишних полей', () => {
  const ui = loadClient()
  const entry = ui.module.buildHistoryEntry({ task: 'x', roles: { doer: true } })
  assert.equal('sessionId' in entry, false)
  assert.equal('sessionTitle' in entry, false)
  ui.storage.setItem('dsh-team:history', JSON.stringify([{ task: 'x', roles: {}, parallel: true, status: 'sent', at: '2026-12-16T10:00:00.000Z' }]))
  const [read] = ui.module.readHistory()
  assert.equal('sessionId' in read, false)
})
