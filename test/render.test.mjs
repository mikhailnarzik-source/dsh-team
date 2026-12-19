/**
 * Страница «Команда»: каркас, компактный UI, кнопки, адаптив.
 *
 * Проверяется:
 *  - корень страницы — flex-колонка 960 с собственной прокруткой и нижним
 *    отступом, вложенные длинные списки прокручиваются сами;
 *  - двухколоночная раскладка: слева каталог (поиск, категории, шаблоны) и
 *    «Мои шаблоны», справа форма (роли, порядок, переменные, задача,
 *    предпросмотр, чек-лист, история);
 *  - все обязательные кнопки и подсказки на месте;
 *  - единая система кнопок 36/32 px radius 10, primary — мягкая заливка;
 *  - адаптив 1280/1024/768/480 без горизонтального вылета;
 *  - тексты: длинные абзацы по ширине, слова не рвутся.
 */
import test from 'node:test'
import assert from 'node:assert/strict'
import { loadClient, renderTeam, findAll, textsOf, buttonByTitle, sessionsProps, PACKAGE } from './helpers.mjs'

const client = loadClient()
const module = client.module
const t = client.translate
const empty = renderTeam(client)
const page = empty.page
const css = empty.css
const pageNode = findAll(page, (element) => element.props.className === 'dsh-team-page')[0]

test('страница: flex-колонка 960, своя прокрутка и нижний отступ', () => {
  assert.ok(pageNode, 'контейнер dsh-team-page')
  assert.equal(pageNode.props.style.display, 'flex')
  assert.equal(pageNode.props.style.flexDirection, 'column')
  assert.equal(pageNode.props.style.maxWidth, 960)
  assert.equal(pageNode.props.style.margin, '0 auto')
  assert.equal(pageNode.props.style.padding, '24px 28px')
  assert.equal(pageNode.props.style.paddingBottom, 40)
  assert.equal(pageNode.props.style.minHeight, 0, 'min-height:0 обязателен')
  assert.equal(pageNode.props.style.minWidth, 0)
  assert.equal(pageNode.props.style.maxHeight, '100%')
  assert.equal(pageNode.props.style.overflowY, 'auto')
  assert.equal(pageNode.props.style.overscrollBehavior, 'contain')

  assert.match(css, /\.dsh-team-page\{[^}]*min-height:0[^}]*max-height:100%[^}]*overflow-y:auto/, 'CSS корня тоже ограничивает высоту')
  assert.match(css, /\.dsh-team-page>\*\{flex:0 0 auto\}/, 'карточки не сплющиваются')
  assert.match(css, /\.dsh-team-page\{[^}]*padding:24px 28px[^}]*padding-bottom:40px/)
  assert.doesNotMatch(css, /\.dsh-team-page\{[^}]*height:100vh/, 'нет 100vh')
})

test('вкладки: четыре раздела, по умолчанию открыт «Собрать задание»', () => {
  const tabs = findAll(page, (element) => String(element.props.className ?? '').split(' ').includes('dsh-team-tab'))
  assert.deepEqual(tabs.map((tab) => tab.props['data-tab']), ['build', 'roles', 'templates', 'history'])
  assert.equal(tabs[0].props.role, 'tab')
  assert.equal(tabs[0].props['aria-selected'], true)
  assert.equal(tabs[0].props.className, 'dsh-team-tab is-active')
  assert.ok(tabs[0].props.title, 'у вкладки есть подсказка')
  assert.equal(tabs[1].props['aria-selected'], false)

  const panel = findAll(page, (element) => element.props.className === 'dsh-team-panel')[0]
  assert.ok(panel, 'область вкладки')
  assert.equal(panel.props.role, 'tabpanel')
  assert.equal(panel.props['data-tab'], 'build')
  assert.equal(tabs[0].props['aria-controls'], panel.props.id)

  // На вкладке сборки нет ролей и чек-листа — они не перегружают первый экран.
  assert.equal(findAll(page, (element) => /^dsh-team-role( |$)/.test(String(element.props.className ?? ''))).length, 0)
  assert.equal(findAll(page, (element) => element.props['data-check'] !== undefined).length, 0)

  tabs[1].props.onClick()
  assert.equal(client.setters[14].value, 'roles', 'клик по вкладке переключает состояние')
  assert.equal(client.setters[5].value, '', 'уведомление прошлой вкладки очищается')

  const roles = renderTeam(client, { tab: 'roles' })
  assert.equal(findAll(roles.page, (element) => /^dsh-team-role( |$)/.test(String(element.props.className ?? ''))).length, 11, 'роли — на своей вкладке')
  assert.equal(findAll(roles.page, (element) => element.props['data-check'] !== undefined).length, 7, 'чек-лист — там же')

  assert.match(css, /\.dsh-team-tabs\{[^}]*flex-wrap:wrap/, 'вкладки переносятся')
  assert.match(css, /\.dsh-team-tab\.is-active\{[^}]*brand-primary/, 'активная вкладка подсвечена')
  assert.match(css, /\.dsh-team-panel\{[^}]*display:flex[^}]*flex-direction:column/, 'содержимое вкладки — колонка карточек')
})

