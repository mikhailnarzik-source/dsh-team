import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { ROOT, loadClient } from './helpers.mjs'

/** Допустимые стратегии слияния файла в профиле DSH. */
const MERGE_KINDS = new Set(['byId', 'replace', 'byKey'])

/** Признаки секретов и машинного состояния: такие файлы объявлять нельзя. */
const FORBIDDEN = ['vault', 'secret', 'token', 'credential', 'password', 'keychain', 'device']

/** Прочитать package.json как байты: BOM ломается на JSON.parse, поэтому проверяем явно. */
async function readManifest() {
  const bytes = await readFile(join(ROOT, 'package.json'))
  assert.equal(
    bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf,
    false,
    'package.json без BOM',
  )
  return JSON.parse(bytes.toString('utf8'))
}

test('package.json: dsh.profile.files — массив, элементов нет', async () => {
  const manifest = await readManifest()
  const files = manifest.dsh?.profile?.files
  assert.ok(Array.isArray(files), 'dsh.profile.files — массив')
  // У «Команды» нет серверных файлов данных: шаблоны, история и чек-лист —
  // состояние браузера (localStorage), профиль его не переносит.
  assert.deepEqual(files, [], 'объявлять нечего — постоянных файлов данных нет')

  for (const entry of files) {
    assert.equal(typeof entry.path, 'string', 'path — строка')
    assert.ok(entry.path.trim() !== '', 'path не пустой')
    assert.ok(MERGE_KINDS.has(entry.merge), `merge из ${[...MERGE_KINDS].join('/')}`)
    assert.ok(Number.isInteger(entry.schema) && entry.schema > 0, 'schema — целое > 0')
    assert.ok(Number.isInteger(entry.limit) && entry.limit > 0, 'limit — целое > 0')
    for (const marker of FORBIDDEN) {
      assert.equal(entry.path.toLowerCase().includes(marker), false, `в пути нет «${marker}»`)
    }
  }
})

test('dsh-team: данные только в localStorage браузера, host не трогает диск', async () => {
  const host = await readFile(join(ROOT, 'index.js'), 'utf8')
  assert.equal(host.includes('node:fs'), false, 'host-часть не работает с файлами')
  assert.equal(host.includes('homedir'), false, 'host-часть не строит путь к домашнему каталогу')

  const client = await readFile(join(ROOT, 'client.js'), 'utf8')
  for (const key of ['dsh-team:history', 'dsh-team:templates', 'dsh-team:checklist']) {
    assert.ok(client.includes(`'${key}'`), `ключ localStorage ${key}`)
  }
  assert.equal(/dsh-team[\\/][\w.-]+\.json/.test(client), false, 'в клиенте нет файлов данных ~/.dsh')

  // Поведение: сохранение шаблона и отметки чек-листа пишут в localStorage.
  const scenario = loadClient()
  scenario.module.writeUserTemplates([
    { id: 'u1', name: 'x', task: 'y', roles: { doer: true }, parallel: true, at: '' },
  ])
  scenario.module.writeChecklist({ tests: true })
  scenario.module.writeHistory([scenario.module.buildHistoryEntry({ task: 'z', roles: {}, parallel: true })])
  for (const key of ['dsh-team:templates', 'dsh-team:checklist', 'dsh-team:history']) {
    assert.notEqual(scenario.storage.raw(key), null, `запись в ${key}`)
  }
})

test('package.json: существующие части dsh сохранены', async () => {
  const manifest = await readManifest()
  assert.equal(manifest.dsh?.bundle?.patch, './cordis.patch.yml')
  assert.equal(manifest.dsh?.client?.platform, 'web')
  assert.equal(manifest.dsh?.client?.immediately, true)
  assert.deepEqual(manifest.dsh.client.inject, [
    '@deepseek-ai/dsh-client-locale',
    '@deepseek-ai/dsh-client-ui-plugin-manager',
    '@deepseek-ai/dsh-client-ui-slots',
  ])
})
