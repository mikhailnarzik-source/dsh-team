/**
 * Регрессии по итогам аудита: честные сообщения при отказе буфера/файла,
 * подтверждение удаления шаблона и очистки задачи, уникальные id после импорта,
 * озвучивание уведомлений.
 */
import test from 'node:test'
import assert from 'node:assert/strict'
import { loadClient, renderTeam, findAll, textsOf, buttonByTitle, flush, plain } from './helpers.mjs'

test('копирование: при отказе буфера — ошибка, история не пополняется', async () => {
  const ui = loadClient({}, { clipboardFails: true })
  const task = 'Проверить честность копирования.'
  const { page } = renderTeam(ui, { task, roles: { doer: true } })
  buttonByTitle(page, ui.translate('titleCopy')).props.onClick()
  await flush()
  assert.equal(ui.translate('copyFailed'), ui.setters[5].value)
  assert.equal(ui.setters[6].value, 'error')
  assert.equal(ui.setters[11].called, false, 'запись «отправлено» не создаётся без копирования')
  assert.equal(ui.storage.raw('dsh-team:history'), null)
})

test('экспорт .md: если не удалось ни скачать, ни скопировать — честная ошибка', async () => {
  const ui = loadClient({}, { clipboardFails: true })
  const { page } = renderTeam(ui, { task: 'задача', roles: { doer: true } })
  buttonByTitle(page, ui.translate('titleExport')).props.onClick()
  await flush()
  assert.equal(ui.setters[5].value, ui.translate('exportFailedNotCopied'))
  assert.equal(ui.setters[6].value, 'error')
})

test('экспорт шаблонов: при отказе файла и буфера — ошибка, а не «экспортированы»', async () => {
  const templates = [{ id: 'user-1', name: 'Мой', task: 'Текст', roles: { doer: true }, parallel: true, at: '2026-12-07T10:00:00.000Z' }]
  const ui = loadClient({}, { clipboardFails: true })
  const { page } = renderTeam(ui, { tab: 'templates', userTemplates: templates })
  buttonByTitle(page, ui.translate('titleExportTemplates')).props.onClick()
  await flush()
  assert.equal(ui.setters[5].value, ui.translate('exportFailedNotCopied'))
  assert.equal(ui.setters[6].value, 'error')
})

test('очистка задачи: первый клик спрашивает подтверждение, второй — очищает', () => {
  const ui = loadClient()
  const task = 'Длинное описание задачи, которое жалко потерять.'
  const first = renderTeam(ui, { task, roles: { doer: true } })
  const clear = buttonByTitle(first.page, ui.translate('titleClear'))
  clear.props.onClick()
  assert.equal(ui.setters[13].value, true, 'ожидается подтверждение')
  assert.equal(ui.setters[2].called, false, 'текст задачи ещё не стёрт')
  assert.equal(ui.setters[5].value, ui.translate('clearConfirm'))

  const secondUi = loadClient()
  const second = renderTeam(secondUi, { task, pendingClear: true })
  const confirm = buttonByTitle(second.page, secondUi.translate('titleConfirmClear'))
  assert.ok(confirm, 'кнопка подтверждения с новой подписью')
  assert.ok(textsOf(confirm).join('').includes(secondUi.translate('confirmClear')))
  confirm.props.onClick()
  assert.equal(secondUi.setters[2].value, '', 'текст очищен после подтверждения')
  assert.equal(secondUi.setters[13].value, false)
})

test('импорт: совпадающие id получают уникальные суффиксы, дубли не добавляются', () => {
  const ui = loadClient()
  const current = [{ id: 'user-1', name: 'Мой', task: 'Первый', roles: {}, parallel: true, at: '' }]
  const incoming = [
    { id: 'user-1', name: 'Второй', task: 'Второй текст', roles: {}, parallel: true, at: '' },
    { id: 'user-1', name: 'Третий', task: 'Третий текст', roles: {}, parallel: true, at: '' },
    { id: 'user-1', name: 'Мой', task: 'Первый', roles: {}, parallel: true, at: '' },
  ]
  const merged = plain(ui.module.mergeUserTemplates(current, incoming))
  assert.equal(merged.length, 3, 'дубль по имени и тексту не добавлен')
  const ids = merged.map((item) => item.id)
  assert.equal(new Set(ids).size, ids.length, 'все id уникальны')
  assert.ok(ids.includes('user-1'))
  assert.ok(ids.includes('user-1-2'))
  assert.ok(ids.includes('user-1-3'))
  const names = merged.map((item) => item.name).sort()
  assert.deepEqual(names, ['Второй', 'Мой', 'Третий'])
  assert.equal(merged[0].name, 'Третий', 'порядок: новые сверху')
})

test('уведомления озвучиваются: ошибка — alert, успех — status', () => {
  const ui = loadClient()
  const errorPage = renderTeam(ui, { task: '', notice: 'Сначала опишите задачу.', noticeKind: 'error' }).page
  const alert = findAll(errorPage, (element) => element.props?.role === 'alert')[0]
  assert.ok(alert, 'ошибка имеет role=alert')
  assert.match(textsOf(alert).join(''), /Сначала опишите задачу/)
  assert.equal(alert.props['aria-live'], 'assertive')

  const okPage = renderTeam(ui, { task: 'задача', notice: 'Шаблон сохранён.', noticeKind: 'ok' }).page
  const status = findAll(okPage, (element) => element.props?.role === 'status' && String(element.props?.className ?? '').includes('notice'))[0]
  assert.ok(status, 'успешное уведомление имеет role=status')
  assert.equal(status.props['aria-live'], 'polite')

  const pageChildren = okPage.children ?? []
  const noticeIndex = pageChildren.findIndex((element) => String(element?.props?.className ?? '').includes('dsh-team-notice'))
  const layoutIndex = pageChildren.findIndex((element) => element?.props?.className === 'dsh-team-panel')
  assert.ok(noticeIndex >= 0 && noticeIndex < layoutIndex, 'уведомление стоит над раскладкой и видно без прокрутки')
  const previewCard = findAll(okPage, (element) => element.props?.className === 'dsh-team-card')
    .find((element) => textsOf(element).join(' ').includes(ui.translate('previewLabel')))
  assert.ok(previewCard, 'карточка предпросмотра найдена')
  assert.equal(
    findAll(previewCard, (element) => String(element.props?.className ?? '').includes('dsh-team-notice')).length,
    0,
    'уведомление больше не спрятано в предпросмотре',
  )
})