test('шапка: иконка 52, заголовок, подзаголовок; без дублирующего чипа и «Обновить»', () => {
  const icon = findAll(page, (element) => element.props.className === 'dsh-team-head-icon')[0]
  assert.equal(textsOf(icon).join(''), '👥')
  const title = findAll(page, (element) => element.props.className === 'dsh-team-head-title')[0]
  assert.equal(textsOf(title).join(''), t('heading'))
  const subtitle = findAll(page, (element) => element.props.className === 'dsh-team-head-sub')[0]
  assert.equal(textsOf(subtitle).join(''), t('hint'))
  assert.equal(findAll(page, (element) => element.props.className === 'dsh-team-chip').length, 0, 'чип порядка убран из шапки')
  assert.equal(buttonByTitle(page, t('titleRefresh')), undefined, 'обновление переехало во вкладку «Мои шаблоны»')
  const templatesTab = renderTeam(client, { tab: 'templates' }).page
  assert.ok(buttonByTitle(templatesTab, t('titleRefresh')), 'кнопка «Обновить» есть на вкладке шаблонов')
  assert.match(css, /\.dsh-team-head-icon\{[^}]*width:52px;height:52px;border-radius:14px/)
})

test('вкладка «Собрать»: пять шагов, шаблоны сеткой и отправка в сессию', () => {
  const built = renderTeam(client, {}, sessionsProps())
  const buildPage = built.page
  const cards = findAll(buildPage, (element) => element.type === 'section' && String(element.props.className ?? '').startsWith('dsh-team-card'))
  assert.equal(cards.length, 7, 'шаблон, задача, значения, команда, план и подтверждение, отправка и предпросмотр')
  assert.equal(findAll(buildPage, (element) => element.props.className === 'dsh-team-card-bar').length, 7, 'полоска у заголовка')
  const buildText = textsOf(buildPage).join(' ')
  for (const key of ['stepTemplate', 'stepTask', 'stepValues', 'stepTeam', 'stepSend']) {
    assert.ok(buildText.includes(t(key)), `шаг ${key}`)
  }

  assert.equal(findAll(buildPage, (element) => element.props.className === 'dsh-team-search').length, 1, 'поиск шаблонов')
  assert.equal(findAll(buildPage, (element) => /^dsh-team-category( |$)/.test(String(element.props.className ?? ''))).length, 9, 'категории')
  assert.equal(findAll(buildPage, (element) => element.props.className?.split(' ').includes('dsh-team-template')).length, 9, 'шаблоны сеткой')
  assert.equal(findAll(buildPage, (element) => element.props.className === 'dsh-team-area').length, 1, 'поле задачи')
  assert.ok(buildText.includes(t('variablesNone')), 'без подстановок нет лишних полей')
  assert.equal(findAll(buildPage, (element) => element.type === 'input' && element.props['data-variable'] !== undefined).length, 0)
  assert.equal(findAll(buildPage, (element) => element.props.className === 'dsh-team-role-chip').length, 3, 'по умолчанию три роли в сводке')
  assert.equal(findAll(buildPage, (element) => element.props['data-session-select'] !== undefined).length, 1, 'выбор сессии')
  const options = findAll(buildPage, (element) => element.type === 'option')
  assert.deepEqual(options.map((option) => textsOf(option).join('')), ['Выберите сессию…', 'Основная сессия', 'Другая сессия'], 'субагенты скрыты, свежие сессии сверху')
  assert.equal(findAll(buildPage, (element) => element.props.className === 'dsh-team-pre').length, 0, 'пустой предпросмотр не рисует <pre>')
  assert.ok(textsOf(cards[cards.length - 1]).join(' ').includes(t('previewEmpty')))

  for (const titleKey of ['titleSend', 'titleCopy', 'titleExport', 'titleClear', 'titleEditRoles']) {
    assert.ok(buttonByTitle(buildPage, t(titleKey)), `кнопка ${titleKey}`)
  }
  assert.ok(buttonByTitle(buildPage, t('titleBuild')) === undefined, 'лишняя кнопка «Собрать» убрана')
  assert.equal(findAll(buildPage, (element) => element.props.className === 'dsh-team-search')[0].props.title, t('titleSearch'))
  assert.ok(findAll(buildPage, (element) => element.props.className === 'dsh-team-area')[0].props.title, 'подсказка у поля задачи')

  const templates = renderTeam(client, { tab: 'templates' }).page
  assert.ok(buttonByTitle(templates, t('titleSaveTemplate')), 'сохранение шаблона — на вкладке шаблонов')
  assert.ok(buttonByTitle(templates, t('titleExportTemplates')), 'экспорт шаблонов')
  const importer = findAll(templates, (element) => element.props.className?.includes('dsh-team-import'))[0]
  assert.ok(importer, 'импорт JSON — label-кнопка с файловым input')
  assert.equal(importer.props.title, t('titleImportTemplates'))
})

