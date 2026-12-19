/**
 * 1.4.0: шаг «План → подтвердить → запуск».
 *
 * Проверяется: сводка плана (задача, роли, порядок, модели), кнопка
 * подтверждения, недоступная отправка до подтверждения (disabled +
 * aria-disabled), сброс утверждения при изменении значимых полей, настройка
 * «Спрашивать подтверждение» (по умолчанию включена), сохранение approvedAt
 * в истории.
 */
import test from 'node:test'
import assert from 'node:assert/strict'
import { loadClient, renderTeam, findAll, textsOf, buttonByTitle, flush, sessionsProps, plain } from './helpers.mjs'

const client = loadClient()
const module = client.module
const t = client.translate

const TASK = 'Проверить синхронизацию {workspace} и {plugin}'
const ROLES = { researcher: true, doer: true }
const VALUES = { workspace: 'W', plugin: 'P', file: '', session: '', branch: '', date: '2026-12-19' }
const MODELED = { doer: { provider: 'deepseek', model: 'deepseek-chat' } }
const STALE = { signature: 'old-signature', approvedAt: '2026-12-19T09:00:00.000Z' }

function baseInitial(extra = {}) {
  return { task: TASK, roles: ROLES, values: VALUES, roleModels: MODELED, ...extra }
}

function approveButton(page) {
  return findAll(page, (element) => element.type === 'button' && element.props['data-plan-approve'] !== undefined)[0]
}

function makeServices() {
  const calls = { prompts: [] }
  return {
    calls,
    services: {
      sessions: {
        using: async (_id, _options, operation) => operation({
          binding: {
            session: {
              prompt: async (content, mode) => {
                calls.prompts.push({ content, mode })
                return { ok: true, value: { accepted: true } }
              },
            },
          },
        }),
      },
    },
  }
}

test('по умолчанию: сводка плана, отправка disabled + aria-disabled, кнопка подтверждения активна', () => {
  const ui = loadClient()
  const { page } = renderTeam(ui, baseInitial(), sessionsProps())
  const text = textsOf(page).join(' ')

  // Сводка: задача, роли с provider/model, зависимости/порядок, режим.
  assert.ok(text.includes(TASK), 'задача в сводке')
  assert.ok(text.includes(`${t('roleDoer')} — provider: deepseek, model: deepseek-chat`), 'модель роли в сводке')
  assert.ok(text.includes(t('planSummaryOrder').split('{order}')[0].trim()), 'порядок в сводке')
  assert.ok(text.includes(t('stageAnalyze')) && text.includes(t('stageImplement')), 'этапы-зависимости в сводке')
  assert.ok(text.includes(t('planSummaryMode').split('{mode}')[0].trim()), 'режим внутри этапа в сводке')

  const send = buttonByTitle(page, t('titleSend'))
  assert.ok(send, 'кнопка отправки на месте')
  assert.equal(send.props.disabled, true, 'до подтверждения отправка недоступна')
  assert.equal(send.props['aria-disabled'], 'true')
  assert.equal(send.props.title, t('titleSend'), 'title не подменяется — кнопку можно найти как раньше')
  assert.ok(findAll(page, (element) => element.props['data-send-blocked'] !== undefined)[0], 'видимое объяснение блокировки')
  assert.ok(textsOf(page).join(' ').includes(t('planNotApproved')), 'статус «не подтверждён»')

  const approve = approveButton(page)
  assert.ok(approve, 'кнопка «Подтвердить план»')
  assert.equal(approve.props.disabled, false, 'при задаче подтвердить можно')
  assert.equal(approve.props['aria-disabled'], 'false')
  assert.equal(textsOf(approve).join(''), t('planApprove'))
  assert.ok(findAll(page, (element) => element.props['data-plan-status'] === 'pending')[0], 'статус pending')
})

