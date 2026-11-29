/**
 * Browser half of `dsh-team`.
 *
 * Панель собирает задание для команды помощников: шаблон, роли, объём работы и
 * готовый текст, который остаётся вставить в поле ввода. Сборка текста —
 * единственная задача плагина, поэтому здесь нет ни маршрутов, ни хранилища:
 * история последних заданий лежит в localStorage.
 *
 * Страница оформлена в общем стиле: центрированный контейнер 960, шапка с
 * иконкой, чипом порядка запуска и кнопкой «Обновить», карточки-секции.
 */
window.__ModuleLoader__.load({
  id: 'dsh-team',
  factory: (require) => {
    const module = { exports: {} }
    const exports = module.exports
    const React = require('react')
    const h = React.createElement

    const NS = 'dshTeam'
    const HISTORY_KEY = 'dsh-team:history'
    const HISTORY_LIMIT = 5

    // Собственная панель плагина в левой панели: ключ main-панели и id строки
    // обязаны совпадать, иначе клик не найдёт страницу. id в состоянии
    // видимости dsh-polish — короткий ('team'), без префикса 'plugin-'.
    const PANEL_ID = 'plugin-team'
    const PANEL_SHORT_ID = 'team'
    const PANEL_ORDER = 24
    const PANEL_VISIBILITY_KEY = 'dsh-polish:panel-visibility'
    const PANELS_CHANGED_EVENT = 'dsh-polish:panels-changed'

    const en = {
      title: 'Team',
      heading: 'Team of assistants',
      hint: 'Pick a template, describe the task, choose the roles — the panel prepares a ready request. Paste it into the message field and send.',
      refresh: 'Refresh',
      chipParallel: 'In parallel',
      chipSequential: 'One by one',
      templateLabel: 'Template',
      templateCustom: 'Own task',
      templateReview: 'Code review',
      templateRefactor: 'Refactoring',
      templateResearch: 'Research',
      templateTests: 'Tests',
      templateHint: 'The template only fills the task and the roles — edit the text after choosing.',
      reviewSeed: 'Review the code in <path>: find errors and risks, suggest concrete fixes.',
      refactorSeed: 'Refactor <what>: keep behaviour, simplify the structure, run the tests.',
      researchSeed: 'Research <topic>: gather facts from the code and documentation, summarise the key findings.',
      testsSeed: 'Write tests for <what>: cover the main scenarios and edge cases.',
      taskLabel: 'Task for the team',
      taskPlaceholder: 'For example: review the sync plugin and suggest three fixes',
      rolesLabel: 'Roles',
      roleResearcher: 'Explorer — gathers facts and files',
      roleDoer: 'Doer — writes the code',
      roleChecker: 'Reviewer — checks the result',
      parallelLabel: 'Run in parallel',
      copy: 'Copy',
      copied: 'Copied — paste it into the message field',
      clear: 'Clear',
      previewLabel: 'Ready request',
      previewEmpty: 'Describe the task above to see the request.',
      needTask: 'Add a task description first.',
      historyLabel: 'Recent requests',
      historyEmpty: 'Copied requests appear here.',
      open: 'Open',
      collapse: 'Collapse',
      titleRefresh: 'Re-read the request history from browser storage and clear the message',
      titleCopy: 'Copy the ready request to the clipboard',
      titleClear: 'Clear the task field and the message',
      titleChipParallel: 'Helpers run in parallel — this line goes into the ready request',
      titleChipSequential: 'Helpers run one by one — this line goes into the ready request',
      titleTemplate: 'The template fills only the task and the roles — the text can be edited after choosing',
      titleTask: 'Describe the task — the panel will assemble the request for the team',
      titleParallel: 'Checked — helpers run in parallel; unchecked — one by one. This goes into the request.',
      titleHistory: 'A click restores the request from history into the fields',
      templatesLabel: 'Task templates',
      templatesHint: 'Ready-made tasks for common scenarios: fill in the values and create the task. The text stays editable — it is an ordinary task.',
      templateValuesLabel: 'Values to substitute',
      templateValuesHint: 'Empty fields stay as {workspace} and {plugin} — you can fill them in by hand.',
      workspaceLabel: 'Workspace',
      workspacePlaceholder: 'for example: D:\\Projects\\app',
      pluginLabel: 'Plugin',
      pluginPlaceholder: 'for example: dsh-team',
      dateAutoLabel: 'Date',
      createFromTemplate: 'Create task from template',
      copyTemplate: 'Copy',
      templateCreated: 'The task was created from the template — check the text and add details.',
      templateCopied: 'Template copied — paste it into the message field',
      titleTemplates: 'Four ready templates: architecture audit, plugin release, new device, incident',
      titleWorkspace: 'The workspace path is substituted for {workspace}',
      titlePlugin: 'The plugin name is substituted for {plugin}',
      titleCreateFromTemplate: 'Fill the task field with this template and apply its roles',
      titleCopyTemplate: 'Copy the template text with the current values to the clipboard',
      taskAuditTitle: 'Architecture audit',
      taskAuditDesc: 'Map the layers, find risks and gaps in the tests, propose a plan — without changing the code.',
      taskAuditStep1: 'Map files, entry points and imports',
      taskAuditStep2: 'Check layer boundaries and duplication',
      taskAuditStep3: 'Find at least five risks: file and line',
      taskAuditStep4: 'Report: priorities P0–P2 and the fix plan',
      taskReleaseTitle: 'Plugin release',
      taskReleaseDesc: 'Check the version, package, tests and diff, then prepare the release and rollback.',
      taskReleaseStep1: 'Synchronise the version and package files[]',
      taskReleaseStep2: 'Run node --check and the full test suite',
      taskReleaseStep3: 'Review the diff: no secrets or debug logs',
      taskReleaseStep4: 'Report: version, changes, rollback',
      taskNewDeviceTitle: 'New device',
      taskNewDeviceDesc: 'Restore DSH from the archive on a new computer and prove nothing was lost.',
      taskNewDeviceStep1: 'Back up sessions, storages and the profile',
      taskNewDeviceStep2: 'Restore secrets only from the vault',
      taskNewDeviceStep3: 'Check sync marks before enabling the mirror',
      taskNewDeviceStep4: 'Run the checklist: plugins, sync, vault, token',
      taskIncidentTitle: 'Incident review',
      taskIncidentDesc: 'Find the root cause instead of treating the symptom: facts first, then one hypothesis, then a fix.',
      taskIncidentStep1: 'Record the symptoms and the exact error text',
      taskIncidentStep2: 'Collect logs, versions and recent changes',
      taskIncidentStep3: 'Reproduce on the shortest step, one hypothesis',
      taskIncidentStep4: 'Report: cause, fix, prevention test',
    }
    const ru = {
      title: 'Команда',
      heading: 'Команда помощников',
      hint: 'Выберите шаблон, опишите задачу и отметьте роли — панель соберёт готовое задание. Останется вставить его в поле ввода и отправить.',
      refresh: 'Обновить',
      chipParallel: 'Параллельно',
      chipSequential: 'По очереди',
      templateLabel: 'Шаблон',
      templateCustom: 'Своя задача',
      templateReview: 'Ревью кода',
      templateRefactor: 'Рефакторинг',
      templateResearch: 'Исследование',
      templateTests: 'Тесты',
      templateHint: 'Шаблон заполняет только задачу и роли — текст можно править после выбора.',
      reviewSeed: 'Проведи ревью кода в <путь>: найди ошибки и риски, предложи конкретные правки.',
      refactorSeed: 'Отрефактори <что>: сохрани поведение, упрости структуру, прогони тесты.',
      researchSeed: 'Исследуй <тему>: собери факты из кода и документации, выдели ключевые выводы.',
      testsSeed: 'Напиши тесты для <что>: покрой основные сценарии и крайние случаи.',
      taskLabel: 'Задача для команды',
      taskPlaceholder: 'Например: проверь плагин синхронизации и предложи три исправления',
      rolesLabel: 'Роли',
      roleResearcher: 'Исследователь — собирает факты и файлы',
      roleDoer: 'Исполнитель — пишет код',
      roleChecker: 'Проверяющий — проверяет результат',
      parallelLabel: 'Запустить параллельно',
      copy: 'Скопировать',
      copied: 'Скопировано — вставьте в поле ввода',
      clear: 'Очистить',
      previewLabel: 'Готовое задание',
      previewEmpty: 'Опишите задачу выше, чтобы увидеть задание.',
      needTask: 'Сначала опишите задачу.',
      historyLabel: 'Последние задания',
      historyEmpty: 'Скопированные задания появятся здесь.',
      open: 'Открыть',
      collapse: 'Свернуть',
      titleRefresh: 'Перечитать историю заданий из хранилища браузера и сбросить сообщение',
      titleCopy: 'Скопировать готовое задание в буфер обмена',
      titleClear: 'Очистить поле задачи и сообщение',
      titleChipParallel: 'Помощники запускаются параллельно — эта строка попадёт в готовое задание',
      titleChipSequential: 'Помощники запускаются по очереди — эта строка попадёт в готовое задание',
      titleTemplate: 'Шаблон заполняет только задачу и роли — текст можно править после выбора',
      titleTask: 'Опишите задачу — панель соберёт из неё задание для команды',
      titleParallel: 'Отмечено — помощники запускаются параллельно, снято — по очереди. Строка попадёт в задание.',
      titleHistory: 'Клик возвращает задание из истории в поля',
      templatesLabel: 'Шаблоны задач',
      templatesHint: 'Готовые задания для частых сценариев: заполните значения и создайте задачу. Текст остаётся правимым — это обычная задача.',
      templateValuesLabel: 'Значения для подстановки',
      templateValuesHint: 'Пустые поля останутся как {workspace} и {plugin} — их можно дописать вручную.',
      workspaceLabel: 'Рабочая папка',
      workspacePlaceholder: 'например: D:\\Projects\\app',
      pluginLabel: 'Плагин',
      pluginPlaceholder: 'например: dsh-team',
      dateAutoLabel: 'Дата',
      createFromTemplate: 'Создать задачу из шаблона',
      copyTemplate: 'Скопировать',
      templateCreated: 'Задача создана из шаблона — проверьте текст и дополните.',
      templateCopied: 'Шаблон скопирован — вставьте в поле ввода',
      titleTemplates: 'Четыре готовых шаблона: аудит архитектуры, релиз плагина, новое устройство, разбор сбоя',
      titleWorkspace: 'Путь к рабочей папке подставится вместо {workspace}',
      titlePlugin: 'Имя плагина подставится вместо {plugin}',
      titleCreateFromTemplate: 'Заполнить поле задачи этим шаблоном и включить его роли',
      titleCopyTemplate: 'Скопировать текст шаблона с текущими значениями в буфер обмена',
      taskAuditTitle: 'Аудит архитектуры',
      taskAuditDesc: 'Разобрать слои, найти риски и пробелы в тестах, предложить план — без правок кода.',
      taskAuditStep1: 'Карта файлов, точек входа и импортов',
      taskAuditStep2: 'Границы слоёв и дублирование',
      taskAuditStep3: 'Не менее пяти рисков: файл и строка',
      taskAuditStep4: 'Отчёт: приоритеты P0–P2 и план правок',
      taskReleaseTitle: 'Релиз плагина',
      taskReleaseDesc: 'Сверить версию, пакет, тесты и дифф, подготовить релиз и откат.',
      taskReleaseStep1: 'Версия и поля пакета, files[]',
      taskReleaseStep2: 'node --check и полный прогон тестов',
      taskReleaseStep3: 'Дифф: без секретов и отладочных логов',
      taskReleaseStep4: 'Отчёт: версия, изменения, откат',
      taskNewDeviceTitle: 'Новое устройство',
      taskNewDeviceDesc: 'Развернуть DSH из архива на новом компьютере и доказать, что ничего не потерялось.',
      taskNewDeviceStep1: 'Бэкап сессий, storages и профиля',
      taskNewDeviceStep2: 'Секреты только из сейфа',
      taskNewDeviceStep3: 'Сверить метки, потом включать зеркало',
      taskNewDeviceStep4: 'Чек-лист: плагины, синхронизация, сейф, токен',
      taskIncidentTitle: 'Разбор сбоя',
      taskIncidentDesc: 'Найти первопричину, а не лечить симптом: сначала факты, потом одна гипотеза, потом фикс.',
      taskIncidentStep1: 'Симптомы и дословный текст ошибки',
      taskIncidentStep2: 'Логи, версии и последние изменения',
      taskIncidentStep3: 'Воспроизвести коротким шагом, одна гипотеза',
      taskIncidentStep4: 'Отчёт: причина, фикс, тест-профилактика',
    }

    /** Шаблоны заданий: что подставить в поле и какие роли включить. */
    const TEMPLATES = [
      { id: 'custom', labelKey: 'templateCustom', seed: '', roles: { researcher: true, doer: true, checker: false }, parallel: true },
      { id: 'review', labelKey: 'templateReview', seedKey: 'reviewSeed', roles: { researcher: true, doer: false, checker: true }, parallel: true },
      { id: 'refactor', labelKey: 'templateRefactor', seedKey: 'refactorSeed', roles: { researcher: true, doer: true, checker: true }, parallel: false },
      { id: 'research', labelKey: 'templateResearch', seedKey: 'researchSeed', roles: { researcher: true, doer: false, checker: false }, parallel: true },
      { id: 'tests', labelKey: 'templateTests', seedKey: 'testsSeed', roles: { researcher: false, doer: true, checker: true }, parallel: false },
    ]

    /* PROMPTS_BLOCK_START */
    /* Тексты шаблонов задач вшиваются из prompts/*.md скриптом
       tools/build-prompts.mjs — файлы и строки не расходятся. */
    const TASK_PROMPTS = {
      audit: `# Аудит архитектуры: {workspace}

Дата: {date}. Рабочая папка: {workspace}. Плагин/проект: {plugin}.

Цель: понять, как устроен код, и найти риски. В этом задании ничего не правим — только читаем, проверяем и отчитываемся.

## Что сделать

- [ ] Собрать карту файлов и точек входа: какие слои есть (host, client, lib, test), кто кого импортирует. Начать с package.json, index.js, client.js, README и DETAIL.
- [ ] Проверить границы слоёв: нет ли браузерного кода в host-части, дублирования логики, циклических импортов и «мёртвых» экспортов.
- [ ] Пройти по швам: конфиг, маршруты и слоты, хранение, обработка ошибок, пустые состояния, локали.
- [ ] Найти не менее пяти рисков. Для каждого: файл и строка, чем грозит пользователю, как исправить.
- [ ] Посмотреть тесты: что покрыто, каких сценариев не хватает. Тесты не писать — только список пробелов.

## Критерии готовности

- Таблица рисков с приоритетами: P0 — ломает работу, P1 — заметно мешает, P2 — мелочь.
- План правок на одну-две итерации, без переписывания с нуля.
- Явно указано, что проверено и чем: чтение кода, прогон тестов, живой запуск.

## Отчёт

Коротко: структура слоёв, риски по приоритетам, пробелы в тестах, план. Без общих слов и без правок кода.
`,
      release: `# Релиз плагина: {plugin}

Дата: {date}. Рабочая папка: {workspace}. Плагин: {plugin}.

Цель: выпустить релиз без сюрпризов и без потери уже сделанного.

## Что сделать

- [ ] Сверить версию: package.json — единая semver, ровно +0.0.1 к текущей; в README, DETAIL и локалях нет противоречащей версии.
- [ ] Проверить package.json: files[] включает всё нужное (client.js, index.js, prompts, locale, docs, test), нет BOM, поля engines и dsh.bundle.patch на месте.
- [ ] Синтаксис и тесты: node --check для всех .js и .mjs, полный прогон тестов. Записать, сколько тестов было и стало, все ли зелёные.
- [ ] Просмотреть дифф: только заявленные файлы, нет секретов, абсолютных путей и отладочных console.log.
- [ ] Обновить README и DETAIL по изменениям; если менялся интерфейс — обновить скриншоты.
- [ ] Подготовить короткий отчёт: что вошло в релиз, как откатить, что проверить после установки.

## Критерии готовности

- Версия поднята, тесты зелёные, node --check чистый, дифф просмотрен.
- Указан точный список изменений и способ отката.
- Нет коммита и публикации, если владелец не просил: релиз выпускает владелец.

## Отчёт

Коротко: версия до и после, что вошло, результаты тестов, риски, что осталось за рамками релиза.
`,
      'new-device': `# Перенос DSH на новое устройство: {workspace}

Дата: {date}. Рабочая папка: {workspace}. Проверяемый плагин: {plugin}.

Цель: развернуть DeepSeek Harness на новом компьютере из архива и проверить, что ничего не потерялось.

## Что сделать

- [ ] До переноса сделать бэкап: sessions, storages, профиль, настройки плагинов. Проверить, что архив не пустой и открывается.
- [ ] Сверить окружение: Node 24, версия DSH, список плагинов и их версий на старом и новом устройстве.
- [ ] Секреты восстановить только из сейфа DSH или credential store; в репозиторий, документацию и логи их не писать.
- [ ] Синхронизацию подключать осторожно: не запускать старое зеркало, пока в tombstones есть метки на живые сессии. Сначала сверить метки с существующими сессиями.
- [ ] Прогнать проверки после переноса: включены ли плагины, состояние синхронизации, сейф, GitHub-токен, история расходов, открывается ли рабочая папка.
- [ ] Заполнить чек-лист «устройство готово»: новая сессия видна на обоих устройствах, очередь синхронизации пуста, в логе DSH нет ошибок.

## Критерии готовности

- Ни одна сессия не удалена и не перезаписана при переносе.
- Секретов нет в файлах, документах и диффе.
- Список «что перенесено, что проверено, что осталось» приложен к отчёту.

## Отчёт

Коротко: что перенесено, результаты каждой проверки, найденные расхождения, оставшиеся шаги. DSH без явной просьбы не перезапускать.
`,
      incident: `# Разбор сбоя: {plugin}

Дата: {date}. Рабочая папка: {workspace}. Место сбоя: {plugin}.

Цель: найти причину и не лечить вслепую. Сначала факты, потом гипотеза, потом фикс.

## Что сделать

- [ ] Зафиксировать симптомы: что ожидали, что получили, когда началось, повторяется ли. Текст ошибки и скриншот — дословно, без пересказа.
- [ ] Собрать факты: последние логи DSH и плагина, версии, недавние изменения (git diff, git log), состояние данных и очередей.
- [ ] Локализовать: воспроизвести на самом коротком шаге. Сформулировать одну гипотезу и проверить её одним экспериментом.
- [ ] Найти первопричину, а не только симптом: почему это не поймали тесты и проверки.
- [ ] Предложить фикс и тест, который его закрепляет. Отдельно перечислить, что не трогать и чем рискуем.
- [ ] Записать вывод: причина, исправление, профилактика — тест, проверка или правило.

## Критерии готовности

- Есть воспроизведение или явное объяснение, почему воспроизвести нельзя.
- Указаны файл и строка первопричины, а не только место падения.
- Предложен минимальный фикс и тест, который упал бы до него.

## Отчёт

Коротко: симптомы, причина, фикс, профилактика. Не менять данные сессий и не удалять карантин без явного разрешения.
`,
    }
    /* PROMPTS_BLOCK_END */

    /**
     * Библиотека шаблонов задач (идея 8): четыре частых сценария.
     * prompt — полный текст из prompts/*.md; поля в фигурных скобках
     * подставляет renderTemplate. stepKeys — короткий чек-лист для карточки.
     */
    const TASK_TEMPLATES = [
      {
        id: 'audit',
        icon: '🧭',
        titleKey: 'taskAuditTitle',
        descKey: 'taskAuditDesc',
        stepKeys: ['taskAuditStep1', 'taskAuditStep2', 'taskAuditStep3', 'taskAuditStep4'],
        fields: ['workspace', 'plugin', 'date'],
        roles: { researcher: true, doer: false, checker: true },
        parallel: true,
        prompt: TASK_PROMPTS.audit,
      },
      {
        id: 'release',
        icon: '🚀',
        titleKey: 'taskReleaseTitle',
        descKey: 'taskReleaseDesc',
        stepKeys: ['taskReleaseStep1', 'taskReleaseStep2', 'taskReleaseStep3', 'taskReleaseStep4'],
        fields: ['workspace', 'plugin', 'date'],
        roles: { researcher: true, doer: true, checker: true },
        parallel: false,
        prompt: TASK_PROMPTS.release,
      },
      {
        id: 'new-device',
        icon: '💻',
        titleKey: 'taskNewDeviceTitle',
        descKey: 'taskNewDeviceDesc',
        stepKeys: ['taskNewDeviceStep1', 'taskNewDeviceStep2', 'taskNewDeviceStep3', 'taskNewDeviceStep4'],
        fields: ['workspace', 'plugin', 'date'],
        roles: { researcher: true, doer: false, checker: true },
        parallel: false,
        prompt: TASK_PROMPTS['new-device'],
      },
      {
        id: 'incident',
        icon: '🚨',
        titleKey: 'taskIncidentTitle',
        descKey: 'taskIncidentDesc',
        stepKeys: ['taskIncidentStep1', 'taskIncidentStep2', 'taskIncidentStep3', 'taskIncidentStep4'],
        fields: ['workspace', 'plugin', 'date'],
        roles: { researcher: true, doer: true, checker: true },
        parallel: true,
        prompt: TASK_PROMPTS.incident,
      },
    ]

    /** Сегодняшняя дата в локальной зоне: ГГГГ-ММ-ДД. */
    function todayIso() {
      const now = new Date()
      const pad = (value) => String(value).padStart(2, '0')
      return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
    }

    /**
     * Подставить значения в текст шаблона: {workspace}, {plugin}, {date}.
     * Пустое значение не заменяется — плейсхолдер остаётся, его допишут вручную.
     */
    function renderTemplate(template, values = {}) {
      const text = typeof template === 'string' ? template : String(template?.prompt ?? '')
      const workspace = String(values.workspace ?? '').trim()
      const plugin = String(values.plugin ?? '').trim()
      const date = String(values.date ?? '').trim() || todayIso()
      const map = { workspace, plugin, date }
      return text.replace(/\{(workspace|plugin|date)\}/g, (match, key) => {
        const value = map[key]
        return value === '' ? match : value
      })
    }

    /** Что делает «Создать задачу из шаблона»: текст задания, роли и порядок запуска. */
    function buildTemplateTask(template, values = {}) {
      return {
        task: renderTemplate(template, values),
        roles: { ...template.roles },
        parallel: template.parallel,
      }
    }

    /** Общий каркас страницы и элементов управления. */
    const CSS = `
.dsh-team-page{width:100%;max-width:960px;margin:0 auto;padding:24px 28px;padding-bottom:40px;box-sizing:border-box;display:flex;flex-direction:column;gap:16px;flex:1 1 auto;min-width:0;min-height:0;max-height:100%;overflow-y:auto;overscroll-behavior:contain;scrollbar-width:thin;scrollbar-color:var(--dsw-alias-border-l3) transparent;color:var(--dsw-alias-label-primary);font:inherit;font-size:13px;line-height:20px}
.dsh-team-page>*{flex:0 0 auto}
.dsh-team-head{display:flex;align-items:center;gap:14px;flex-wrap:wrap}
.dsh-team-head-icon{flex:0 0 auto;display:flex;align-items:center;justify-content:center;width:52px;height:52px;border-radius:14px;font-size:24px;line-height:1;background:color-mix(in srgb, var(--dsw-alias-brand-primary) 18%, transparent);border:1px solid color-mix(in srgb, var(--dsw-alias-brand-primary) 34%, transparent)}
.dsh-team-head-text{flex:1 1 220px;min-width:0;display:flex;flex-direction:column;gap:2px}
.dsh-team-head-title{margin:0;font-size:20px;font-weight:600;line-height:26px}
.dsh-team-head-sub{margin:0;font-size:12.5px;font-weight:400;line-height:18px;color:var(--dsw-alias-label-secondary);display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;text-align:justify;hyphens:auto;text-justify:inter-word}
.dsh-team-head-actions{display:flex;align-items:center;gap:10px;flex-wrap:wrap;justify-content:flex-end;margin-left:auto}
.dsh-team-chip{box-sizing:border-box;display:inline-flex;align-items:center;gap:7px;height:32px;padding:0 12px;border-radius:10px;border:1px solid color-mix(in srgb, var(--dsw-alias-brand-primary) 40%, transparent);background:color-mix(in srgb, var(--dsw-alias-brand-primary) 12%, transparent);color:var(--dsw-alias-label-primary);font-size:12px;font-weight:600;line-height:1;white-space:nowrap;cursor:default}
.dsh-team-chip-dot{flex:0 0 auto;width:8px;height:8px;border-radius:50%;background:var(--dsw-alias-brand-primary)}
.dsh-team-grid{display:grid;grid-template-columns:repeat(auto-fit, minmax(min(100%, 280px), 1fr));gap:12px;align-items:stretch}
.dsh-team-card{background:var(--dsw-alias-bg-layer-1);border:1px solid var(--dsw-alias-border-l2);border-radius:14px;padding:16px;display:flex;flex-direction:column;gap:12px;box-sizing:border-box;min-width:0;min-height:0}
.dsh-team-card-title{display:flex;align-items:center;gap:8px;margin:0;font-size:14px;font-weight:600;line-height:20px}
.dsh-team-card-bar{flex:0 0 auto;width:3px;height:14px;border-radius:2px;background:var(--dsw-alias-brand-primary)}
.dsh-team-label{font-size:12px;font-weight:600;color:var(--dsw-alias-label-secondary)}
.dsh-team-hint{margin:0;font-size:12px;line-height:17px;color:var(--dsw-alias-label-secondary);overflow-wrap:anywhere;margin-top:auto;text-align:justify;hyphens:auto;text-justify:inter-word}
.dsh-team-select{box-sizing:border-box;width:100%;height:34px;padding:0 10px;border-radius:9px;border:1px solid var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary);font:inherit;font-size:12.5px;color-scheme:inherit;cursor:pointer}
.dsh-team-area{box-sizing:border-box;display:block;width:100%;min-height:80px;max-height:220px;padding:8px 10px;border-radius:9px;border:1px solid var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary);font:inherit;font-size:12.5px;line-height:18px;resize:vertical;overflow-y:auto}
.dsh-team-select:focus-visible,.dsh-team-area:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px}
.dsh-team-checks{display:flex;flex-direction:column;gap:8px}
.dsh-team-check{display:flex;align-items:center;gap:8px;font-size:12.5px;line-height:18px;cursor:pointer}
.dsh-team-row{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.dsh-team-card > .dsh-team-row:last-child{margin-top:auto}
.dsh-team-card > .dsh-team-pre{flex:1 1 auto}
.dsh-team-btn{box-sizing:border-box;display:inline-flex;align-items:center;justify-content:center;gap:6px;height:36px;padding:0 14px;border-radius:10px;border:1px solid var(--dsw-alias-border-l4);background:transparent;color:var(--dsw-alias-label-primary);font:inherit;font-size:12.5px;font-weight:600;line-height:1;white-space:nowrap;cursor:pointer;transition:background-color .12s ease,border-color .12s ease,color .12s ease}
.dsh-team-btn.is-primary{background:color-mix(in srgb, var(--dsw-alias-brand-primary) 18%, transparent);border-color:color-mix(in srgb, var(--dsw-alias-brand-primary) 55%, transparent);color:var(--dsw-alias-brand-primary)}
.dsh-team-btn.is-small{height:32px}
.dsh-team-btn:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover)}
.dsh-team-btn.is-primary:hover:not(:disabled){background:color-mix(in srgb, var(--dsw-alias-brand-primary) 28%, transparent)}
.dsh-team-btn:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:2px}
.dsh-team-btn:disabled{opacity:.55;cursor:default}
.dsh-team-pre{margin:0;padding:12px;border-radius:10px;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-2);font-family:inherit;font-size:12.5px;line-height:1.5;white-space:pre-wrap;overflow-wrap:anywhere;max-height:200px;overflow-y:auto;overscroll-behavior:contain;scrollbar-width:thin;scrollbar-color:var(--dsw-alias-border-l3) transparent;color:var(--dsw-alias-label-primary)}
.dsh-team-history{display:flex;flex-direction:column;gap:0;min-height:0;max-height:200px;overflow-y:auto;overscroll-behavior:contain;scrollbar-width:thin;scrollbar-color:var(--dsw-alias-border-l3) transparent}
.dsh-team-history::-webkit-scrollbar,.dsh-team-pre::-webkit-scrollbar,.dsh-team-page::-webkit-scrollbar{width:6px;height:6px}
.dsh-team-history::-webkit-scrollbar-thumb,.dsh-team-pre::-webkit-scrollbar-thumb,.dsh-team-page::-webkit-scrollbar-thumb{background:var(--dsw-alias-border-l3);border-radius:999px}
.dsh-team-history::-webkit-scrollbar-track,.dsh-team-pre::-webkit-scrollbar-track,.dsh-team-page::-webkit-scrollbar-track{background:transparent}
.dsh-team-history-row{box-sizing:border-box;display:flex;align-items:center;gap:10px;width:100%;padding:10px 12px;border:0;border-bottom:1px solid var(--dsw-alias-border-l1);border-radius:10px;background:transparent;color:var(--dsw-alias-label-primary);font:inherit;text-align:left;cursor:pointer;transition:background-color .12s ease}
.dsh-team-history-row:last-child{border-bottom-color:transparent}
.dsh-team-history-row:hover{background:color-mix(in srgb, var(--dsw-alias-label-primary) 5%, transparent)}
.dsh-team-history-row:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:-2px}
.dsh-team-history-time{flex:0 0 44px;width:44px;font-size:12px;font-weight:600;line-height:18px;color:var(--dsw-alias-label-secondary);font-variant-numeric:tabular-nums}
.dsh-team-history-text{flex:1 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:12.5px;line-height:18px;text-align:left}
.dsh-team-history-empty{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;padding:18px 12px;border:1px dashed var(--dsw-alias-border-l2);border-radius:10px;background:color-mix(in srgb, var(--dsw-alias-label-primary) 3%, transparent);text-align:center}
.dsh-team-history-empty-icon{display:flex;align-items:center;justify-content:center;width:32px;height:32px;border-radius:10px;font-size:16px;line-height:1;background:color-mix(in srgb, var(--dsw-alias-brand-primary) 12%, transparent)}
.dsh-team-history-empty-text{margin:0;max-width:100%;font-size:12.5px;line-height:18px;color:var(--dsw-alias-label-secondary);overflow-wrap:anywhere}
.dsh-team-values{display:flex;align-items:flex-end;gap:12px;flex-wrap:wrap;min-width:0}
.dsh-team-value{display:flex;flex-direction:column;gap:4px;flex:1 1 220px;min-width:0}
.dsh-team-value-label{font-size:12px;font-weight:600;line-height:16px;color:var(--dsw-alias-label-secondary);overflow-wrap:normal;word-break:normal}
.dsh-team-input{box-sizing:border-box;width:100%;min-width:0;height:34px;padding:0 10px;border-radius:9px;border:1px solid var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary);font:inherit;font-size:12.5px}
.dsh-team-input:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px}
.dsh-team-value-date{display:inline-flex;flex-direction:column;gap:4px;flex:0 0 auto;min-width:0}
.dsh-team-value-date-text{display:inline-flex;align-items:center;box-sizing:border-box;height:34px;padding:0 12px;border-radius:9px;border:1px solid var(--dsw-alias-border-l2);background:color-mix(in srgb, var(--dsw-alias-brand-primary) 8%, transparent);font-size:12.5px;font-weight:600;font-variant-numeric:tabular-nums;white-space:nowrap}
.dsh-team-template-grid{display:grid;grid-template-columns:repeat(auto-fit, minmax(min(100%, 320px), 1fr));gap:12px;align-items:stretch;min-width:0}
.dsh-team-template{display:flex;flex-direction:column;gap:10px;box-sizing:border-box;min-width:0;padding:14px;border-radius:14px;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-2);transition:border-color .12s ease,background-color .12s ease}
.dsh-team-template:hover{border-color:var(--dsw-alias-border-l3)}
.dsh-team-template-head{display:flex;align-items:center;gap:8px;min-width:0}
.dsh-team-template-icon{flex:0 0 auto;display:inline-flex;align-items:center;justify-content:center;width:30px;height:30px;border-radius:10px;font-size:15px;line-height:1;background:color-mix(in srgb, var(--dsw-alias-brand-primary) 14%, transparent);border:1px solid color-mix(in srgb, var(--dsw-alias-brand-primary) 30%, transparent)}
.dsh-team-template-title{margin:0;min-width:0;font-size:13.5px;font-weight:600;line-height:18px;overflow-wrap:normal;word-break:normal;hyphens:auto}
.dsh-team-template-desc{margin:0;font-size:12px;line-height:17px;color:var(--dsw-alias-label-secondary);text-align:justify;hyphens:auto;text-justify:inter-word}
.dsh-team-template-steps{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:4px;min-width:0}
.dsh-team-template-step{position:relative;margin:0;padding-left:18px;min-width:0;font-size:12px;line-height:17px;color:var(--dsw-alias-label-primary)}
.dsh-team-template-step::before{content:'✓';position:absolute;left:0;top:0;font-size:11px;font-weight:700;line-height:17px;color:var(--dsw-alias-brand-primary)}
.dsh-team-template-fields{display:flex;flex-wrap:wrap;gap:6px;min-width:0}
.dsh-team-template-field{box-sizing:border-box;display:inline-flex;align-items:center;height:32px;padding:0 12px;border-radius:10px;border:1px solid var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-secondary);font-family:inherit;font-size:12px;font-weight:600;line-height:1;white-space:nowrap}
.dsh-team-template-actions{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-top:auto;padding-top:2px}
.dsh-team-notice{font-size:12.5px;line-height:18px;color:var(--dsw-alias-label-secondary);text-align:justify;hyphens:auto;text-justify:inter-word}
@media (max-width:900px){.dsh-team-grid{grid-template-columns:1fr}}
@media (max-width:640px){.dsh-team-page{padding:18px 16px !important;padding-bottom:24px !important}.dsh-team-head-actions{margin-left:0;width:100%;justify-content:flex-start}.dsh-team-btn{max-width:100%}.dsh-team-value{flex-basis:100%}.dsh-team-template-actions .dsh-team-btn{flex:1 1 auto}}
@media (max-width:480px){.dsh-team-page{padding:14px 12px !important;padding-bottom:20px !important}.dsh-team-head{gap:10px}.dsh-team-head-icon{width:44px;height:44px;border-radius:12px;font-size:20px}.dsh-team-head-title{font-size:18px;line-height:24px}.dsh-team-head-actions{gap:8px}.dsh-team-btn{width:100%;max-width:100%}.dsh-team-history-row{padding:9px 10px;gap:8px}.dsh-team-history-time{flex-basis:40px;width:40px}.dsh-team-value-date{width:100%}.dsh-team-value-date-text{width:100%;justify-content:center}.dsh-team-template-grid{grid-template-columns:1fr}}
`

    let translate = (key) => key

    /* --- Видимость панели в левой панели (общий ключ dsh-polish) ---------- */

    /** localStorage панелей; null, если хранилище недоступно (тесты, приватный режим). */
    function panelStorage() {
      try {
        if (typeof window !== 'undefined' && window.localStorage) return window.localStorage
        if (typeof localStorage !== 'undefined' && localStorage) return localStorage
      } catch {
        // доступ к хранилищу запрещён — работаем на состоянии по умолчанию
      }
      return null
    }

    /**
     * Состояние панелей из общего ключа dsh-polish:
     * `{ visible: string[], pinned: string[] }`, id — короткие ('team').
     * Пока пользователь ничего не менял, ключа нет: состояние по умолчанию —
     * как у dsh-polish, панель видна и закреплена. Битое значение — то же самое.
     */
    function readPanelState() {
      const fallback = { visible: [PANEL_SHORT_ID], pinned: [PANEL_SHORT_ID] }
      const storage = panelStorage()
      if (storage === null) return fallback
      try {
        const raw = storage.getItem(PANEL_VISIBILITY_KEY)
        if (raw === null || raw === '') return fallback
        const parsed = JSON.parse(raw)
        if (parsed === null || typeof parsed !== 'object') return fallback
        const ids = (value) => (Array.isArray(value) ? value.filter((id) => typeof id === 'string') : [])
        return { visible: ids(parsed.visible), pinned: ids(parsed.pinned) }
      } catch {
        return fallback
      }
    }

    /** Закреплена ли панель «Команда»: только закреплённые строки видны в левой панели. */
    function isPanelPinned() {
      return readPanelState().pinned.includes(PANEL_SHORT_ID)
    }

    /** Собрать текст задания для команды. */
    function buildRequest({ task, roles, parallel }) {
      const t = translate
      const lines = []
      lines.push(t('heading'))
      lines.push('')
      lines.push(`${t('taskLabel')}: ${task.trim()}`)
      lines.push('')
      lines.push(`${t('rolesLabel')}:`)
      if (roles.researcher) lines.push(`- ${t('roleResearcher')}`)
      if (roles.doer) lines.push(`- ${t('roleDoer')}`)
      if (roles.checker) lines.push(`- ${t('roleChecker')}`)
      lines.push('')
      lines.push(
        parallel
          ? 'Запусти помощников параллельно (subagent), затем сведи результаты в один ответ.'
          : 'Запускай помощников по очереди, передавая результат следующему.',
      )
      lines.push('В конце укажи, что сделал каждый помощник и что удалось проверить.')
      return lines.join('\n')
    }

    /** Время записи в локальной зоне: «ЧЧ:ММ»; битая дата — как есть. */
    function formatClock(value) {
      const date = new Date(value)
      if (Number.isNaN(date.getTime())) return String(value).slice(11, 16)
      const hours = String(date.getHours()).padStart(2, '0')
      const minutes = String(date.getMinutes()).padStart(2, '0')
      return `${hours}:${minutes}`
    }

    function readHistory() {
      try {
        const parsed = JSON.parse(localStorage.getItem(HISTORY_KEY) ?? '[]')
        return Array.isArray(parsed) ? parsed.slice(0, HISTORY_LIMIT) : []
      } catch {
        return []
      }
    }

    function writeHistory(entries) {
      try {
        localStorage.setItem(HISTORY_KEY, JSON.stringify(entries.slice(0, HISTORY_LIMIT)))
      } catch {
        // без хранилища история живёт до перезагрузки
      }
    }

    /** Карточка-секция с акцентной полоской у заголовка. */
    function Card({ title, className, children }) {
      return h(
        'section',
        { className: className === undefined ? 'dsh-team-card' : `dsh-team-card ${className}` },
        h('h2', { className: 'dsh-team-card-title' }, h('span', { className: 'dsh-team-card-bar' }), title),
        children,
      )
    }

    /**
     * Карточка одного шаблона: название, описание, чек-лист шагов, поля
     * подстановки и две кнопки — создать задачу или скопировать текст.
     */
    function TemplateTile({ item, t, onCreate, onCopy }) {
      const title = t(item.titleKey)
      const fieldTitle = (field) => {
        if (field === 'workspace') return t('titleWorkspace')
        if (field === 'plugin') return t('titlePlugin')
        return t('dateAutoLabel')
      }
      return h(
        'article',
        { className: 'dsh-team-template', 'data-template': item.id },
        h(
          'div',
          { className: 'dsh-team-template-head' },
          h('span', { className: 'dsh-team-template-icon', 'aria-hidden': 'true' }, item.icon),
          h('h3', { className: 'dsh-team-template-title' }, title),
        ),
        h('p', { className: 'dsh-team-template-desc' }, t(item.descKey)),
        h(
          'ul',
          { className: 'dsh-team-template-steps' },
          ...item.stepKeys.map((key) => h('li', { key, className: 'dsh-team-template-step' }, t(key))),
        ),
        h(
          'div',
          { className: 'dsh-team-template-fields' },
          ...item.fields.map((field) =>
            h(
              'code',
              { key: field, className: 'dsh-team-template-field', title: fieldTitle(field) },
              `{${field}}`,
            ),
          ),
        ),
        h(
          'div',
          { className: 'dsh-team-template-actions' },
          h(
            'button',
            {
              type: 'button',
              className: 'dsh-team-btn is-primary',
              title: t('titleCreateFromTemplate'),
              'aria-label': `${t('createFromTemplate')}: ${title}`,
              onClick: () => onCreate(item),
            },
            t('createFromTemplate'),
          ),
          h(
            'button',
            {
              type: 'button',
              className: 'dsh-team-btn',
              title: t('titleCopyTemplate'),
              'aria-label': `${t('copyTemplate')}: ${title}`,
              onClick: () => void onCopy(item),
            },
            t('copyTemplate'),
          ),
        ),
      )
    }

    function TeamPage() {
      const t = (key) => translate(key)
      const [template, setTemplate] = React.useState('custom')
      const [task, setTask] = React.useState('')
      const [roles, setRoles] = React.useState(TEMPLATES[0].roles)
      const [parallel, setParallel] = React.useState(false)
      const [notice, setNotice] = React.useState('')
      const [history, setHistory] = React.useState(() => readHistory())
      const [templateValues, setTemplateValues] = React.useState({ workspace: '', plugin: '' })

      const prepared = task.trim() === '' ? '' : buildRequest({ task, roles, parallel })

      const chooseTemplate = (id) => {
        setTemplate(id)
        const found = TEMPLATES.find((item) => item.id === id) ?? TEMPLATES[0]
        setRoles(found.roles)
        setParallel(found.parallel)
        if (found.seedKey !== undefined) setTask(t(found.seedKey))
        else if (id === 'custom') setTask('')
        setNotice('')
      }

      const toggleRole = (name) => setRoles((current) => ({ ...current, [name]: !current[name] }))

      const copy = async () => {
        if (prepared === '') {
          setNotice(t('needTask'))
          return
        }
        try {
          await navigator.clipboard.writeText(prepared)
        } catch {
          // буфер может быть недоступен — текст всё равно виден в предпросмотре
        }
        const entry = { task, roles, parallel, at: new Date().toISOString() }
        const next = [entry, ...history.filter((item) => item.task !== task)].slice(0, HISTORY_LIMIT)
        setHistory(next)
        writeHistory(next)
        setNotice(t('copied'))
      }

      const restore = (entry) => {
        setTask(entry.task)
        setRoles(entry.roles)
        setParallel(entry.parallel)
        setTemplate('custom')
        setNotice('')
      }

      /** «Обновить»: перечитать историю из localStorage и сбросить сообщение. */
      const refresh = () => {
        setHistory(readHistory())
        setNotice('')
      }

      const setTemplateValue = (name, value) =>
        setTemplateValues((current) => ({ ...current, [name]: value }))

      /** «Создать задачу из шаблона»: текст, роли и порядок запуска из шаблона. */
      const createFromTemplate = (item) => {
        const patch = buildTemplateTask(item, templateValues)
        setTask(patch.task)
        setRoles(patch.roles)
        setParallel(patch.parallel)
        setTemplate('custom')
        setNotice(t('templateCreated'))
      }

      /** «Скопировать» у шаблона: готовый текст в буфер и в историю. */
      const copyTemplate = async (item) => {
        const text = renderTemplate(item, templateValues)
        try {
          await navigator.clipboard.writeText(text)
        } catch {
          // буфер может быть недоступен — текст остаётся в карточке шаблона
        }
        const entry = { task: text, roles: { ...item.roles }, parallel: item.parallel, at: new Date().toISOString() }
        const next = [entry, ...history.filter((row) => row.task !== text)].slice(0, HISTORY_LIMIT)
        setHistory(next)
        writeHistory(next)
        setNotice(t('templateCopied'))
      }

      const checkbox = (checked, onChange, label, title) =>
        h(
          'label',
          { className: 'dsh-team-check', title: title },
          h('input', { type: 'checkbox', checked, onChange: (event) => onChange(event.target.checked) }),
          h('span', null, label),
        )

      return h(
        'div',
        {
          className: 'dsh-team-page',
          style: {
            width: '100%',
            maxWidth: 960,
            margin: '0 auto',
            padding: '24px 28px',
            paddingBottom: 40,
            boxSizing: 'border-box',
            display: 'flex',
            flexDirection: 'column',
            gap: 16,
            flex: '1 1 auto',
            minWidth: 0,
            minHeight: 0,
            maxHeight: '100%',
            overflowY: 'auto',
            overscrollBehavior: 'contain',
          },
        },
        h('style', null, CSS),
        h(
          'header',
          { className: 'dsh-team-head' },
          h('span', { className: 'dsh-team-head-icon', 'aria-hidden': 'true' }, '👥'),
          h(
            'div',
            { className: 'dsh-team-head-text' },
            h('h1', { className: 'dsh-team-head-title' }, t('heading')),
            h('p', { className: 'dsh-team-head-sub' }, t('hint')),
          ),
          h(
            'div',
            { className: 'dsh-team-head-actions' },
            h(
              'span',
              {
                className: 'dsh-team-chip',
                role: 'status',
                title: parallel ? t('titleChipParallel') : t('titleChipSequential'),
              },
              h('span', { className: 'dsh-team-chip-dot' }),
              parallel ? t('chipParallel') : t('chipSequential'),
            ),
            h(
              'button',
              { type: 'button', className: 'dsh-team-btn is-small', title: t('titleRefresh'), onClick: refresh },
              t('refresh'),
            ),
          ),
        ),
        h(
          'div',
          { className: 'dsh-team-grid' },
          h(
            Card,
            { title: t('templateLabel') },
            h(
              'select',
              {
                className: 'dsh-team-select',
                value: template,
                title: t('titleTemplate'),
                'aria-label': t('templateLabel'),
                onChange: (event) => chooseTemplate(event.target.value),
              },
              ...TEMPLATES.map((item) => h('option', { key: item.id, value: item.id }, t(item.labelKey))),
            ),
            h('p', { className: 'dsh-team-hint' }, t('templateHint')),
          ),
          h(
            Card,
            { title: t('rolesLabel') },
            h(
              'div',
              { className: 'dsh-team-checks' },
              checkbox(roles.researcher, () => toggleRole('researcher'), t('roleResearcher')),
              checkbox(roles.doer, () => toggleRole('doer'), t('roleDoer')),
              checkbox(roles.checker, () => toggleRole('checker'), t('roleChecker')),
            ),
          ),
        ),
        h(
          Card,
          { title: t('templatesLabel') },
          h('p', { className: 'dsh-team-hint', title: t('titleTemplates') }, t('templatesHint')),
          h(
            'div',
            { className: 'dsh-team-values', role: 'group', 'aria-label': t('templateValuesLabel') },
            h(
              'label',
              { className: 'dsh-team-value' },
              h('span', { className: 'dsh-team-value-label', title: t('titleWorkspace') }, t('workspaceLabel')),
              h('input', {
                className: 'dsh-team-input',
                type: 'text',
                value: templateValues.workspace,
                placeholder: t('workspacePlaceholder'),
                title: t('titleWorkspace'),
                'aria-label': t('workspaceLabel'),
                onChange: (event) => setTemplateValue('workspace', event.target.value),
              }),
            ),
            h(
              'label',
              { className: 'dsh-team-value' },
              h('span', { className: 'dsh-team-value-label', title: t('titlePlugin') }, t('pluginLabel')),
              h('input', {
                className: 'dsh-team-input',
                type: 'text',
                value: templateValues.plugin,
                placeholder: t('pluginPlaceholder'),
                title: t('titlePlugin'),
                'aria-label': t('pluginLabel'),
                onChange: (event) => setTemplateValue('plugin', event.target.value),
              }),
            ),
            h(
              'span',
              { className: 'dsh-team-value-date', title: t('dateAutoLabel') },
              h('span', { className: 'dsh-team-value-label' }, t('dateAutoLabel')),
              h('span', { className: 'dsh-team-value-date-text' }, todayIso()),
            ),
          ),
          h('p', { className: 'dsh-team-hint' }, t('templateValuesHint')),
          h(
            'div',
            { className: 'dsh-team-template-grid' },
            ...TASK_TEMPLATES.map((item) =>
              h(TemplateTile, {
                key: item.id,
                item,
                t,
                onCreate: createFromTemplate,
                onCopy: copyTemplate,
              }),
            ),
          ),
        ),
        h(
          Card,
          { title: t('taskLabel') },
          h('textarea', {
            className: 'dsh-team-area',
            placeholder: t('taskPlaceholder'),
            title: t('titleTask'),
            'aria-label': t('taskLabel'),
            value: task,
            onChange: (event) => setTask(event.target.value),
          }),
          h(
            'div',
            { className: 'dsh-team-checks' },
            checkbox(parallel, setParallel, t('parallelLabel'), t('titleParallel')),
          ),
        ),
        h(
          Card,
          { title: t('previewLabel') },
          h('pre', { className: 'dsh-team-pre' }, prepared === '' ? t('previewEmpty') : prepared),
          h(
            'div',
            { className: 'dsh-team-row' },
            h('button', { type: 'button', className: 'dsh-team-btn is-primary', title: t('titleCopy'), onClick: () => void copy() }, t('copy')),
            h(
              'button',
              {
                type: 'button',
                className: 'dsh-team-btn',
                title: t('titleClear'),
                onClick: () => {
                  setTask('')
                  setNotice('')
                },
              },
              t('clear'),
            ),
            notice !== '' ? h('span', { className: 'dsh-team-notice' }, notice) : null,
          ),
        ),
        h(
          Card,
          { title: t('historyLabel') },
          history.length === 0
            ? h(
                'div',
                { className: 'dsh-team-history-empty' },
                h('span', { className: 'dsh-team-history-empty-icon', 'aria-hidden': 'true' }, '🕘'),
                h('p', { className: 'dsh-team-history-empty-text' }, t('historyEmpty')),
              )
            : h(
                'div',
                { className: 'dsh-team-history' },
                ...history.map((entry, index) =>
                  h(
                    'button',
                    {
                      key: `${entry.at}-${index}`,
                      type: 'button',
                      className: 'dsh-team-history-row',
                      onClick: () => restore(entry),
                      title: entry.task,
                      'aria-label': `${t('titleHistory')}: ${entry.task}`,
                    },
                    h('span', { className: 'dsh-team-history-time' }, formatClock(entry.at)),
                    h('span', { className: 'dsh-team-history-text' }, entry.task),
                  ),
                ),
              ),
        ),
      )
    }

    /** Содержимое страницы своего плагина. */
    function DetailCard_dshteam(props) {
      const subject = props?.subject
      const packageName =
        subject?.kind === 'bundle' && typeof subject?.pkg?.name === 'string'
          ? subject.pkg.name
          : typeof subject?.id === 'string'
            ? subject.id
            : ''
      if (packageName !== 'dsh-team') return null
      return h(TeamPage)
    }

    /**
     * Собственная main-панель: клик в левой панели показывает только сборку
     * задания командой — тот же компонент, что и в карточке плагина. Никаких
     * блоков плагин-менеджера («Описание», «Источник», «Версия») здесь нет.
     */
    function TeamPanelPage() {
      return h(TeamPage)
    }

    /** Эмодзи-иконка строки в левой панели (size задаёт хост: 16 или 18). */
    function TeamPanelIcon(props) {
      const requested = Number(props?.size)
      const size = Number.isFinite(requested) && requested > 0 ? requested : 16
      return h('span', {
        'aria-hidden': true,
        style: {
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          width: size,
          height: size,
          fontSize: Math.round(size * 0.95),
          lineHeight: 1,
        },
      }, '👥')
    }

    function apply(ctx) {
      ctx.locale.register(NS, { en, ru })
      translate = ctx.locale.bind(NS)

      try {
        ctx.slots.inject('plugins.detail.section', () =>
          ctx.slots.register(
            {
              name: 'plugins.detail.section',
              id: 'dsh-team-detail',
              order: 45,
              locale: NS,
            },
            DetailCard_dshteam,
          ),
        )
      } catch (error) {
        console.error('[dsh-team] секция страницы недоступна:', error)
      }

      // main-панель регистрируется всегда: выбор панели не должен упираться
      // в отсутствующий ключ. Строка в левой панели — только пока закреплена.
      try {
        ctx.slots.inject('main', () =>
          ctx.slots.register({ name: 'main', key: PANEL_ID, locale: NS }, TeamPanelPage),
        )
      } catch (error) {
        console.error('[dsh-team] панель недоступна:', error)
      }

      // Строка левой панели: появляется/исчезает по общему состоянию dsh-polish,
      // поэтому регистрация динамическая и снимается через disposer.
      let disposePanelRow = null
      const unregisterPanelRow = () => {
        const dispose = disposePanelRow
        disposePanelRow = null
        if (typeof dispose !== 'function') return
        try {
          dispose()
        } catch (error) {
          console.error('[dsh-team] не удалось снять строку левой панели:', error)
        }
      }
      const registerPanelRow = () => {
        if (disposePanelRow !== null) return
        try {
          const dispose = ctx.slots.inject('sidebar.panellist', () =>
            ctx.slots.register(
              { name: 'sidebar.panellist', id: PANEL_ID, order: PANEL_ORDER, label: () => translate('title'), locale: NS },
              TeamPanelIcon,
            ),
          )
          disposePanelRow = typeof dispose === 'function' ? dispose : () => {}
        } catch (error) {
          // Хост без слота строк оставляет панель доступной через «Плагины».
          console.error('[dsh-team] строка левой панели недоступна:', error)
        }
      }
      const syncPanelRow = () => {
        if (isPanelPinned()) registerPanelRow()
        else unregisterPanelRow()
      }
      syncPanelRow()

      // dsh-polish шлёт событие после каждого изменения видимости/закрепления.
      const onPanelsChanged = () => syncPanelRow()
      if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
        window.addEventListener(PANELS_CHANGED_EVENT, onPanelsChanged)
      }
      if (typeof ctx.effect === 'function') {
        ctx.effect(() => () => {
          if (typeof window !== 'undefined' && typeof window.removeEventListener === 'function') {
            window.removeEventListener(PANELS_CHANGED_EVENT, onPanelsChanged)
          }
          unregisterPanelRow()
        }, 'team: panel row')
      }
    }

    exports.apply = apply
    exports.inject = ['slots', 'locale']
    exports.NS = NS
    exports.buildRequest = buildRequest
    exports.TEMPLATES = TEMPLATES
    exports.TASK_TEMPLATES = TASK_TEMPLATES
    exports.TASK_PROMPTS = TASK_PROMPTS
    exports.renderTemplate = renderTemplate
    exports.buildTemplateTask = buildTemplateTask
    exports.todayIso = todayIso
    return module.exports
  },
})
