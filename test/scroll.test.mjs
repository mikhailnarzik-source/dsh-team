/**
 * Вертикальный скролл страницы плагина «Команда».
 *
 * Требование: если контент выше окна, страница не обрезается. Корень —
 * box-sizing:border-box; width:100%; min-height:0; max-height:100%;
 * overflow-y:auto; overscroll-behavior:contain; padding-bottom; у
 * flex-родителя — flex:1 1 auto. Фиксированной height в px нет. Вложенные
 * блоки с max-height прокручиваются внутри.
 *
 * Живая геометрия (нижний элемент достижим, нет горизонтального вылета на
 * 1280/1024/768/480 px) проверяется headless-стендом
 * tools/team-templates-stand.mjs + Playwright.
 */
import test from 'node:test'
import assert from 'node:assert/strict'
import { loadClient, renderTeam, findAll, pageCss, PACKAGE } from './helpers.mjs'

const client = loadClient()

/** Тела всех CSS-правил с точным селектором. */
function ruleBodies(css, selector) {
  const pattern = new RegExp(selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\s*\\{', 'g')
  const bodies = []
  let match
  while ((match = pattern.exec(css)) !== null) {
    const start = match.index + match[0].length
    const end = css.indexOf('}', start)
    if (end === -1) break
    bodies.push(css.slice(start, end))
    pattern.lastIndex = end
  }
  return bodies
}

function cssHasRule(css, selector, parts, label) {
  const bodies = ruleBodies(css, selector)
  assert.ok(bodies.length > 0, `${label}: нет CSS-правила для ${selector}`)
  const dump = bodies.join(';')
  for (const part of parts) {
    assert.ok(dump.includes(part), `${label}: в CSS ${selector} нет «${part}»`)
  }
}

function paddingBottomOf(style) {
  if (typeof style.paddingBottom === 'number') return style.paddingBottom
  const parts = String(style.padding ?? '').trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return 0
  const bottom = parts.length >= 3 ? parts[2] : parts[0]
  const value = Number.parseFloat(bottom)
  return Number.isFinite(value) ? value : 0
}

function assertScrollRoot(style, label) {
  assert.equal(style.boxSizing, 'border-box', `${label}: box-sizing:border-box`)
  assert.equal(style.width, '100%', `${label}: width:100%`)
  assert.equal(style.minHeight, 0, `${label}: min-height:0`)
  assert.equal(style.maxHeight, '100%', `${label}: max-height:100%`)
  assert.equal(style.overflowY, 'auto', `${label}: overflow-y:auto`)
  assert.equal(style.overscrollBehavior, 'contain', `${label}: overscroll-behavior:contain`)
  assert.equal(style.flex, '1 1 auto', `${label}: flex:1 1 auto у flex-родителя`)
  assert.ok(paddingBottomOf(style) >= 20, `${label}: нижний отступ не меньше 20 px`)
  assert.ok(style.height === undefined || !/^[\d.]+px$/.test(String(style.height)), `${label}: нет фиксированной height`)
  assert.ok(!String(style.height ?? '').includes('100vh'), `${label}: нет height:100vh`)
}

test('main-панель: корень ограничивает высоту и прокручивается', () => {
  const main = client.slots.find((entry) => entry.options.name === 'main')
  assert.ok(main !== undefined, 'main-панель зарегистрирована')
  const { page, css } = renderTeam(client)
  assertScrollRoot(page.props.style ?? {}, 'main')
  cssHasRule(css, '.dsh-team-page', [
    'box-sizing:border-box',
    'width:100%',
    'min-height:0',
    'max-height:100%',
    'overflow-y:auto',
    'overscroll-behavior:contain',
  ], 'main CSS')
})

test('секция plugins.detail.section: тот же прокручиваемый корень', () => {
  const section = client.slots.find((entry) => entry.options.name === 'plugins.detail.section')
  assert.ok(section, 'секция зарегистрирована')
  const page = renderTeam(client).page
  assertScrollRoot(page.props.style ?? {}, 'detail')
  assert.equal(findAll(page, (element) => element.props.className === 'dsh-team-page').length, 1)
})

test('вложенные блоки с max-height прокручиваются внутри, а не обрезаются', () => {
  const { page, css } = renderTeam(client)
  for (const selector of ['.dsh-team-pre', '.dsh-team-catalog', '.dsh-team-user-list', '.dsh-team-board-list']) {
    cssHasRule(css, selector, ['max-height:', 'overflow-y:auto'], `вложенный ${selector}`)
  }
  // Любой inline max-height обязан иметь собственный overflow.
  for (const element of findAll(page, (item) => (item.props?.style ?? {}).maxHeight !== undefined)) {
    const style = element.props.style
    const scrollable =
      style.overflowY === 'auto' ||
      style.overflowY === 'scroll' ||
      style.overflow === 'auto' ||
      style.overflow === 'scroll' ||
      element.type === 'textarea'
    assert.ok(scrollable, `элемент с max-height должен прокручиваться сам: ${JSON.stringify(style).slice(0, 160)}`)
  }
})

test('вкладки переносятся, шаблоны в сетке, страница остаётся 960', () => {
  const css = pageCss(renderTeam(client).page)
  assert.match(css, /\.dsh-team-page\{[^}]*max-width:960px/)
  assert.match(css, /\.dsh-team-tabs\{[^}]*flex-wrap:wrap/)
  assert.match(css, /\.dsh-team-templates\{[^}]*repeat\(auto-fit, minmax\(min\(100%, 224px\), 1fr\)\)/)
})

test('версия 1.2.0', () => {
  assert.match(PACKAGE.version, /^\d+\.\d+\.\d+$/)
  assert.equal(PACKAGE.version, '1.2.0')
})