test('без задачи подтвердить нельзя и сводки нет; после подтверждения отправка доступна', () => {
  const empty = loadClient()
  const { page: emptyPage } = renderTeam(empty, { roles: ROLES, values: VALUES }, sessionsProps())
  const disabled = approveButton(emptyPage)
  assert.equal(disabled.props.disabled, true, 'без задачи кнопка подтверждения disabled')
  assert.equal(disabled.props['aria-disabled'], 'true')
  assert.ok(textsOf(emptyPage).join(' ').includes(t('planSummaryEmpty')), 'пустая сводка объясняет, что делать')
  disabled.props.onClick()
  assert.equal(empty.setters[5].value, t('planNeedsTask'))
  assert.equal(empty.setters[6].value, 'error')
  assert.equal(empty.setters[27].called, false, 'утверждение не появилось')

  const ui = loadClient()
  const first = renderTeam(ui, baseInitial(), sessionsProps()).page
  approveButton(first).props.onClick()
  const approval = ui.setters[27].value
  assert.equal(typeof approval.signature, 'string')
  assert.ok(approval.signature.length > 10)
  assert.equal(Number.isNaN(Date.parse(approval.approvedAt)), false, 'approvedAt — ISO-время')
  assert.equal(ui.setters[5].value, t('planApproved'))
  assert.equal(ui.setters[6].value, 'ok')

  const second = renderTeam(ui, baseInitial({ planApproval: approval, targetSessionId: 'session-a' }), sessionsProps()).page
  const send = buttonByTitle(second, t('titleSend'))
  assert.equal(send.props.disabled, false, 'после подтверждения отправка доступна')
  assert.equal(send.props['aria-disabled'], 'false')
  assert.equal(approveButton(second).props.disabled, true, 'повторно подтверждать не нужно')
  assert.equal(textsOf(approveButton(second)).join(''), t('planApprovedButton'))
  assert.equal(findAll(second, (element) => element.props['data-plan-status'] === 'approved').length, 1)
  assert.equal(findAll(second, (element) => element.props['data-send-blocked'] !== undefined).length, 0, 'подсказка о блокировке исчезла')
  const statusText = textsOf(findAll(second, (element) => element.props['data-plan-status'] === 'approved')[0]).join('')
  assert.ok(statusText.startsWith(t('planApprovedAt').split('{time}')[0].trim()), 'видно время подтверждения')
})

test('отпечаток плана меняется от задачи, ролей, порядка, значений, чек-листа и моделей', () => {
  const base = { task: TASK, roles: ROLES, parallel: true, checklist: { tests: true }, values: VALUES, templateId: 'audit', roleModels: MODELED }
  const original = module.planSignature(base)
  const variants = [
    ['задача', { ...base, task: `${TASK}!` }],
    ['роли', { ...base, roles: { ...ROLES, checker: true } }],
    ['порядок', { ...base, parallel: false }],
    ['значение', { ...base, values: { ...VALUES, workspace: 'W2' } }],
    ['чек-лист', { ...base, checklist: { tests: false } }],
    ['шаблон', { ...base, templateId: '' }],
    ['модель', { ...base, roleModels: { doer: { provider: 'deepseek', model: 'deepseek-reasoner' } } }],
  ]
  for (const [label, variant] of variants) {
    assert.notEqual(module.planSignature(variant), original, `изменение «${label}» меняет отпечаток`)
  }
  assert.equal(module.planSignature({ ...base }), original, 'тот же план — тот же отпечаток')
  assert.equal(module.planSignature({ ...base, task: `  ${TASK}  ` }), original, 'лишние пробелы по краям не считаются изменением')
  assert.equal(module.planSignature({ ...base, roleModels: { ...MODELED, researcher: { provider: '', model: '' } } }), original, 'пустая запись модели не меняет план')
})

test('изменение задачи, шаблона, ролей, порядка, значений, чек-листа и модели сбрасывает утверждение', () => {
  const assertReset = (initial, tab, act) => {
    const ui = loadClient()
    const { page } = renderTeam(ui, { ...initial, planApproval: STALE, tab })
    act(page, ui)
    assert.equal(ui.setters[27].value, null, 'утверждение сброшено')
  }
  const withTask = { ...baseInitial() }

  assertReset(withTask, 'build', (page) => {
    findAll(page, (element) => element.type === 'textarea')[0].props.onChange({ target: { value: 'новый текст' } })
  })
  assertReset(withTask, 'build', (page) => {
    findAll(page, (element) => element.props['data-template'] !== undefined)[0].props.onClick()
  })
  assertReset({ ...withTask, templateId: 'audit', values: VALUES }, 'build', (page) => {
    buttonByTitle(page, t('titleDropTemplate')).props.onClick()
  })
  assertReset(withTask, 'build', (page) => {
    findAll(page, (element) => element.props['data-variable'] === 'workspace' && element.type === 'input')[0]
      .props.onChange({ target: { value: 'другая папка' } })
  })
  assertReset({ ...withTask, tab: 'roles' }, 'roles', (page) => {
    const doer = findAll(page, (element) => element.props['data-role'] === 'doer')[0]
    findAll(doer, (element) => element.type === 'input' && element.props.type === 'checkbox')[0].props.onChange()
  })
  assertReset({ ...withTask, tab: 'roles' }, 'roles', (page) => {
    findAll(page, (element) => element.props['data-role-model'] === 'doer')[0]
      .props.onChange({ target: { value: 'deepseek-reasoner' } })
  })
  assertReset({ ...withTask, tab: 'roles' }, 'roles', (page) => {
    const label = findAll(page, (element) => element.props.title === t('titleParallel'))[0]
    findAll(label, (element) => element.type === 'input')[0].props.onChange({ target: { checked: false } })
  })
  assertReset({ ...withTask, tab: 'roles' }, 'roles', (page) => {
    const label = findAll(page, (element) => element.props['data-check'] === 'tests')[0]
    findAll(label, (element) => element.type === 'input')[0].props.onChange()
  })
})

