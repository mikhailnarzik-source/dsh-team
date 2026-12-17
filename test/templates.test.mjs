/**
 * F2, F5, F8, F9: свои шаблоны, переменные, экспорт Markdown, чек-лист.
 *
 * Проверяется:
 *  - renderTemplate: шесть переменных, пустые значения оставляют плейсхолдер,
 *    дата по умолчанию — сегодня;
 *  - U2: свой шаблон сохраняется в localStorage и виден после «перезапуска»;
 *  - U7: экспорт/импорт JSON (чистые функции + кнопки UI);
 *  - U8: экспорт задания Markdown: этапы по порядку, роли, чек-лист с marks;
 *  - U9: чек-лист с отметками: переживает перезапуск, отмеченные пункты
 *    попадают в задание и экспорт, сброс работает;
 *  - F5: поля переменных и подсветка подстановок в предпросмотре.
 */
import test from 'node:test'
import assert from 'node:assert/strict'
import {
  loadClient,
  renderTeam,
  findAll,
  textsOf,
  buttonByTitle,
  buttonByText,
  flush,
  plain,
} from './helpers.mjs'

const client = loadClient()
const module = client.module
const t = client.translate

test('renderTemplate: шесть переменных, пустые значения не затирают шаблон', () => {
  const text = 'Папка {workspace}; плагин {plugin}; файл {file}; сессия {session}; ветка {branch}; дата {date}; чужое {foo}'
  const full = module.renderTemplate(text, {
    workspace: 'E:\\work',
    plugin: 'dsh-team',
    file: 'src/client.js',
    session: 'abc123',
    branch: 'main',
    date: '2026-12-07',
  })
  assert.equal(
    full,
    'Папка E:\\work; плагин dsh-team; файл src/client.js; сессия abc123; ветка main; дата 2026-12-07; чужое {foo}',
  )

  const empty = module.renderTemplate(text, {})
  for (const placeholder of ['{workspace}', '{plugin}', '{file}', '{session}', '{branch}']) {
    assert.ok(empty.includes(placeholder), `пустое значение оставляет ${placeholder}`)
  }
  assert.ok(empty.includes(`дата ${module.todayIso()}`), 'дата подставляется сегодняшняя')
  assert.ok(empty.includes('{foo}'), 'чужие плейсхолдеры не трогаются')

  const patch = module.TASK_TEMPLATES.find((item) => item.id === 'review')
  assert.ok(module.renderTemplate(patch, { file: 'src/x.js' }).includes('src/x.js'))
  assert.ok(module.renderTemplate('без полей', {}).includes('без полей'))
  assert.equal(module.renderTemplate('', {}), '')
})