test('вкладка «Роли и порядок»: объяснение галочек, план, переключатель и чек-лист', () => {
  const rolesPage = renderTeam(client, { tab: 'roles' }).page
  const text = textsOf(rolesPage).join(' ')
  assert.ok(text.includes(t('rolesTabHint')), 'объяснение, что значит галочка роли')
  assert.ok(text.includes(t('parallelLabel')), 'понятная подпись переключателя')
  assert.ok(text.includes(t('parallelHint')), 'подсказка, когда включать')
  assert.ok(text.includes(t('checklistHint')), 'объяснение чек-листа')
  const steps = findAll(rolesPage, (element) => element.props.className === 'dsh-team-plan-step')
  assert.deepEqual(steps.map((step) => step.props['data-stage']), ['analyze', 'implement', 'verify'], 'порядок по умолчанию')
  const checkbox = findAll(rolesPage, (element) => element.type === 'input' && element.props.type === 'checkbox')
  assert.equal(checkbox.length, 19, '11 ролей + переключатель параллельности + 7 пунктов чек-листа')
  assert.ok(buttonByTitle(rolesPage, t('titleBackToBuild')), 'возврат к заданию')
})

test('предпросмотр с задачей: готовый текст и подсветка подстановок', () => {
  const filled = renderTeam(client, {
    task: 'Проверить {workspace} и {plugin}',
    roles: { researcher: true, doer: true, checker: true },
    values: { workspace: 'E:\\work', plugin: 'dsh-team' },
  })
  const pre = findAll(filled.page, (element) => element.props.className === 'dsh-team-pre')[0]
  assert.ok(pre, 'предпросмотр с задачей')
  const text = textsOf(pre).join('')
  assert.ok(text.includes(t('heading')))
  assert.ok(text.includes(t('taskLabel')))
  assert.ok(text.includes(t('planLabel')))
  assert.ok(text.includes(t('checklistLabel')))
  assert.ok(text.includes('E:\\work') && text.includes('dsh-team'))
  assert.ok(findAll(pre, (element) => element.props.className === 'dsh-team-mark').length >= 2, 'подстановки подсвечены')
  assert.match(filled.css, /\.dsh-team-pre\{[^}]*max-height:220px[^}]*overflow-y:auto/, 'предпросмотр прокручивается')
})