test('настройка «Спрашивать подтверждение»: по умолчанию включена, выключение сохраняется и снимает гейт', () => {
  const ui = loadClient()
  const { page } = renderTeam(ui, baseInitial(), sessionsProps())
  const toggle = findAll(page, (element) => element.props['data-require-approval'] !== undefined)[0]
  assert.equal(toggle.props.checked, true, 'по умолчанию включено')
  toggle.props.onChange({ target: { checked: false } })
  assert.equal(ui.setters[28].value, false, 'состояние настройки')
  assert.equal(JSON.parse(ui.storage.raw('dsh-team:settings')).requireApproval, false, 'настройка сохранена')
  assert.equal(ui.setters[27].value, null, 'утверждение сброшено при смене режима')

  const off = loadClient({ 'dsh-team:settings': { requireApproval: false } })
  const { page: offPage } = renderTeam(off, baseInitial(), sessionsProps())
  const send = buttonByTitle(offPage, t('titleSend'))
  assert.equal(send.props.disabled, false, 'без подтверждения отправка доступна сразу')
  assert.equal(send.props['aria-disabled'], 'false')
  assert.equal(approveButton(offPage), undefined, 'обязательной кнопки подтверждения нет')
  assert.ok(findAll(offPage, (element) => element.props['data-plan-status'] === 'off')[0], 'статус «подтверждение выключено»')
  assert.ok(textsOf(offPage).join(' ').includes(t('approvalOffHint')))
  assert.equal(off.module.readSettings().requireApproval, false)
})

test('история сохраняет approvedAt и модели роли после подтверждённой отправки', async () => {
  const fake = makeServices()
  const ui = loadClient({}, { services: fake.services })
  const first = renderTeam(ui, baseInitial(), sessionsProps()).page
  approveButton(first).props.onClick()
  const approval = ui.setters[27].value

  const second = renderTeam(ui, baseInitial({ planApproval: approval, targetSessionId: 'session-a' }), sessionsProps()).page
  buttonByTitle(second, t('titleSend')).props.onClick()
  await flush()

  assert.equal(fake.calls.prompts.length, 1, 'сообщение ушло после подтверждения')
  assert.equal(fake.calls.prompts[0].mode, 'queue', 'режим отправки не изменился')
  const text = fake.calls.prompts[0].content[0].text
  assert.ok(text.includes(`${t('roleDoer')} — provider: deepseek, model: deepseek-chat`), 'задание содержит модель роли')

  const saved = JSON.parse(ui.storage.raw('dsh-team:history'))
  assert.equal(saved.length, 1)
  assert.equal(saved[0].approvedAt, approval.approvedAt, 'approvedAt сохранён в истории')
  assert.deepEqual(plain(saved[0].roleModels), { doer: { provider: 'deepseek', model: 'deepseek-chat' } }, 'модели сохранены для повтора')
  assert.equal(saved[0].status, 'work')
  assert.equal(saved[0].sessionId, 'session-a')

  // Повтор возвращает модели и сбрасывает утверждение: план нужно подтвердить заново.
  const historyUi = loadClient()
  const historyPage = renderTeam(historyUi, { tab: 'history', history: saved }).page
  const done = saved[0]
  const row = findAll(historyPage, (element) => element.props.className === 'dsh-team-board-row' && textsOf(element).join(' ').includes(done.task))[0]
  assert.ok(row, 'запись на доске')
  const repeat = findAll(row, (element) => element.type === 'button').at(-1)
  repeat.props.onClick()
  assert.equal(historyUi.setters[21].value.doer.model, 'deepseek-chat', 'модели вернулись из истории')
})

test('без подтверждения approval в историю не попадает; копирование не требует подтверждения', async () => {
  const ui = loadClient()
  const { page } = renderTeam(ui, baseInitial({ targetSessionId: 'session-a' }), sessionsProps())
  assert.equal(buttonByTitle(page, t('titleSend')).props.disabled, true)
  buttonByTitle(page, t('titleCopy')).props.onClick()
  await flush()
  const saved = JSON.parse(ui.storage.raw('dsh-team:history'))
  assert.equal(saved.length, 1)
  assert.equal(saved[0].status, 'sent')
  assert.equal(saved[0].approvedAt, undefined, 'копирование без подтверждения не выдумывает approvedAt')

  // А после подтверждения копирование сохраняет approvedAt.
  const approved = loadClient()
  const first = renderTeam(approved, baseInitial()).page
  approveButton(first).props.onClick()
  const approval = approved.setters[27].value
  const second = renderTeam(approved, baseInitial({ planApproval: approval })).page
  buttonByTitle(second, t('titleCopy')).props.onClick()
  await flush()
  const after = JSON.parse(approved.storage.raw('dsh-team:history'))
  assert.equal(after[0].approvedAt, approval.approvedAt, 'копирование подтверждённого плана пишет approvedAt')
})