test('U2: свой шаблон переживает перезапуск и виден в «Моих шаблонах»', () => {
  const task = 'Провести ревью моста синхронизации и предложить три фикса.'
  const first = loadClient()
  const { page } = renderTeam(first, { task, tab: 'templates', roles: { researcher: true, checker: true }, parallel: false })
  const save = buttonByTitle(page, t('titleSaveTemplate'))
  assert.ok(save, 'кнопка «Сохранить шаблон»')
  save.props.onClick()
  assert.equal(first.setters[9].called, true, 'список шаблонов обновлён')
  assert.equal(first.setters[5].value, t('templateSaved'), 'уведомление о сохранении')

  const stored = JSON.parse(first.storage.raw('dsh-team:templates'))
  assert.equal(stored.length, 1)
  assert.equal(stored[0].task, task)
  assert.equal(stored[0].roles.researcher, true)
  assert.equal(stored[0].roles.checker, true)
  assert.equal(stored[0].parallel, false)
  assert.equal(typeof stored[0].name, 'string')
  assert.ok(stored[0].name.length > 0)

  // «Перезапуск»: новый клиент с тем же хранилищем.
  const second = loadClient({ 'dsh-team:templates': stored })
  const restarted = renderTeam(second, { tab: 'templates' })
  const rows = findAll(restarted.page, (element) => element.props.className === 'dsh-team-user-row')
  assert.equal(rows.length, 1, 'сохранённый шаблон виден после перезапуска')
  assert.ok(textsOf(rows[0]).join(' ').includes(stored[0].name))
  assert.ok(findAll(restarted.page, (element) => element.props.className === 'dsh-team-user-title')[0])

  // Кнопка «↗» применяет шаблон обратно в поля.
  const apply = findAll(rows[0], (element) => element.type === 'button')[0]
  apply.props.onClick()
  assert.equal(second.setters[2].value, task, 'задача из шаблона')
  assert.equal(second.setters[3].value.researcher, true, 'роли из шаблона')
  assert.equal(second.setters[4].value, false, 'порядок из шаблона')

  // Удаление: первый клик только спрашивает подтверждение, шаблон ещё на месте.
  const remove = findAll(rows[0], (element) => element.type === 'button')[1]
  remove.props.onClick()
  assert.equal(second.setters[12].value, stored[0].id, 'первый клик запоминает шаблон для подтверждения')
  assert.equal(second.setters[9].called, false, 'без подтверждения шаблон не удаляется')
  assert.equal(JSON.parse(second.storage.raw('dsh-team:templates')).length, 1)

  // Подтверждение: строка ушла и хранилище обновлено.
  const third = loadClient({ 'dsh-team:templates': stored })
  const confirmView = renderTeam(third, { tab: 'templates', userTemplates: stored, pendingDeleteId: stored[0].id })
  const confirm = findAll(confirmView.page, (element) => element.type === 'button' && element.props?.['data-confirm-delete'] !== undefined)[0]
  assert.ok(confirm, 'кнопка подтверждения удаления появилась')
  confirm.props.onClick()
  assert.equal(third.setters[9].value.length, 0)
  assert.equal(JSON.parse(third.storage.raw('dsh-team:templates')).length, 0)
  assert.equal(third.setters[12].value, '', 'после удаления подтверждение сбрасывается')
})

test('U7: экспорт и импорт JSON — полный круг, ошибки и дубли', async () => {
  const templates = [
    {
      id: 'user-1',
      name: 'Ревью синхронизации',
      task: 'Ревью {file}',
      roles: { checker: true, security: true },
      parallel: true,
      at: '2026-12-07T10:00:00.000Z',
    },
  ]
  const json = module.serializeUserTemplates(templates)
  assert.match(json, /"plugin": "dsh-team"/)
  assert.match(json, /"schema": 1/)

  const back = module.parseUserTemplates(json)
  assert.equal(back.ok, true)
  assert.equal(back.templates.length, 1)
  assert.equal(back.templates[0].name, 'Ревью синхронизации')
  assert.equal(back.templates[0].task, 'Ревью {file}')
  assert.equal(back.templates[0].roles.checker, true)
  assert.equal(back.templates[0].roles.security, true)

  // Принимается и голый массив, и BOM.
  assert.equal(module.parseUserTemplates(JSON.stringify(templates)).ok, true)
  assert.equal(module.parseUserTemplates(`\uFEFF${json}`).ok, true)

  // Битый файл и пустой список — понятные ошибки.
  const broken = module.parseUserTemplates('{oops')
  assert.equal(broken.ok, false)
  assert.equal(broken.error, 'invalid')
  assert.deepEqual(plain(broken.templates), [])
  const emptyImport = module.parseUserTemplates('{"templates":[]}')
  assert.equal(emptyImport.ok, false)
  assert.equal(emptyImport.error, 'empty')
  assert.equal(module.parseUserTemplates(JSON.stringify([{ name: 'x' }])).error, 'empty', 'без task шаблон не импортируется')

  // Слияние без дублей по имени и тексту.
  const merged = module.mergeUserTemplates(back.templates, module.parseUserTemplates(json).templates)
  assert.equal(merged.length, 1, 'дубль не добавился')

  // UI: экспорт без документа уходит в буфер обмена, импорт читает File.
  const ui = loadClient()
  const screen = renderTeam(ui, { tab: 'templates', userTemplates: templates })
  const exportButton = buttonByTitle(screen.page, t('titleExportTemplates'))
  exportButton.props.onClick()
  await flush()
  assert.equal(ui.clipboard.length, 1, 'JSON ушёл в буфер обмена')
  assert.match(ui.clipboard[0], /"Ревью синхронизации"/)
  assert.equal(ui.setters[5].value, t('templatesCopiedClipboard'), 'честно: файл не сохранён, ушло в буфер')

  const fileInput = findAll(screen.page, (element) => element.type === 'input' && element.props.type === 'file')[0]
  assert.ok(fileInput, 'скрытый input для импорта')
  assert.equal(fileInput.props.accept, '.json,application/json')
  fileInput.props.onChange({
    target: {
      files: [{ text: async () => json }],
      value: 'C:\\fakepath\\templates.json',
    },
  })
  await flush()
  await flush()
  assert.equal(ui.setters[9].value.length, 1, 'импортированный шаблон в списке (дубль не добавлен)')
  assert.equal(ui.setters[5].value, `${t('templatesImported')} 1`)

  // Битый файл: сообщение об ошибке, список не меняется.
  fileInput.props.onChange({
    target: { files: [{ text: async () => '{oops' }], value: 'bad.json' },
  })
  await flush()
  await flush()
  assert.equal(ui.setters[5].value, t('importFailed'))
  assert.equal(ui.setters[9].value.length, 1, 'список шаблонов не испорчен')
})