test('кнопки — единая система: 36/32 px, radius 10, primary мягкая заливка', () => {
  assert.match(css, /\.dsh-team-btn\{[^}]*height:36px[^}]*padding:0 14px[^}]*border-radius:10px[^}]*white-space:nowrap/, 'кнопки 36/10')
  assert.match(css, /\.dsh-team-btn\.is-small\{height:32px\}/, 'маленькие 32')
  assert.match(css, /\.dsh-team-btn\.is-primary\{[^}]*brand-primary\) 18%[^}]*color:var\(--dsw-alias-brand-primary\)/, 'primary — мягкая заливка')
  assert.match(css, /\.dsh-team-btn:focus-visible\{outline:2px solid/, 'focus-visible у кнопок')
  assert.match(css, /\.dsh-team-btn:hover:not\(:disabled\)\{background:var\(--dsw-alias-interactive-bg-hover\)/, 'hover у кнопок')
  assert.doesNotMatch(css, /color:#fff|background:#fff/, 'нет белого текста/фона')
  assert.doesNotMatch(
    css,
    /\.dsh-team-(btn|chip|category|icon-btn)[^{]*\{[^}]*border-radius:999px/,
    'без кнопок-пилюль',
  )

  const buttons = findAll(page, (element) => element.type === 'button')
  assert.ok(buttons.length >= 10, 'кнопки на странице есть')
  for (const button of buttons) {
    assert.equal(button.props.type, 'button', 'все кнопки type=button')
    assert.equal(button.props.style, undefined, 'кнопки оформлены классами, без inline-стилей')
    assert.ok(
      /^(dsh-team-btn|dsh-team-icon-btn|dsh-team-category|dsh-team-template|dsh-team-tab)/.test(String(button.props.className ?? '')),
      `кнопка в единой системе: ${button.props.className}`,
    )
  }
  for (const iconButton of findAll(page, (element) => element.props.className === 'dsh-team-icon-btn')) {
    assert.ok(iconButton.props.title, 'у иконочной кнопки есть подсказка')
    assert.ok(iconButton.props['aria-label'], 'у иконочной кнопки есть aria-label')
  }
})

test('адаптив 1280/1024/768/480: без горизонтального вылета', () => {
  assert.match(css, /\.dsh-team-page\{[^}]*width:100%[^}]*max-width:960px[^}]*box-sizing:border-box/)
  assert.match(css, /\.dsh-team-page\{[^}]*min-width:0/)
  assert.match(css, /\.dsh-team-head\{[^}]*flex-wrap:wrap/)
  assert.match(css, /\.dsh-team-head-actions\{[^}]*flex-wrap:wrap/)
  assert.match(css, /\.dsh-team-card\{[^}]*min-width:0/)
  assert.match(css, /\.dsh-team-row\{[^}]*flex-wrap:wrap/)
  assert.match(css, /\.dsh-team-categories\{[^}]*flex-wrap:wrap/)
  assert.match(css, /\.dsh-team-btn\{[^}]*max-width:100%/)
  assert.match(css, /@media \(max-width:640px\)\{\.dsh-team-page\{padding:18px 16px !important;padding-bottom:24px !important\}/)
  assert.match(css, /@media \(max-width:480px\)\{\.dsh-team-page\{padding:14px 12px !important;padding-bottom:20px !important\}/)
  assert.match(css, /@media \(max-width:480px\)\{[^@]*\.dsh-team-btn\{width:100%/, 'на 480 кнопки на всю строку')
  assert.match(css, /@media \(max-width:480px\)\{[^@]*\.dsh-team-head-icon\{width:44px;height:44px/, 'на 480 иконка меньше')
  assert.match(css, /@media \(max-width:480px\)\{[^@]*\.dsh-team-roles\{grid-template-columns:minmax\(0, 1fr\)\}/, 'на 480 роли в одну колонку')
  assert.match(css, /@media \(max-width:640px\)\{[^@]*\.dsh-team-values\{grid-template-columns:minmax\(0, 1fr\)\}/, 'на 640 значения в одну колонку')
  assert.match(css, /\.dsh-team-template\{[^}]*width:100%/, 'карточка шаблона не шире колонки')
  assert.doesNotMatch(css, /(?<![-a-z])width:\s*\d{3,}px/, 'нет фиксированных ширин больше 300 px')
})

test('вложенные длинные блоки прокручиваются сами, а не обрезаются', () => {
  for (const selector of ['dsh-team-catalog', 'dsh-team-user-list', 'dsh-team-board-list', 'dsh-team-pre']) {
    assert.match(css, new RegExp(`\\.${selector}\\{[^}]*max-height:[^}]*overflow-y:auto`), `${selector}: max-height + overflow-y`)
  }
  assert.match(css, /\.dsh-team-catalog\{[^}]*overscroll-behavior:contain/)
  assert.match(css, /\.dsh-team-pre\{[^}]*overscroll-behavior:contain/)
  assert.match(css, /\.dsh-team-board-list\{[^}]*overscroll-behavior:contain/)
  // Ни один inline max-height не должен обрезать контент.
  for (const element of findAll(page, (item) => (item.props?.style ?? {}).maxHeight !== undefined)) {
    const style = element.props.style
    const scrollable =
      style.overflowY === 'auto' ||
      style.overflowY === 'scroll' ||
      style.overflow === 'auto' ||
      style.overflow === 'scroll' ||
      element.type === 'textarea'
    assert.ok(scrollable, `у ${element.props.className ?? element.type} с max-height есть прокрутка`)
  }
})

test('тексты: длинные абзацы по ширине, слова не рвутся посередине', () => {
  assert.match(css, /\.dsh-team-hint\{[^}]*text-align:justify[^}]*hyphens:auto/, 'hint: justify + hyphens')
  assert.match(css, /\.dsh-team-head-sub\{[^}]*text-align:justify[^}]*hyphens:auto/, 'подзаголовок: justify')
  assert.match(css, /\.dsh-team-role-does,[^{]*\{[^}]*text-align:justify/, 'описания ролей по ширине')
  assert.match(css, /\.dsh-team-role-name\{[^}]*overflow-wrap:normal;word-break:normal/, 'имя роли не рвётся')
  assert.match(css, /\.dsh-team-notice\{[^}]*text-align:justify/, 'уведомление по ширине')
})

test('версия 1.4.0', () => {
  assert.match(PACKAGE.version, /^\d+\.\d+\.\d+$/)
  assert.equal(PACKAGE.version, '1.4.0')
})
