#!/usr/bin/env node
/**
 * Вшить prompts/*.md в client.js.
 *
 * Браузерная часть плагина не читает диск, поэтому тексты шаблонов лежат в
 * client.js статическими строками. Источник — файлы prompts/: этот скрипт
 * заменяет блок между маркерами PROMPTS_BLOCK_START/END так, чтобы файлы и
 * строки всегда совпадали. Тест test/templates.test.mjs проверяет равенство.
 *
 * Запуск: node tools/build-prompts.mjs
 * Проверка без записи: node tools/build-prompts.mjs --check
 */
import { readFile, writeFile } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const CLIENT = join(ROOT, 'client.js')
const PROMPTS = join(ROOT, 'prompts')
const FILES = [
  ['audit', 'audit.md'],
  ['release', 'release.md'],
  ['new-device', 'new-device.md'],
  ['incident', 'incident.md'],
  ['migration', 'migration.md'],
  ['research', 'research.md'],
  ['documentation', 'documentation.md'],
  ['review', 'review.md'],
  ['restore-data', 'restore-data.md'],
]

/** Экранировать содержимое под template literal в JS. */
function literal(text) {
  if (text.includes('`') || text.includes('${')) {
    throw new Error('в prompts/*.md есть ` или ${ — нельзя вшить как template literal')
  }
  return '`' + text + '`'
}

const entries = []
for (const [key, file] of FILES) {
  const text = await readFile(join(PROMPTS, file), 'utf8')
  if (!text.trim()) throw new Error(`${file}: пустой файл`)
  entries.push(`      ${/^[a-z]+$/.test(key) ? key : `'${key}'`}: ${literal(text)},`)
}
const block = [
  '    /* PROMPTS_BLOCK_START */',
  '    /* Тексты шаблонов задач вшиваются из prompts/*.md скриптом',
  '       tools/build-prompts.mjs — файлы и строки не расходятся. */',
  '    const TASK_PROMPTS = {',
  ...entries,
  '    }',
  '    /* PROMPTS_BLOCK_END */',
].join('\n')

const source = await readFile(CLIENT, 'utf8')
const start = source.indexOf('    /* PROMPTS_BLOCK_START */')
const end = source.indexOf('    /* PROMPTS_BLOCK_END */')
if (start === -1 || end === -1 || end < start) throw new Error('в client.js нет маркеров PROMPTS_BLOCK_*')
const next = source.slice(0, start) + block + source.slice(end + '    /* PROMPTS_BLOCK_END */'.length)

if (process.argv.includes('--check')) {
  if (next !== source) {
    console.error('client.js устарел: запустите node tools/build-prompts.mjs')
    process.exitCode = 1
  } else {
    console.log('prompts: client.js совпадает с prompts/*.md')
  }
} else {
  await writeFile(CLIENT, next, 'utf8')
  console.log(`prompts: вшито шаблонов ${entries.length} → client.js`)
}