test('U8: экспорт Markdown — заголовок, порядок этапов, роли, чек-лист', async () => {
  const markdown = module.buildMarkdown({
    task: 'Починить синхронизацию в {workspace}',
    roles: { researcher: true, designer: true, doer: true, checker: true },
    checklist: { tests: true, report: true },
    values: { workspace: 'E:\\work' },
  })
  assert.match(markdown, /^# /)
  assert.ok(markdown.includes('**Задача для команды:**'))
  assert.ok(markdown.includes('Починить синхронизацию в E:\\work'), 'переменные подставлены')
  assert.ok(markdown.includes('## Порядок работы'))
  const positions = ['stageAnalyze', 'stageDesign', 'stageImplement', 'stageVerify'].map((key) => {
    const index = markdown.indexOf(t(key))
    assert.notEqual(index, -1, `в Markdown есть этап ${t(key)}`)
    return index
  })
  assert.deepEqual(positions, [...positions].sort((a, b) => a - b), 'этапы по порядку')
  assert.ok(markdown.includes(t('roleResearcherDoes')) && markdown.includes(t('roleResearcherReturns')))
  assert.ok(markdown.includes(t('checkTests')) && markdown.includes('- [x] ' + t('checkTests')))
  assert.ok(markdown.includes('- [ ] ' + t('checkDiff')))
  assert.ok(markdown.endsWith('\n'))

  // UI: без файлового API Markdown копируется в буфер, кнопка — «Экспорт .md».
  const ui = loadClient()
  const screen = renderTeam(ui, { task: 'задача', roles: { doer: true } })
  const exportButton = buttonByTitle(screen.page, t('titleExport'))
  assert.ok(exportButton, 'кнопка экспорта задания')
  assert.equal(textsOf(exportButton).join(''), t('export'))
  exportButton.props.onClick()
  return flush().then(() => {
    assert.equal(ui.clipboard.length, 1)
    assert.match(ui.clipboard[0], /^# /)
    assert.equal(ui.setters[5].value, t('exportFailed'), 'честное сообщение о запасном пути')
  })
})

test('U9: чек-лист результата — отметки, задание, перезапуск, сброс', () => {
  const first = loadClient()
  const screen = renderTeam(first, { tab: 'roles', task: 'задача', roles: { doer: true }, checklist: { tests: true, report: true } })
  const items = findAll(screen.page, (element) => /^dsh-team-check( |$)/.test(String(element.props.className ?? '')) && element.props['data-check'])
  assert.equal(items.length, 7, 'семь пунктов чек-листа')
  const progress = findAll(screen.page, (element) => element.props.className === 'dsh-team-progress')[0]
  assert.equal(textsOf(progress).join(''), `${t('checklistProgress')}: 2/7`)

  const testsItem = items.find((item) => item.props['data-check'] === 'tests')
  const testsCheckbox = findAll(testsItem, (element) => element.type === 'input')[0]
  assert.equal(testsCheckbox.props.checked, true, 'отметка из состояния')
  const docsItem = items.find((item) => item.props['data-check'] === 'docs')
  findAll(docsItem, (element) => element.type === 'input')[0].props.onChange()
  assert.equal(first.setters[10].value.docs, true, 'новая отметка в состоянии')
  assert.equal(JSON.parse(first.storage.raw('dsh-team:checklist')).docs, true, 'отметка записана в хранилище')

  // Перезапуск: отметки читаются из localStorage.
  const second = loadClient({ 'dsh-team:checklist': { tests: true, docs: true } })
  const restarted = renderTeam(second, { tab: 'roles' })
  const restartedItems = findAll(restarted.page, (element) => element.props['data-check'])
  const checked = restartedItems.filter(
    (item) => findAll(item, (element) => element.type === 'input')[0].props.checked,
  )
  assert.deepEqual(checked.map((item) => item.props['data-check']).sort(), ['docs', 'tests'])

  // Отмеченное попадает в задание и Markdown.
  const request = module.buildRequest({ task: 'x', roles: { doer: true }, checklist: { tests: true } })
  assert.ok(request.includes(`- [x] ${t('checkTests')}`))
  assert.ok(request.includes(`- [ ] ${t('checkDiff')}`))

  // Сброс очищает состояние и хранилище.
  const reset = buttonByTitle(restarted.page, t('checklistReset'))
  reset.props.onClick()
  assert.equal(second.setters[10].value.tests, false)
  assert.equal(JSON.parse(second.storage.raw('dsh-team:checklist')).tests, false)
})

test('F5: поля переменных и подсветка подстановок в предпросмотре', () => {
  const ui = loadClient()
  const { page, css } = renderTeam(ui, {
    task: 'Ревью файла {file} в папке {workspace}, дата {date}, плагин {plugin}',
    roles: { checker: true },
    values: { workspace: 'E:\\work', date: '2026-12-07' },
  })

  const inputs = findAll(page, (element) => element.type === 'input' && element.props['data-variable'] !== undefined)
  const fieldIds = inputs.map((input) => input.props['data-variable'])
  assert.deepEqual(fieldIds, ['workspace', 'plugin', 'file'], 'показаны только поля, которые реально есть в тексте')
  assert.equal(findAll(page, (element) => element.props?.className === 'dsh-team-value-missing').length, 2, 'подсказки только у пустых значений')
  const date = findAll(page, (element) => element.props['data-variable'] === 'date' && element.type === 'span')[0]
  assert.equal(textsOf(date).join(''), '2026-12-07', 'дата в чипе')

  const fileInput = inputs.find((input) => input.props['data-variable'] === 'file')
  fileInput.props.onChange({ target: { value: 'src/client.js' } })
  assert.equal(ui.setters[7].value.file, 'src/client.js', 'значение пишется в состояние')
  const pluginInput = inputs.find((input) => input.props['data-variable'] === 'plugin')
  pluginInput.props.onChange({ target: { value: 'dsh-team' } })
  assert.equal(ui.setters[7].value.plugin, 'dsh-team')

  const marks = findAll(page, (element) => element.props.className === 'dsh-team-mark')
  const marked = marks.map((element) => textsOf(element).join(''))
  assert.ok(marked.includes('E:\\work'), 'подставленная папка подсвечена')
  assert.ok(marked.includes('2026-12-07'), 'дата подсвечена')
  const pending = findAll(page, (element) => element.props.className === 'dsh-team-pending')
  assert.deepEqual(pending.map((element) => textsOf(element).join('')), ['{file}', '{plugin}'], 'пустые значения — pending')

  assert.match(css, /\.dsh-team-mark\{[^}]*brand-primary/, 'подсветка значения')
  assert.match(css, /\.dsh-team-pending\{[^}]*border-bottom:1px dashed/, 'подсветка пустого плейсхолдера')
  assert.match(css, /\.dsh-team-values\{[^}]*repeat\(auto-fit, minmax\(min\(100%, 196px\), 1fr\)\)/, 'сетка переменных auto-fit')
})
