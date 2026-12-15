/**
 * Browser half of `dsh-team`.
 *
 * Панель «Команда» собирает задание для команды помощников: каталог шаблонов
 * с категориями и поиском, роли с описанием результата, зависимости этапов
 * (анализ → проектирование → реализация → проверка → выпуск → сводка),
 * подстановка переменных, свои шаблоны с экспортом/импортом JSON, доска
 * истории «отправлено → в работе → готово», экспорт Markdown и чек-лист
 * результата. Всё состояние — в localStorage браузера, host-часть пустая.
 *
 * Запуск субагентов (F6) сюда не входит: клиент не может вызывать инструменты
 * хоста. Задание по-прежнему собирается текстом и вставляется в чат.
 */
window.__ModuleLoader__.load({
  id: 'dsh-team',
  factory: (require) => {
    const module = { exports: {} }
    const exports = module.exports
    const React = require('react')
    const h = React.createElement

    const NS = 'dshTeam'

    /* --- Ключи браузерного хранилища ------------------------------------- */

    const HISTORY_KEY = 'dsh-team:history'
    const TEMPLATES_KEY = 'dsh-team:templates'
    const CHECKLIST_KEY = 'dsh-team:checklist'
    const HISTORY_LIMIT = 20

    // Собственная панель плагина в левой панели: ключ main-панели и id строки
    // обязаны совпадать, иначе клик не найдёт страницу. id в состоянии
    // видимости dsh-polish — короткий ('team'), без префикса 'plugin-'.
    const PANEL_ID = 'plugin-team'
    const PANEL_SHORT_ID = 'team'
    const PANEL_ORDER = 24
    const PANEL_VISIBILITY_KEY = 'dsh-polish:panel-visibility'
    const PANELS_CHANGED_EVENT = 'dsh-polish:panels-changed'

    /* --- Тексты: [английский, русский] в одном месте ---------------------- */
    /* Пара на каждый ключ гарантирует, что словари en и ru не разойдутся. */

    const TEXTS = {
      title: ['Team', 'Команда'],
      heading: ['Team of assistants', 'Команда помощников'],
      hint: [
        'Pick a template on the left, choose roles and values — the panel assembles a ready request. Paste it into the message field and send.',
        'Выберите шаблон слева, отметьте роли и значения — панель соберёт готовое задание. Останется вставить его в поле ввода и отправить.',
      ],
      refresh: ['Refresh', 'Обновить'],
      chipParallel: ['In parallel', 'Параллельно'],
      chipSequential: ['One by one', 'По очереди'],
      catalogLabel: ['Templates', 'Шаблоны'],
      catalogHint: [
        'A template fills the task, roles and order — the text stays editable.',
        'Шаблон заполняет задачу, роли и порядок — текст остаётся правимым.',
      ],
      searchLabel: ['Search', 'Поиск'],
      searchPlaceholder: ['Search templates', 'Найти шаблон'],
      searchEmpty: [
        'Nothing found — change the query or the category.',
        'Ничего не найдено — измените запрос или категорию.',
      ],
      categoryAll: ['All', 'Все'],
      catRelease: ['Release', 'Релиз'],
      catAudit: ['Audit', 'Аудит'],
      catIncident: ['Incident', 'Инцидент'],
      catMigration: ['Migration', 'Миграция'],
      catResearch: ['Research', 'Исследование'],
      catDocs: ['Documentation', 'Документация'],
      catReview: ['Review', 'Ревью'],
      catRestore: ['Data recovery', 'Восстановление данных'],
      rolesShort: ['roles', 'ролей'],
      takeTemplate: ['Take', 'Взять'],
      copyTemplate: ['Copy', 'Копировать'],
      templateApplied: [
        'Template applied — check the text and add details.',
        'Шаблон выбран — проверьте текст и дополните.',
      ],
      templateCopied: [
        'Template copied — paste it into the message field.',
        'Шаблон скопирован — вставьте в поле ввода.',
      ],
      myTemplatesLabel: ['My templates', 'Мои шаблоны'],
      myTemplatesEmpty: [
        'Saved templates appear here. Save the current task to reuse it.',
        'Сохранённые шаблоны появятся здесь. Сохраните текущее задание, чтобы повторить его.',
      ],
      exportTemplates: ['Export JSON', 'Экспорт JSON'],
      importTemplates: ['Import JSON', 'Импорт JSON'],
      templatesExported: ['Templates exported.', 'Шаблоны экспортированы.'],
      templatesCopiedClipboard: [
        'The file was not saved — templates are copied to the clipboard.',
        'Файл не сохранён — шаблоны скопированы в буфер обмена.',
      ],
      templatesImported: ['Templates imported:', 'Импортировано шаблонов:'],
      importFailed: ['Could not import JSON — the file is invalid.', 'Не удалось импортировать JSON — файл некорректный.'],
      importNothing: ['No templates in the file.', 'В файле нет шаблонов.'],
      deleteTemplate: ['Delete', 'Удалить'],
      deleteConfirm: ['Delete?', 'Удалить?'],
      templateDeleted: ['Template deleted.', 'Шаблон удалён.'],
      cancel: ['Cancel', 'Отмена'],
      applyTemplate: ['Apply', 'Применить'],
      rolesLabel: ['Roles', 'Роли'],
      rolesHint: [
        'Each role does its stage and returns a result to the next one. Stages run in order, roles inside a stage run in parallel.',
        'Каждая роль делает свой этап и передаёт результат следующей. Этапы идут по порядку, роли внутри этапа работают параллельно.',
      ],
      roleDoes: ['Does', 'Делает'],
      roleReturns: ['Returns', 'Вернёт'],
      selectedRoles: ['Selected', 'Выбрано'],
      rolesEmpty: ['No roles selected — the request will be task-only.', 'Роли не выбраны — задание будет без помощников.'],
      planLabel: ['Work order', 'Порядок работы'],
      planHint: [
        'Dependencies: a stage starts after the previous one is done. Roles in the same stage are parallel branches.',
        'Зависимости: этап начинается после предыдущего. Роли одного этапа — параллельные ветви.',
      ],
      planEmpty: ['Select roles — the panel will build the order.', 'Выберите роли — панель соберёт порядок.'],
      planParallel: ['in parallel', 'параллельно'],
      planSequential: ['one by one', 'по очереди'],
      stageAnalyze: ['Analysis', 'Анализ'],
      stageDesign: ['Design', 'Проектирование'],
      stageImplement: ['Implementation', 'Реализация'],
      stageVerify: ['Verification', 'Проверка'],
      stageDeliver: ['Delivery', 'Выпуск'],
      stageSummary: ['Summary', 'Сводка'],
      taskLabel: ['Task for the team', 'Задача для команды'],
      taskPlaceholder: [
        'For example: review the sync plugin and suggest three fixes',
        'Например: проверь плагин синхронизации и предложи три исправления',
      ],
      taskHint: [
        'The text can be edited — the request is assembled from it.',
        'Текст можно править — задание собирается из него.',
      ],
      nameLabel: ['Template name', 'Название шаблона'],
      namePlaceholder: ['For example: Sync review', 'Например: Ревью синхронизации'],
      saveTemplate: ['Save template', 'Сохранить шаблон'],
      templateSaved: ['Template saved to My templates.', 'Шаблон сохранён в «Мои шаблоны».'],
      needTask: ['Add a task description first.', 'Сначала опишите задачу.'],
      variablesLabel: ['Values to substitute', 'Значения для подстановки'],
      variablesHint: [
        'Empty fields stay as {workspace} — fill them in by hand later.',
        'Пустые поля останутся как {workspace} — их можно дописать вручную.',
      ],
      workspaceLabel: ['Workspace', 'Рабочая папка'],
      workspacePlaceholder: ['for example: E:\\Projects\\app', 'например: E:\\Projects\\app'],
      pluginLabel: ['Plugin', 'Плагин'],
      pluginPlaceholder: ['for example: dsh-team', 'например: dsh-team'],
      fileLabel: ['File', 'Файл'],
      filePlaceholder: ['for example: src/client.js', 'например: src/client.js'],
      sessionLabel: ['Session', 'Сессия'],
      sessionPlaceholder: ['session id or link', 'id сессии или ссылка'],
      branchLabel: ['Branch', 'Ветка'],
      branchPlaceholder: ['for example: main', 'например: main'],
      dateLabel: ['Date', 'Дата'],
      previewLabel: ['Ready request', 'Готовое задание'],
      previewEmpty: ['Describe the task above to see the request.', 'Опишите задачу выше, чтобы увидеть задание.'],
      build: ['Build', 'Собрать'],
      built: ['Request assembled — check the preview.', 'Задание собрано — проверьте предпросмотр.'],
      copy: ['Copy', 'Скопировать'],
      copied: ['Copied — paste it into the message field.', 'Скопировано — вставьте в поле ввода.'],
      copyFailed: [
        'Could not copy to the clipboard — select the request text in the preview and copy it manually.',
        'Не удалось скопировать в буфер обмена — выделите текст задания в предпросмотре и скопируйте вручную.',
      ],
      clear: ['Clear', 'Очистить'],
      clearConfirm: [
        'Press Clear again to erase the task.',
        'Нажмите «Очистить» ещё раз, чтобы стереть задачу.',
      ],
      confirmClear: ['Clear for sure', 'Точно очистить'],
      export: ['Export .md', 'Экспорт .md'],
      exported: ['Exported — the Markdown file is ready.', 'Экспорт готов — файл Markdown сохранён.'],
      exportFailed: [
        'Export failed — the text is copied to the clipboard instead.',
        'Экспорт не удался — текст скопирован в буфер обмена.',
      ],
      exportFailedNotCopied: [
        'Export failed — could not save the file or copy the text.',
        'Экспорт не удался — не удалось ни сохранить файл, ни скопировать текст.',
      ],
      checklistLabel: ['Result checklist', 'Чек-лист результата'],
      checklistHint: [
        'Mark what the team must return. The marks go into the request and the export.',
        'Отметьте, что команда должна вернуть. Отметки попадут в задание и экспорт.',
      ],
      checklistProgress: ['Done', 'Готово'],
      checklistReset: ['Reset marks', 'Сбросить отметки'],
      historyLabel: ['History board', 'История'],
      historyEmpty: ['Copied requests appear here.', 'Скопированные задания появятся здесь.'],
      statusSent: ['Sent', 'Отправлено'],
      statusWork: ['In progress', 'В работе'],
      statusDone: ['Done', 'Готово'],
      advanceWork: ['Start', 'В работу'],
      advanceDone: ['Finish', 'Готово'],
      repeat: ['Repeat', 'Повторить'],
      historyRepeatTitle: ['Restore the task from history into the fields', 'Вернуть задание из истории в поля'],
      historyAdvanced: ['Stage updated.', 'Статус обновлён.'],
      titleRefresh: [
        'Re-read history, templates and marks from browser storage',
        'Перечитать историю, шаблоны и отметки из хранилища браузера',
      ],
      titleSearch: [
        'Filter templates by title, description or category',
        'Фильтр шаблонов по названию, описанию и категории',
      ],
      titleCategory: ['Show only this category', 'Показать только эту категорию'],
      titleTemplate: [
        'A template fills the task, roles and order — the text can be edited',
        'Шаблон заполняет задачу, роли и порядок — текст можно править',
      ],
      titleCopyTemplate: [
        'Copy the template text with the current values',
        'Скопировать текст шаблона с текущими значениями',
      ],
      titleApplyUserTemplate: ['Fill the fields from this saved template', 'Заполнить поля из сохранённого шаблона'],
      titleDeleteUserTemplate: ['Delete this template from browser storage', 'Удалить шаблон из хранилища браузера'],
      titleConfirmDeleteUserTemplate: ['Confirm deletion of this template', 'Подтвердите удаление шаблона'],
      titleExportTemplates: ['Download My templates as a JSON file', 'Скачать «Мои шаблоны» файлом JSON'],
      titleImportTemplates: ['Load templates from a JSON file', 'Загрузить шаблоны из файла JSON'],
      titleRole: ['Include this role in the request', 'Включить роль в задание'],
      titleBuild: ['Assemble the request from the task, roles and values', 'Собрать задание из задачи, ролей и значений'],
      titleCopy: ['Copy the ready request to the clipboard', 'Скопировать готовое задание в буфер обмена'],
      titleClear: ['Clear the task and the request', 'Очистить поле задачи и задание'],
      titleConfirmClear: ['Press again to erase the task text', 'Нажмите ещё раз, чтобы стереть текст задачи'],
      titleSaveTemplate: [
        'Save the current task and roles to My templates',
        'Сохранить текущее задание и роли в «Мои шаблоны»',
      ],
      titleExport: ['Export the request as a Markdown file', 'Экспорт готового задания файлом Markdown'],
      titleChecklist: [
        'Marks are stored in browser storage and go into the request',
        'Отметки хранятся в браузере и попадают в задание',
      ],
      titleHistory: ['Click Repeat to restore a task into the fields', 'Нажмите «Повторить», чтобы вернуть задание в поля'],
      titleName: ['The name of your template in My templates', 'Название своего шаблона в «Мои шаблоны»'],
      titleChipParallel: [
        'Helpers run in parallel — this goes into the request',
        'Помощники запускаются параллельно — это попадёт в задание',
      ],
      titleChipSequential: [
        'Helpers run one by one — this goes into the request',
        'Помощники запускаются по очереди — это попадёт в задание',
      ],
      titleParallel: [
        'Within a stage roles run in parallel; unchecked — one by one. This goes into the request.',
        'Внутри этапа роли идут параллельно; снято — по очереди. Это попадёт в задание.',
      ],
      titleDependencies: [
        'The order is fixed: analysis → design → implementation → verification → delivery → summary',
        'Порядок фиксирован: анализ → проектирование → реализация → проверка → выпуск → сводка',
      ],
      titleMark: ['Substituted value', 'Подставленное значение'],
      titlePending: ['Empty value — the placeholder stays', 'Пустое значение — плейсхолдер остался'],
      parallelLabel: ['Run roles in parallel', 'Запустить роли параллельно'],
      orderRule: [
        'Rule: a role does only its stage and passes the result to the next one; roles in the same stage run in parallel. The integrator merges the results into one answer.',
        'Правило: роль делает только свой этап и передаёт результат следующей; роли одного этапа работают параллельно. Интегратор сводит результаты в один ответ.',
      ],
      finalLine: [
        'At the end, state what each helper did and what was actually verified.',
        'В конце укажи, что сделал каждый помощник и что удалось проверить.',
      ],
      roleResearcher: ['Explorer', 'Исследователь'],
      roleResearcherDoes: [
        'Reads the code and documentation, finds the files, versions and facts that matter.',
        'Читает код и документацию, находит нужные файлы, версии и факты.',
      ],
      roleResearcherReturns: [
        'A list of facts with file:line and open questions.',
        'Список фактов с файлом:строкой и открытыми вопросами.',
      ],
      roleAnalyst: ['Analyst', 'Аналитик'],
      roleAnalystDoes: [
        'Separates symptoms from causes and checks hypotheses against facts.',
        'Отделяет симптомы от причин и проверяет гипотезы фактами.',
      ],
      roleAnalystReturns: [
        'The cause or a requirements list, one main hypothesis, what is missing.',
        'Причину или список требований, одну главную гипотезу и чего не хватает.',
      ],
      roleData: ['Data keeper', 'Хранитель данных'],
      roleDataDoes: [
        'Checks storages, backups, migrations and the recovery plan.',
        'Проверяет хранилища, бэкапы, миграции и план восстановления.',
      ],
      roleDataReturns: ['A data map, backup state and recovery steps.', 'Карту данных, состояние бэкапов и шаги восстановления.'],
      roleDesigner: ['Architect', 'Архитектор'],
      roleDesignerDoes: [
        'Chooses the approach, boundaries and interfaces, keeps the change minimal.',
        'Выбирает подход, границы и интерфейсы, держит правку минимальной.',
      ],
      roleDesignerReturns: [
        'A plan with files, interfaces, risks and rollback.',
        'План с файлами, интерфейсами, рисками и откатом.',
      ],
      roleDoer: ['Doer', 'Исполнитель'],
      roleDoerDoes: [
        'Implements the plan in small steps, keeps the behaviour and style.',
        'Реализует план маленькими шагами, сохраняет поведение и стиль.',
      ],
      roleDoerReturns: ['The diff, what changed and how it was checked.', 'Дифф, что изменилось и как это проверено.'],
      roleTester: ['Tester', 'Тестировщик'],
      roleTesterDoes: [
        'Covers the main scenarios and edge cases, reproduces the bug first.',
        'Покрывает основные сценарии и крайние случаи, сначала воспроизводит баг.',
      ],
      roleTesterReturns: [
        'Tests, command output and what is still uncovered.',
        'Тесты, вывод команд и что осталось непокрытым.',
      ],
      roleChecker: ['Reviewer', 'Проверяющий'],
      roleCheckerDoes: [
        'Reads the diff, finds errors and gaps, checks against the requirements.',
        'Читает дифф, находит ошибки и пробелы, сверяет с требованиями.',
      ],
      roleCheckerReturns: [
        'Findings with file:line and a verdict: done or back to work.',
        'Находки с файлом:строкой и вердикт: готово или в работу.',
      ],
      roleSecurity: ['Security guard', 'Охранник'],
      roleSecurityDoes: [
        'Checks secrets, permissions, data loss and dangerous commands.',
        'Проверяет секреты, права, потерю данных и опасные команды.',
      ],
      roleSecurityReturns: [
        'A list of risks with severity and a safe alternative.',
        'Список рисков с важностью и безопасной заменой.',
      ],
      roleWriter: ['Writer', 'Документатор'],
      roleWriterDoes: [
        'Updates README, DETAIL, screenshots and instructions to match the change.',
        'Обновляет README, DETAIL, скриншоты и инструкции под изменения.',
      ],
      roleWriterReturns: ['Changed docs, what is described, what is missing.', 'Изменённые документы, что описано и чего не хватает.'],
      roleRelease: ['Releaser', 'Релиз-инженер'],
      roleReleaseDoes: [
        'Checks versions, package files, rollback and the release checklist.',
        'Проверяет версии, файлы пакета, откат и чек-лист релиза.',
      ],
      roleReleaseReturns: [
        'A release plan, version, rollback and post-install checks.',
        'План релиза, версию, откат и проверки после установки.',
      ],
      roleIntegrator: ['Integrator', 'Интегратор'],
      roleIntegratorDoes: [
        'Collects the helper results, removes contradictions, checks the common goal.',
        'Собирает результаты помощников, убирает противоречия, сверяет общую цель.',
      ],
      roleIntegratorReturns: [
        'One short report: what is done, what is checked, what is left.',
        'Один короткий отчёт: что сделано, что проверено, что осталось.',
      ],
      taskAuditTitle: ['Architecture audit', 'Аудит архитектуры'],
      taskAuditDesc: [
        'Map the layers, find risks and test gaps, propose a plan — without changing the code.',
        'Разобрать слои, найти риски и пробелы в тестах, предложить план — без правок кода.',
      ],
      taskReleaseTitle: ['Plugin release', 'Релиз плагина'],
      taskReleaseDesc: [
        'Check the version, package, tests and diff, then prepare the release and rollback.',
        'Сверить версию, пакет, тесты и дифф, подготовить релиз и откат.',
      ],
      taskIncidentTitle: ['Incident review', 'Разбор сбоя'],
      taskIncidentDesc: [
        'Find the root cause instead of treating the symptom: facts first, then one hypothesis, then a fix.',
        'Найти первопричину, а не лечить симптом: сначала факты, потом гипотеза, потом фикс.',
      ],
      taskNewDeviceTitle: ['New device', 'Новое устройство'],
      taskNewDeviceDesc: [
        'Restore DSH from the archive on a new computer and prove nothing was lost.',
        'Развернуть DSH из архива на новом компьютере и доказать, что ничего не потерялось.',
      ],
      taskMigrationTitle: ['Data migration', 'Миграция данных'],
      taskMigrationDesc: [
        'Move a schema or data without loss: backup, migration steps, verification, rollback.',
        'Перенести схему или данные без потерь: бэкап, шаги, проверка, откат.',
      ],
      taskResearchTitle: ['Research', 'Исследование'],
      taskResearchDesc: [
        'Gather facts from code and documentation, compare options, make a sourced conclusion.',
        'Собрать факты из кода и документации, сравнить варианты, сделать вывод с источниками.',
      ],
      taskDocumentationTitle: ['Documentation', 'Документация'],
      taskDocumentationDesc: [
        'Bring README, DETAIL and hints in line with the real behaviour after a change.',
        'Привести README, DETAIL и подсказки в соответствие с реальным поведением после изменений.',
      ],
      taskReviewTitle: ['Code review', 'Ревью кода'],
      taskReviewDesc: [
        'Check a diff or file: errors, risks and concrete fixes. Nothing rewritten without agreement.',
        'Проверить дифф или файл: ошибки, риски и конкретные правки. Без переписывания без согласования.',
      ],
      taskRestoreTitle: ['Data recovery', 'Восстановление данных'],
      taskRestoreDesc: [
        'Return data from a verified backup and prove that exactly the right data came back.',
        'Вернуть данные из проверенного бэкапа и доказать, что вернулось именно нужное.',
      ],
      checkScope: ['Scope and boundaries are clear', 'Объём и границы задачи понятны'],
      checkDiff: ['Diff reviewed, nothing extra', 'Дифф просмотрен, лишнего нет'],
      checkTests: ['Tests and checks are green', 'Тесты и проверки зелёные'],
      checkRisks: ['Risks and rollback are described', 'Риски и откат описаны'],
      checkReport: ['Report with evidence exists', 'Отчёт с доказательствами есть'],
      checkClean: ['No secrets or local paths in the diff', 'В диффе нет секретов и локальных путей'],
      checkDocs: ['Documentation updated', 'Документация обновлена'],
    }

    /** Словари локали: одинаковый набор ключей собирается из TEXTS. */
    const en = {}
    const ru = {}
    for (const [key, pair] of Object.entries(TEXTS)) {
      en[key] = pair[0]
      ru[key] = pair[1]
    }

    /* --- Этапы, роли, зависимости ---------------------------------------- */

    /** Порядок этапов фиксирован: от него зависит порядок в задании. */
    const STAGES = [
      { id: 'analyze', labelKey: 'stageAnalyze' },
      { id: 'design', labelKey: 'stageDesign' },
      { id: 'implement', labelKey: 'stageImplement' },
      { id: 'verify', labelKey: 'stageVerify' },
      { id: 'deliver', labelKey: 'stageDeliver' },
      { id: 'summary', labelKey: 'stageSummary' },
    ]

    /**
     * Роли команды (11): что делает и что вернёт. stage связывает роль с
     * этапом: роли одного этапа — параллельные ветви, этапы идут по порядку.
     */
    const ROLES = [
      { id: 'researcher', icon: '🔎', stage: 'analyze', labelKey: 'roleResearcher', doesKey: 'roleResearcherDoes', returnsKey: 'roleResearcherReturns' },
      { id: 'analyst', icon: '🧠', stage: 'analyze', labelKey: 'roleAnalyst', doesKey: 'roleAnalystDoes', returnsKey: 'roleAnalystReturns' },
      { id: 'data', icon: '🗄️', stage: 'analyze', labelKey: 'roleData', doesKey: 'roleDataDoes', returnsKey: 'roleDataReturns' },
      { id: 'designer', icon: '📐', stage: 'design', labelKey: 'roleDesigner', doesKey: 'roleDesignerDoes', returnsKey: 'roleDesignerReturns' },
      { id: 'doer', icon: '🛠️', stage: 'implement', labelKey: 'roleDoer', doesKey: 'roleDoerDoes', returnsKey: 'roleDoerReturns' },
      { id: 'tester', icon: '🧪', stage: 'verify', labelKey: 'roleTester', doesKey: 'roleTesterDoes', returnsKey: 'roleTesterReturns' },
      { id: 'checker', icon: '✅', stage: 'verify', labelKey: 'roleChecker', doesKey: 'roleCheckerDoes', returnsKey: 'roleCheckerReturns' },
      { id: 'security', icon: '🛡️', stage: 'verify', labelKey: 'roleSecurity', doesKey: 'roleSecurityDoes', returnsKey: 'roleSecurityReturns' },
      { id: 'writer', icon: '📝', stage: 'deliver', labelKey: 'roleWriter', doesKey: 'roleWriterDoes', returnsKey: 'roleWriterReturns' },
      { id: 'release', icon: '📦', stage: 'deliver', labelKey: 'roleRelease', doesKey: 'roleReleaseDoes', returnsKey: 'roleReleaseReturns' },
      { id: 'integrator', icon: '🧩', stage: 'summary', labelKey: 'roleIntegrator', doesKey: 'roleIntegratorDoes', returnsKey: 'roleIntegratorReturns' },
    ]
    const ROLE_BY_ID = new Map(ROLES.map((role) => [role.id, role]))
    const DEFAULT_ROLES = { researcher: true, doer: true, checker: true }

    /** Статусы доски истории: отправлено → в работе → готово. */
    const STATUSES = [
      { id: 'sent', labelKey: 'statusSent', next: 'work', advanceKey: 'advanceWork' },
      { id: 'work', labelKey: 'statusWork', next: 'done', advanceKey: 'advanceDone' },
      { id: 'done', labelKey: 'statusDone', next: null, advanceKey: '' },
    ]
    const STATUS_BY_ID = new Map(STATUSES.map((status) => [status.id, status]))

    /** Чек-лист результата: что команда должна вернуть. */
    const CHECKLIST = [
      { id: 'scope', labelKey: 'checkScope' },
      { id: 'diff', labelKey: 'checkDiff' },
      { id: 'tests', labelKey: 'checkTests' },
      { id: 'risks', labelKey: 'checkRisks' },
      { id: 'report', labelKey: 'checkReport' },
      { id: 'clean', labelKey: 'checkClean' },
      { id: 'docs', labelKey: 'checkDocs' },
    ]

    /** Категории каталога: восемь сценариев из задания. */
    const CATEGORIES = [
      { id: 'release', labelKey: 'catRelease' },
      { id: 'audit', labelKey: 'catAudit' },
      { id: 'incident', labelKey: 'catIncident' },
      { id: 'migration', labelKey: 'catMigration' },
      { id: 'research', labelKey: 'catResearch' },
      { id: 'docs', labelKey: 'catDocs' },
      { id: 'review', labelKey: 'catReview' },
      { id: 'restore', labelKey: 'catRestore' },
    ]

    /** Переменные подстановки: папка, плагин, дата и ссылки. */
    const VARIABLE_FIELDS = [
      { id: 'workspace', labelKey: 'workspaceLabel', placeholderKey: 'workspacePlaceholder', required: true },
      { id: 'plugin', labelKey: 'pluginLabel', placeholderKey: 'pluginPlaceholder', required: true },
      { id: 'file', labelKey: 'fileLabel', placeholderKey: 'filePlaceholder', required: false },
      { id: 'session', labelKey: 'sessionLabel', placeholderKey: 'sessionPlaceholder', required: false },
      { id: 'branch', labelKey: 'branchLabel', placeholderKey: 'branchPlaceholder', required: false },
    ]
    const VARIABLE_IDS = [...VARIABLE_FIELDS.map((field) => field.id), 'date']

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
      migration: `# Миграция данных: {workspace}

Дата: {date}. Рабочая папка: {workspace}. Проект/плагин: {plugin}. Ветка: {branch}.

Цель: перенести схему или данные на новую версию без потерь и с проверяемым откатом.

## Что сделать

- [ ] Собрать факты: что за данные, где лежат, кто их читает, какой объём, есть ли уникальные ключи и связи.
- [ ] Сделать проверяемый бэкап до любых изменений: путь, размер, контрольная сумма или проба восстановления на копии.
- [ ] Описать целевую схему: какие поля и связи меняются, что удаляется, что переименовывается, что остаётся ради совместимости.
- [ ] Написать план на шаги: подготовка, миграция, проверка, откат. Каждый шаг должен быть обратимым или явно одноразовым.
- [ ] Прогнать миграцию на копии и сравнить результат: количество записей, ключи, связи, контрольные выборки.
- [ ] Проверить старых читателей: приложение того же релиза обязано видеть данные после миграции.
- [ ] Зафиксировать откат: команда, время выполнения, что проверить после отката.

## Критерии готовности

- Бэкап существует и проверен, а не только создан.
- Результат миграции сравнён с исходным по числам и выборкам.
- Откат описан и хотя бы один раз проверен на копии.
- Указано, что делать, если миграция остановилась на середине.

## Отчёт

Коротко: что перенесено, сколько записей до и после, что проверено, как откатить. Данные и карантин без явного разрешения не удалять.
`,
      research: `# Исследование: {plugin}

Дата: {date}. Рабочая папка: {workspace}. Тема исследования: {plugin}. Ветка: {branch}.

Цель: собрать проверяемые факты по теме и сделать короткий вывод. Ничего не менять, пока вывод не согласован.

## Что сделать

- [ ] Сформулировать вопрос исследования одним предложением и границы: что входит, что не входит.
- [ ] Собрать источники: код и конфиги в рабочей папке, README и DETAIL, документация DSH, при необходимости 1–3 страницы в интернете.
- [ ] Для каждого факта записать источник: файл и строка, ссылка, команда или версия. Факт без источника — не факт.
- [ ] Отделить наблюдения от предположений и явно пометить, что не удалось проверить.
- [ ] Сравнить варианты решения по цене, риску и обратимости. Минимум два варианта, если выбор реальный.
- [ ] Сформулировать вывод: что делать, что не делать, что проверить первым шагом.

## Критерии готовности

- Каждый вывод опирается на факт с источником.
- Видно, что проверено, а что осталось предположением.
- Есть рекомендация на первый шаг, а не только описание проблемы.

## Отчёт

Коротко: вопрос, факты с источниками, варианты, вывод и первый шаг. Ссылки — полными URL, файлы — относительными путями.
`,
      documentation: `# Документация: {plugin}

Дата: {date}. Рабочая папка: {workspace}. Плагин/проект: {plugin}.

Цель: привести README, DETAIL и подсказки в соответствие с реальным поведением после изменений.

## Что сделать

- [ ] Прочитать код и дифф последних изменений: что реально поменялось в поведении, командах, настройках и интерфейсе.
- [ ] Сверить README: описание, установка, использование и ограничения совпадают с кодом; нет обещаний, которых нет.
- [ ] Сверить DETAIL: назначение, устройство, данные и права, сценарии, обработка ошибок.
- [ ] Проверить примеры и команды: каждую команду можно выполнить, пути и имена верные, вывод соответствует тексту.
- [ ] Обновить скриншоты, если менялся интерфейс: тёмная и светлая тема, окна разной ширины.
- [ ] Пройти по тексту вычиткой: кодировка UTF-8, нет битых символов, секретов, локальных абсолютных путей и «TODO».

## Критерии готовности

- Ни одного расхождения между документацией и кодом в проверенных разделах.
- Все примеры выполнимы и проверены.
- Указано, что изменилось и с какой версии.

## Отчёт

Коротко: какие разделы обновлены, что проверено, какие расхождения найдены и что осталось. Версию без просьбы не менять.
`,
      review: `# Ревью кода: {file}

Дата: {date}. Рабочая папка: {workspace}. Плагин/проект: {plugin}. Файл или дифф: {file}.

Цель: найти реальные ошибки и риски и предложить конкретные правки. Ничего не переписывать без согласования.

## Что сделать

- [ ] Понять задачу ревью: что менялось, зачем, какие требования и ограничения. Прочитать описание и дифф целиком.
- [ ] Проверить логику: граничные случаи, пустые значения, ошибки, повторы, гонки, порядок шагов.
- [ ] Проверить данные и ресурсы: запись в хранилище, миграции, удаления, утечки, закрытие соединений, большие объёмы.
- [ ] Проверить безопасность: секреты в коде, права, внешние команды, пути, ввод пользователя.
- [ ] Проверить совместимость: старые данные и настройки, локали, версии Node и DSH, поведение на малом окне.
- [ ] Для каждой находки указать файл и строку, чем грозит и как исправить. Отделить блокирующее от желательного.
- [ ] Запустить существующие тесты и, если нужно, воспроизвести проблему коротким шагом.

## Критерии готовности

- Находки с file:line и предложенной правкой, а не общие советы.
- Есть вердикт: готово, готово с замечаниями или вернуть в работу.
- Отмечено, что проверено чтением, тестами и запуском.

## Отчёт

Коротко: вердикт, блокирующие находки, замечания, что проверено. Стиль и мелочи — отдельным списком, без правок в этом проходе.
`,
      'restore-data': `# Восстановление данных: {workspace}

Дата: {date}. Рабочая папка: {workspace}. Проект/плагин: {plugin}. Файл или каталог: {file}.

Цель: вернуть данные из бэкапа и доказать, что вернулось именно нужное и ничего не потерялось.

## Что сделать

- [ ] Зафиксировать, что потеряно: какие данные, за какой период, где они ожидаются, как выглядит нормальное состояние.
- [ ] Найти все кандидаты: бэкапы, карантин, корзины, историю синхронизации, метки удаления. Записать даты и размеры.
- [ ] До восстановления сделать снимок текущего состояния: чтобы откатить восстановление тоже можно было.
- [ ] Проверить целостность выбранного бэкапа на копии: открывается, число записей, ключи, свежие даты.
- [ ] Восстановить на копию, сравнить с ожиданием. Только после совпадения — восстанавливать в рабочее место.
- [ ] После восстановления проверить связи и ссылки, отсутствие дублей и «битых» записей.
- [ ] Записать, что именно восстановлено, откуда, в каком количестве и как это проверено.

## Критерии готовности

- Восстановление опирается на проверенный бэкап, а не на первый найденный.
- Есть снимок состояния до восстановления.
- Числа и ключевые записи сверены до и после.
- Карантин и старые копии сохранены: удалять их без разрешения нельзя.

## Отчёт

Коротко: что потеряно, что восстановлено, откуда, сколько, что проверено, что осталось восстановить. Секреты и данные сессий не печатать.
`,
    }
    /* PROMPTS_BLOCK_END */

    /**
     * Каталог шаблонов (9): категория, полный текст из prompts/*.md, роли,
     * порядок и поля подстановки. Шаблон заполняет задачу, роли и порядок.
     */
    const TASK_TEMPLATES = [
      {
        id: 'audit',
        category: 'audit',
        icon: '🧭',
        titleKey: 'taskAuditTitle',
        descKey: 'taskAuditDesc',
        fields: ['workspace', 'plugin', 'date'],
        roles: { researcher: true, checker: true },
        parallel: true,
        prompt: TASK_PROMPTS.audit,
      },
      {
        id: 'release',
        category: 'release',
        icon: '🚀',
        titleKey: 'taskReleaseTitle',
        descKey: 'taskReleaseDesc',
        fields: ['workspace', 'plugin', 'date'],
        roles: { tester: true, release: true, integrator: true },
        parallel: false,
        prompt: TASK_PROMPTS.release,
      },
      {
        id: 'incident',
        category: 'incident',
        icon: '🚨',
        titleKey: 'taskIncidentTitle',
        descKey: 'taskIncidentDesc',
        fields: ['workspace', 'plugin', 'date'],
        roles: { researcher: true, analyst: true, checker: true, integrator: true },
        parallel: true,
        prompt: TASK_PROMPTS.incident,
      },
      {
        id: 'new-device',
        category: 'restore',
        icon: '💻',
        titleKey: 'taskNewDeviceTitle',
        descKey: 'taskNewDeviceDesc',
        fields: ['workspace', 'plugin', 'date'],
        roles: { data: true, checker: true, integrator: true },
        parallel: false,
        prompt: TASK_PROMPTS['new-device'],
      },
      {
        id: 'migration',
        category: 'migration',
        icon: '🔀',
        titleKey: 'taskMigrationTitle',
        descKey: 'taskMigrationDesc',
        fields: ['workspace', 'plugin', 'branch', 'date'],
        roles: { data: true, tester: true, integrator: true },
        parallel: false,
        prompt: TASK_PROMPTS.migration,
      },
      {
        id: 'research',
        category: 'research',
        icon: '🔬',
        titleKey: 'taskResearchTitle',
        descKey: 'taskResearchDesc',
        fields: ['workspace', 'plugin', 'branch', 'date'],
        roles: { researcher: true, analyst: true, writer: true },
        parallel: true,
        prompt: TASK_PROMPTS.research,
      },
      {
        id: 'documentation',
        category: 'docs',
        icon: '📚',
        titleKey: 'taskDocumentationTitle',
        descKey: 'taskDocumentationDesc',
        fields: ['workspace', 'plugin', 'date'],
        roles: { writer: true, checker: true },
        parallel: true,
        prompt: TASK_PROMPTS.documentation,
      },
      {
        id: 'review',
        category: 'review',
        icon: '👁️',
        titleKey: 'taskReviewTitle',
        descKey: 'taskReviewDesc',
        fields: ['workspace', 'plugin', 'file', 'date'],
        roles: { checker: true, security: true },
        parallel: true,
        prompt: TASK_PROMPTS.review,
      },
      {
        id: 'restore-data',
        category: 'restore',
        icon: '♻️',
        titleKey: 'taskRestoreTitle',
        descKey: 'taskRestoreDesc',
        fields: ['workspace', 'plugin', 'file', 'date'],
        roles: { data: true, checker: true, integrator: true },
        parallel: false,
        prompt: TASK_PROMPTS['restore-data'],
      },
    ]

    let translate = (key) => key

    /* --- Чистые функции: подстановка, порядок, задание, Markdown ---------- */

    const PLACEHOLDER_RE = new RegExp(`\\{(${VARIABLE_IDS.join('|')})\\}`, 'g')
    const ANY_PLACEHOLDER_RE = /\{([a-z][a-z0-9-]*)\}/g

    /** Сегодняшняя дата в локальной зоне: ГГГГ-ММ-ДД. */
    function todayIso() {
      const now = new Date()
      const pad = (value) => String(value).padStart(2, '0')
      return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
    }

    /** Значения переменных: пустые остаются пустыми, дата по умолчанию — сегодня. */
    function placeholderValues(values = {}) {
      const source = values !== null && typeof values === 'object' ? values : {}
      const result = {}
      for (const id of VARIABLE_IDS) {
        result[id] = String(source[id] ?? '').trim()
      }
      if (result.date === '') result.date = todayIso()
      return result
    }

    /**
     * Подставить значения в текст: {workspace}, {plugin}, {file}, {session},
     * {branch}, {date}. Пустое значение не заменяется — плейсхолдер остаётся,
     * его допишут вручную.
     */
    function renderTemplate(template, values = {}) {
      const text = typeof template === 'string' ? template : String(template?.prompt ?? '')
      const resolved = placeholderValues(values)
      return text.replace(PLACEHOLDER_RE, (match, key) =>
        resolved[key] === '' ? match : resolved[key],
      )
    }

    /**
     * Разбить текст на части для подсветки: подставленное значение — value,
     * пустой плейсхолдер — pending, остальное — plain.
     */
    function textParts(text, values = {}) {
      const resolved = placeholderValues(values)
      const source = String(text ?? '')
      const parts = []
      let last = 0
      let match
      ANY_PLACEHOLDER_RE.lastIndex = 0
      while ((match = ANY_PLACEHOLDER_RE.exec(source)) !== null) {
        const key = match[1]
        if (!VARIABLE_IDS.includes(key)) continue
        if (match.index > last) parts.push({ text: source.slice(last, match.index), kind: 'plain' })
        parts.push(
          resolved[key] === ''
            ? { text: match[0], kind: 'pending' }
            : { text: resolved[key], kind: 'value' },
        )
        last = match.index + match[0].length
      }
      if (last < source.length) parts.push({ text: source.slice(last), kind: 'plain' })
      if (parts.length === 0) parts.push({ text: '', kind: 'plain' })
      return parts
    }

    /** Нормализовать роли: объект `{id: true}` по всем известным ролям. */
    function normalizeRoles(input) {
      const source = Array.isArray(input)
        ? Object.fromEntries(input.map((id) => [id, true]))
        : input !== null && typeof input === 'object'
          ? input
          : {}
      const result = {}
      for (const role of ROLES) result[role.id] = source[role.id] === true
      return result
    }

    /** Выбранные роли в порядке ROLES. */
    function selectedRoles(input) {
      const flags = normalizeRoles(input)
      return ROLES.filter((role) => flags[role.id])
    }

    /**
     * План работы по зависимостям: этапы идут по порядку STAGES, роли внутри
     * одного этапа — параллельные ветви. Пустые этапы выпадают.
     */
    function buildPlan(roles) {
      const selected = selectedRoles(roles)
      return STAGES.map((stage) => ({
        stage,
        roles: selected.filter((role) => role.stage === stage.id),
      })).filter((group) => group.roles.length > 0)
    }

    /** Одна строка: массив частей {text, kind}. */
    function joinParts(parts) {
      return parts.map((part) => (typeof part === 'string' ? part : part.text)).join('')
    }

    /**
     * Собрать готовое задание по частям, чтобы предпросмотр подсветил
     * подставленные значения. Возвращает массив строк, строка — массив частей.
     */
    function composeRequest({ task, roles, parallel = true, checklist = {}, values = {} } = {}) {
      const t = translate
      const lines = []
      const plain = (text) => [{ text: String(text), kind: 'plain' }]
      const plan = buildPlan(roles)
      const chosen = selectedRoles(roles)
      const taskText = String(task ?? '').trim()

      lines.push(plain(t('heading')))
      lines.push(plain(''))
      lines.push([{ text: `${t('taskLabel')}: `, kind: 'plain' }, ...textParts(taskText, values)])
      lines.push(plain(''))

      if (plan.length === 0) {
        lines.push(plain(t('planEmpty')))
      } else {
        const names = plan.map((group) => t(group.stage.labelKey))
        lines.push(plain(`${t('planLabel')}: ${names.join(' → ')}`))
        plan.forEach((group, index) => {
          const roleNames = group.roles.map((role) => t(role.labelKey))
          let detail
          if (roleNames.length === 1) detail = roleNames[0]
          else if (parallel) detail = `${t('planParallel')}: ${roleNames.join(', ')}`
          else detail = `${t('planSequential')}: ${roleNames.join(' → ')}`
          lines.push(plain(`${index + 1}. ${t(group.stage.labelKey)} — ${detail}`))
        })
      }
      lines.push(plain(''))

      lines.push(plain(`${t('rolesLabel')}:`))
      if (chosen.length === 0) lines.push(plain(t('rolesEmpty')))
      else {
        for (const role of chosen) {
          lines.push(
            plain(`- ${t(role.labelKey)}: ${t(role.doesKey)} ${t('roleReturns')}: ${t(role.returnsKey)}`),
          )
        }
      }
      lines.push(plain(''))
      lines.push(plain(t('orderRule')))
      lines.push(plain(t('finalLine')))

      lines.push(plain(''))
      lines.push(plain(`${t('checklistLabel')}:`))
      for (const item of CHECKLIST) {
        const mark = checklist !== null && typeof checklist === 'object' && checklist[item.id] === true ? 'x' : ' '
        lines.push(plain(`- [${mark}] ${t(item.labelKey)}`))
      }
      return lines
    }

    /** Готовое задание строкой (для буфера обмена и тестов). */
    function buildRequest(options = {}) {
      return composeRequest(options).map(joinParts).join('\n')
    }

    /** Готовое задание по частям (для предпросмотра с подсветкой). */
    function buildRequestParts(options = {}) {
      return composeRequest(options)
    }

    /**
     * Экспорт задания в Markdown: заголовок, порядок работы, роли с описанием
     * результата, чек-лист с отметками.
     */
    function buildMarkdown({ task, roles, checklist = {}, values = {} } = {}) {
      const t = translate
      const resolved = renderTemplate(String(task ?? '').trim(), values)
      const plan = buildPlan(roles)
      const chosen = selectedRoles(roles)
      const lines = []
      lines.push(`# ${t('heading')}`)
      lines.push('')
      lines.push(`**${t('taskLabel')}:**`)
      lines.push('')
      lines.push(resolved)
      lines.push('')
      lines.push(`## ${t('planLabel')}`)
      if (plan.length === 0) lines.push(t('planEmpty'))
      else {
        plan.forEach((group, index) => {
          const roleNames = group.roles.map((role) => t(role.labelKey))
          lines.push(`${index + 1}. **${t(group.stage.labelKey)}** — ${roleNames.join(', ')}`)
        })
      }
      lines.push('')
      lines.push(`## ${t('rolesLabel')}`)
      if (chosen.length === 0) lines.push(t('rolesEmpty'))
      else {
        for (const role of chosen) {
          lines.push(`### ${t(role.labelKey)}`)
          lines.push(`- **${t('roleDoes')}:** ${t(role.doesKey)}`)
          lines.push(`- **${t('roleReturns')}:** ${t(role.returnsKey)}`)
          lines.push('')
        }
      }
      lines.push(`## ${t('checklistLabel')}`)
      for (const item of CHECKLIST) {
        const mark = checklist !== null && typeof checklist === 'object' && checklist[item.id] === true ? 'x' : ' '
        lines.push(`- [${mark}] ${t(item.labelKey)}`)
      }
      lines.push('')
      return lines.join('\n')
    }

    /* --- Каталог: категории, поиск, свои шаблоны ------------------------- */

    const CATEGORY_BY_ID = new Map(CATEGORIES.map((category) => [category.id, category]))

    /** Отфильтровать каталог по категории и поисковой строке. */
    function filterTemplates(templates, query = '', category = 'all', t = (key) => key) {
      const q = String(query ?? '').trim().toLowerCase()
      return templates.filter((item) => {
        if (category !== 'all' && item.category !== category) return false
        if (q === '') return true
        const categoryLabel = CATEGORY_BY_ID.has(item.category) ? t(CATEGORY_BY_ID.get(item.category).labelKey) : ''
        const haystack = `${t(item.titleKey)} ${t(item.descKey)} ${item.id} ${categoryLabel}`.toLowerCase()
        return haystack.includes(q)
      })
    }

    function categoryLabelOf(categoryId, t = (key) => key) {
      const category = CATEGORY_BY_ID.get(categoryId)
      return category === undefined ? '' : t(category.labelKey)
    }

    /** Сколько ролей включает шаблон. */
    function templateRoleCount(item) {
      return selectedRoles(item.roles).length
    }

    /* --- Хранилище браузера ---------------------------------------------- */

    /** localStorage; null, если хранилище недоступно (тесты, приватный режим). */
    function browserStorage() {
      try {
        if (typeof window !== 'undefined' && window.localStorage) return window.localStorage
        if (typeof localStorage !== 'undefined' && localStorage) return localStorage
      } catch {
        // доступ к хранилищу запрещён — работаем на состоянии по умолчанию
      }
      return null
    }

    function readJson(key, fallback) {
      const storage = browserStorage()
      if (storage === null) return fallback
      try {
        const raw = storage.getItem(key)
        if (raw === null || raw === '') return fallback
        const parsed = JSON.parse(raw)
        return parsed === null || parsed === undefined ? fallback : parsed
      } catch {
        return fallback
      }
    }

    function writeJson(key, value) {
      const storage = browserStorage()
      if (storage === null) return false
      try {
        storage.setItem(key, JSON.stringify(value))
        return true
      } catch {
        // без хранилища состояние живёт до перезагрузки
        return false
      }
    }

    function normalizeStatus(status) {
      return STATUS_BY_ID.has(status) ? status : 'sent'
    }

    /** Запись истории: текст, роли, порядок, статус и время. */
    function buildHistoryEntry({ task, roles, parallel = true, status = 'sent' } = {}) {
      return {
        task: String(task ?? ''),
        roles: normalizeRoles(roles),
        parallel: Boolean(parallel),
        status: normalizeStatus(status),
        at: new Date().toISOString(),
      }
    }

    function readHistory() {
      const parsed = readJson(HISTORY_KEY, [])
      if (!Array.isArray(parsed)) return []
      return parsed
        .filter((entry) => entry !== null && typeof entry === 'object' && typeof entry.task === 'string')
        .map((entry) => ({
          task: entry.task,
          roles: normalizeRoles(entry.roles),
          parallel: entry.parallel !== false,
          status: normalizeStatus(entry.status),
          at: typeof entry.at === 'string' ? entry.at : new Date().toISOString(),
        }))
        .slice(0, HISTORY_LIMIT)
    }

    function writeHistory(entries) {
      return writeJson(HISTORY_KEY, entries.slice(0, HISTORY_LIMIT))
    }

    function addHistoryEntry(entries, entry) {
      return [entry, ...entries.filter((item) => item.task !== entry.task)].slice(0, HISTORY_LIMIT)
    }

    /** Разложить историю по трём колонкам доски. */
    function historyGroups(entries) {
      return STATUSES.map((status) => ({
        status,
        entries: entries.filter((entry) => normalizeStatus(entry.status) === status.id),
      }))
    }

    /** Следующий статус доски: sent → work → done; done дальше не идёт. */
    function advanceStatus(status) {
      const known = STATUS_BY_ID.get(normalizeStatus(status))
      return known === undefined ? null : known.next
    }

    /* --- Свои шаблоны и их JSON ------------------------------------------ */

    function readUserTemplates() {
      const parsed = readJson(TEMPLATES_KEY, [])
      if (!Array.isArray(parsed)) return []
      return parsed
        .filter((entry) => entry !== null && typeof entry === 'object' && typeof entry.task === 'string' && entry.task.trim() !== '')
        .map((entry, index) => ({
          id: typeof entry.id === 'string' && entry.id !== '' ? entry.id : `user-${index}`,
          name: typeof entry.name === 'string' && entry.name.trim() !== '' ? entry.name : `#${index + 1}`,
          task: entry.task,
          roles: normalizeRoles(entry.roles),
          parallel: entry.parallel !== false,
          at: typeof entry.at === 'string' ? entry.at : '',
        }))
        .slice(0, 50)
    }

    function writeUserTemplates(entries) {
      return writeJson(TEMPLATES_KEY, entries.slice(0, 50))
    }

    /** Свой шаблон из текущего состояния. */
    function userTemplateFromState({ name, task, roles, parallel = true } = {}) {
      return {
        id: `user-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
        name: String(name ?? '').trim(),
        task: String(task ?? ''),
        roles: normalizeRoles(roles),
        parallel: Boolean(parallel),
        at: new Date().toISOString(),
      }
    }

    /** Экспорт «Мои шаблоны» в JSON-строку. */
    function serializeUserTemplates(entries) {
      return `${JSON.stringify({ plugin: 'dsh-team', schema: 1, templates: entries }, null, 2)}\n`
    }

    /**
     * Импорт JSON: принимает массив шаблонов или объект {templates:[...]}.
     * Возвращает {ok, templates, error}: error — 'invalid' или 'empty'.
     */
    function parseUserTemplates(text) {
      let parsed
      try {
        parsed = JSON.parse(String(text ?? '').replace(/^\uFEFF/, ''))
      } catch {
        return { ok: false, templates: [], error: 'invalid' }
      }
      const list = Array.isArray(parsed)
        ? parsed
        : parsed !== null && typeof parsed === 'object' && Array.isArray(parsed.templates)
          ? parsed.templates
          : null
      if (list === null) return { ok: false, templates: [], error: 'invalid' }
      const templates = []
      for (const [index, entry] of list.entries()) {
        if (entry === null || typeof entry !== 'object') continue
        const task = typeof entry.task === 'string' ? entry.task.trim() : ''
        if (task === '') continue
        templates.push({
          id: typeof entry.id === 'string' && entry.id !== '' ? entry.id : `import-${index}`,
          name: typeof entry.name === 'string' && entry.name.trim() !== '' ? entry.name.trim() : `#${index + 1}`,
          task,
          roles: normalizeRoles(entry.roles),
          parallel: entry.parallel !== false,
          at: typeof entry.at === 'string' ? entry.at : new Date().toISOString(),
        })
      }
      if (templates.length === 0) return { ok: false, templates: [], error: 'empty' }
      return { ok: true, templates, error: '' }
    }

    /** Слить импортированные шаблоны с текущими без дублей по имени и тексту. */
    function mergeUserTemplates(current, incoming) {
      const merged = [...current]
      const usedIds = new Set(merged.map((item) => item.id))
      for (const entry of incoming) {
        if (merged.some((item) => item.name === entry.name && item.task === entry.task)) continue
        // Импортированный файл может принести тот же id, что уже есть, или
        // два шаблона с одинаковым id. Иначе удаление одного стирает чужие,
        // а React получает дубли ключей.
        let id = typeof entry.id === 'string' && entry.id !== '' ? entry.id : `import-${usedIds.size}`
        if (usedIds.has(id)) {
          let suffix = 2
          while (usedIds.has(`${id}-${suffix}`)) suffix += 1
          id = `${id}-${suffix}`
        }
        usedIds.add(id)
        merged.unshift({ ...entry, id })
      }
      return merged.slice(0, 50)
    }

    /* --- Чек-лист результата --------------------------------------------- */

    function normalizeChecklist(input) {
      const source = input !== null && typeof input === 'object' ? input : {}
      const result = {}
      for (const item of CHECKLIST) result[item.id] = source[item.id] === true
      return result
    }

    function readChecklist() {
      return normalizeChecklist(readJson(CHECKLIST_KEY, {}))
    }

    function writeChecklist(checklist) {
      return writeJson(CHECKLIST_KEY, normalizeChecklist(checklist))
    }

    function toggleChecklist(checklist, id) {
      const next = normalizeChecklist(checklist)
      if (Object.prototype.hasOwnProperty.call(next, id)) next[id] = !next[id]
      return next
    }

    /** Прогресс чек-листа: сколько отмечено из скольких. */
    function checklistProgress(checklist) {
      const normalized = normalizeChecklist(checklist)
      const checked = CHECKLIST.filter((item) => normalized[item.id]).length
      return { checked, total: CHECKLIST.length, done: checked === CHECKLIST.length && checked > 0 }
    }

    /* --- Файлы и буфер ---------------------------------------------------- */

    /** Скачать текст файлом; false, если браузерного API нет (тесты, стенд). */
    function downloadText(filename, text, mime = 'text/markdown;charset=utf-8') {
      try {
        if (typeof document === 'undefined' || document === null) return false
        if (typeof Blob === 'undefined' || typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function') return false
        const blob = new Blob([text], { type: mime })
        const url = URL.createObjectURL(blob)
        const link = document.createElement('a')
        link.href = url
        link.download = filename
        link.rel = 'noopener'
        if (document.body && typeof document.body.appendChild === 'function') document.body.appendChild(link)
        if (typeof link.click === 'function') link.click()
        if (typeof link.remove === 'function') link.remove()
        if (typeof setTimeout === 'function') setTimeout(() => URL.revokeObjectURL(url), 1000)
        return true
      } catch {
        return false
      }
    }

    async function copyToClipboard(text) {
      try {
        if (typeof navigator === 'undefined' || navigator === null) return false
        if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
          await navigator.clipboard.writeText(text)
          return true
        }
      } catch {
        // буфер может быть недоступен — текст всё равно виден в предпросмотре
      }
      return false
    }

    /** Имя файла экспорта задания. */
    const TASK_EXPORT_FILE = 'dsh-team-task.md'
    const TEMPLATES_EXPORT_FILE = 'dsh-team-templates.json'

    /** Время записи в локальной зоне: «ЧЧ:ММ»; битая дата — как есть. */
    function formatClock(value) {
      const date = new Date(value)
      if (Number.isNaN(date.getTime())) return String(value).slice(11, 16)
      const hours = String(date.getHours()).padStart(2, '0')
      const minutes = String(date.getMinutes()).padStart(2, '0')
      return `${hours}:${minutes}`
    }

    /** Видимость панели в левой панели (общий ключ dsh-polish). */
    function readPanelState() {
      const fallback = { visible: [PANEL_SHORT_ID], pinned: [PANEL_SHORT_ID] }
      const storage = browserStorage()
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

    function isPanelPinned() {
      return readPanelState().pinned.includes(PANEL_SHORT_ID)
    }

    /* --- Общий каркас страницы и элементов управления ---------------------- */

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
.dsh-team-layout{display:grid;grid-template-columns:minmax(0, 268px) minmax(0, 1fr);gap:16px;align-items:start;min-width:0}
.dsh-team-side{display:flex;flex-direction:column;gap:16px;min-width:0;min-height:0;position:relative}
.dsh-team-main{display:flex;flex-direction:column;gap:16px;min-width:0;min-height:0}
.dsh-team-card{background:var(--dsw-alias-bg-layer-1);border:1px solid var(--dsw-alias-border-l2);border-radius:14px;padding:16px;display:flex;flex-direction:column;gap:12px;box-sizing:border-box;min-width:0;min-height:0}
.dsh-team-card-title{display:flex;align-items:center;gap:8px;margin:0;font-size:14px;font-weight:600;line-height:20px;min-width:0}
.dsh-team-card-bar{flex:0 0 auto;width:3px;height:14px;border-radius:2px;background:var(--dsw-alias-brand-primary)}
.dsh-team-card-count{margin-left:auto;font-size:12px;font-weight:600;line-height:16px;color:var(--dsw-alias-label-secondary);font-variant-numeric:tabular-nums;white-space:nowrap}
.dsh-team-label{font-size:12px;font-weight:600;color:var(--dsw-alias-label-secondary)}
.dsh-team-hint{margin:0;font-size:12px;line-height:17px;color:var(--dsw-alias-label-secondary);overflow-wrap:anywhere;margin-top:auto;text-align:justify;hyphens:auto;text-justify:inter-word}
.dsh-team-hint.is-plain{margin-top:0}
.dsh-team-select{box-sizing:border-box;width:100%;height:34px;padding:0 10px;border-radius:9px;border:1px solid var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary);font:inherit;font-size:12.5px;color-scheme:inherit;cursor:pointer}
.dsh-team-input{box-sizing:border-box;width:100%;min-width:0;height:34px;padding:0 10px;border-radius:9px;border:1px solid var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary);font:inherit;font-size:12.5px}
.dsh-team-select:focus-visible,.dsh-team-input:focus-visible,.dsh-team-area:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px}
.dsh-team-area{box-sizing:border-box;display:block;width:100%;min-height:80px;max-height:220px;padding:8px 10px;border-radius:9px;border:1px solid var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary);font:inherit;font-size:12.5px;line-height:18px;resize:vertical;overflow-y:auto}
.dsh-team-row{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.dsh-team-card>.dsh-team-row:last-child{margin-top:auto}
.dsh-team-card>.dsh-team-pre{flex:1 1 auto}
.dsh-team-btn{box-sizing:border-box;display:inline-flex;align-items:center;justify-content:center;gap:6px;height:36px;padding:0 14px;border-radius:10px;border:1px solid var(--dsw-alias-border-l4);background:transparent;color:var(--dsw-alias-label-primary);font:inherit;font-size:12.5px;font-weight:600;line-height:1;white-space:nowrap;cursor:pointer;transition:background-color .12s ease,border-color .12s ease,color .12s ease;min-width:0;max-width:100%}
.dsh-team-btn.is-primary{background:color-mix(in srgb, var(--dsw-alias-brand-primary) 18%, transparent);border-color:color-mix(in srgb, var(--dsw-alias-brand-primary) 55%, transparent);color:var(--dsw-alias-brand-primary)}
.dsh-team-btn.is-small{height:32px}
.dsh-team-btn.is-danger{background:color-mix(in srgb, var(--dsw-alias-state-error-primary) 14%, transparent);border-color:color-mix(in srgb, var(--dsw-alias-state-error-primary) 50%, transparent);color:var(--dsw-alias-state-error-primary)}
.dsh-team-task{order:-1}
.dsh-team-btn:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover)}
.dsh-team-btn.is-primary:hover:not(:disabled){background:color-mix(in srgb, var(--dsw-alias-brand-primary) 28%, transparent)}
.dsh-team-btn:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:2px}
.dsh-team-btn:disabled{opacity:.55;cursor:default}
.dsh-team-icon-btn{box-sizing:border-box;display:inline-flex;align-items:center;justify-content:center;flex:0 0 auto;width:32px;height:32px;padding:0;border-radius:10px;border:1px solid var(--dsw-alias-border-l3);background:transparent;color:var(--dsw-alias-label-primary);font:inherit;font-size:14px;line-height:1;cursor:pointer;transition:background-color .12s ease,border-color .12s ease}
.dsh-team-icon-btn:hover{background:var(--dsw-alias-interactive-bg-hover);border-color:var(--dsw-alias-border-l4)}
.dsh-team-icon-btn:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:2px}

/* Каталог: поиск, категории, список шаблонов */
.dsh-team-search{box-sizing:border-box;width:100%;height:34px;padding:0 10px;border-radius:9px;border:1px solid var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary);font:inherit;font-size:12.5px}
.dsh-team-search:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px}
.dsh-team-categories{display:flex;align-items:center;gap:6px;flex-wrap:wrap;min-width:0}
.dsh-team-category{box-sizing:border-box;display:inline-flex;align-items:center;gap:6px;height:32px;padding:0 10px;border-radius:10px;border:1px solid var(--dsw-alias-border-l2);background:transparent;color:var(--dsw-alias-label-primary);font:inherit;font-size:12px;font-weight:600;line-height:1;white-space:nowrap;cursor:pointer;transition:background-color .12s ease,border-color .12s ease}
.dsh-team-category:hover{background:var(--dsw-alias-interactive-bg-hover);border-color:var(--dsw-alias-border-l3)}
.dsh-team-category.is-active{background:color-mix(in srgb, var(--dsw-alias-brand-primary) 16%, transparent);border-color:color-mix(in srgb, var(--dsw-alias-brand-primary) 48%, transparent);color:var(--dsw-alias-brand-primary)}
.dsh-team-category:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:2px}
.dsh-team-catalog{display:flex;flex-direction:column;gap:0;min-height:0;max-height:360px;overflow-y:auto;overscroll-behavior:contain;scrollbar-width:thin;scrollbar-color:var(--dsw-alias-border-l3) transparent}
.dsh-team-catalog-row{box-sizing:border-box;display:flex;align-items:flex-start;gap:9px;width:100%;padding:9px 10px;border:0;border-bottom:1px solid var(--dsw-alias-border-l1);border-radius:10px;background:transparent;color:var(--dsw-alias-label-primary);font:inherit;text-align:left;cursor:pointer;transition:background-color .12s ease}
.dsh-team-catalog-row:last-child{border-bottom-color:transparent}
.dsh-team-catalog-row:hover{background:color-mix(in srgb, var(--dsw-alias-label-primary) 5%, transparent)}
.dsh-team-catalog-row:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:-2px}
.dsh-team-catalog-icon{flex:0 0 auto;display:inline-flex;align-items:center;justify-content:center;width:28px;height:28px;border-radius:9px;font-size:14px;line-height:1;background:color-mix(in srgb, var(--dsw-alias-brand-primary) 13%, transparent);border:1px solid color-mix(in srgb, var(--dsw-alias-brand-primary) 28%, transparent)}
.dsh-team-catalog-text{flex:1 1 auto;min-width:0;display:flex;flex-direction:column;gap:1px}
.dsh-team-catalog-title{margin:0;font-size:12.5px;font-weight:600;line-height:17px;overflow-wrap:normal;word-break:normal;hyphens:auto}
.dsh-team-catalog-desc{margin:0;font-size:11.5px;line-height:15px;color:var(--dsw-alias-label-secondary);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dsh-team-catalog-meta{font-size:11px;line-height:15px;color:var(--dsw-alias-label-secondary);font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.dsh-team-empty{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;padding:14px 12px;border:1px dashed var(--dsw-alias-border-l2);border-radius:10px;background:color-mix(in srgb, var(--dsw-alias-label-primary) 3%, transparent);text-align:center}
.dsh-team-empty-icon{display:flex;align-items:center;justify-content:center;width:32px;height:32px;border-radius:10px;font-size:16px;line-height:1;background:color-mix(in srgb, var(--dsw-alias-brand-primary) 12%, transparent)}
.dsh-team-empty-text{margin:0;max-width:100%;font-size:12px;line-height:17px;color:var(--dsw-alias-label-secondary);overflow-wrap:anywhere}
.dsh-team-user-list{display:flex;flex-direction:column;gap:4px;min-height:0;max-height:220px;overflow-y:auto;overscroll-behavior:contain;scrollbar-width:thin;scrollbar-color:var(--dsw-alias-border-l3) transparent}
.dsh-team-user-row{box-sizing:border-box;display:flex;align-items:center;gap:6px;width:100%;padding:6px 8px;border-radius:10px;border:1px solid transparent;min-width:0}
.dsh-team-user-row:hover{border-color:var(--dsw-alias-border-l2);background:color-mix(in srgb, var(--dsw-alias-label-primary) 4%, transparent)}
.dsh-team-user-name{flex:1 1 auto;min-width:0;display:flex;flex-direction:column;gap:0}
.dsh-team-user-title{margin:0;font-size:12px;font-weight:600;line-height:16px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dsh-team-user-desc{margin:0;font-size:11px;line-height:14px;color:var(--dsw-alias-label-secondary);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}

/* Роли, этапы, порядок */
.dsh-team-roles{display:grid;grid-template-columns:repeat(auto-fit, minmax(min(100%, 232px), 1fr));gap:10px;align-items:stretch;min-width:0}
.dsh-team-role{box-sizing:border-box;display:flex;flex-direction:column;gap:6px;min-width:0;padding:11px 12px;border-radius:14px;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-2);cursor:pointer;transition:border-color .12s ease,background-color .12s ease}
.dsh-team-role:hover{border-color:var(--dsw-alias-border-l3)}
.dsh-team-role:focus-within{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px}
.dsh-team-role.is-selected{border-color:color-mix(in srgb, var(--dsw-alias-brand-primary) 52%, transparent);background:color-mix(in srgb, var(--dsw-alias-brand-primary) 8%, transparent)}
.dsh-team-role-head{display:flex;align-items:center;gap:8px;min-width:0}
.dsh-team-role-check{flex:0 0 auto;width:16px;height:16px;margin:0;accent-color:var(--dsw-alias-brand-primary);cursor:pointer}
.dsh-team-role-icon{flex:0 0 auto;font-size:14px;line-height:1}
.dsh-team-role-name{margin:0;min-width:0;font-size:13px;font-weight:600;line-height:18px;overflow-wrap:normal;word-break:normal}
.dsh-team-role-stage{margin-left:auto;flex:0 0 auto;display:inline-flex;align-items:center;height:22px;padding:0 8px;border-radius:8px;border:1px solid var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-layer-1);font-size:10.5px;font-weight:600;line-height:1;color:var(--dsw-alias-label-secondary);white-space:nowrap}
.dsh-team-role-does,.dsh-team-role-returns{margin:0;font-size:11.5px;line-height:16px;color:var(--dsw-alias-label-secondary);text-align:justify;hyphens:auto;text-justify:inter-word;overflow-wrap:anywhere}
.dsh-team-role-returns{color:var(--dsw-alias-label-primary)}
.dsh-team-role-label{font-weight:600;color:var(--dsw-alias-label-secondary)}
.dsh-team-plan{display:flex;flex-direction:column;gap:8px;min-width:0}
.dsh-team-plan-step{display:flex;align-items:flex-start;gap:9px;min-width:0;padding:8px 10px;border-radius:10px;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-2)}
.dsh-team-plan-num{flex:0 0 auto;display:inline-flex;align-items:center;justify-content:center;width:22px;height:22px;border-radius:50%;background:color-mix(in srgb, var(--dsw-alias-brand-primary) 16%, transparent);color:var(--dsw-alias-brand-primary);font-size:11px;font-weight:700;line-height:1;font-variant-numeric:tabular-nums}
.dsh-team-plan-body{flex:1 1 auto;min-width:0;display:flex;flex-direction:column;gap:3px}
.dsh-team-plan-stage{font-size:12.5px;font-weight:600;line-height:17px;overflow-wrap:normal;word-break:normal}
.dsh-team-plan-roles{display:flex;align-items:center;gap:6px;flex-wrap:wrap;min-width:0}
.dsh-team-plan-chip{display:inline-flex;align-items:center;height:24px;padding:0 8px;border-radius:8px;border:1px solid var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-layer-1);font-size:11px;font-weight:600;line-height:1;color:var(--dsw-alias-label-primary);white-space:nowrap}
.dsh-team-plan-mode{font-size:11px;line-height:15px;color:var(--dsw-alias-label-secondary);font-weight:600}

/* Значения, задача, предпросмотр */
.dsh-team-values{display:grid;grid-template-columns:repeat(auto-fit, minmax(min(100%, 196px), 1fr));gap:10px;align-items:end;min-width:0}
.dsh-team-value{display:flex;flex-direction:column;gap:4px;min-width:0}
.dsh-team-value-label{font-size:12px;font-weight:600;line-height:16px;color:var(--dsw-alias-label-secondary);overflow-wrap:normal;word-break:normal}
.dsh-team-value-date{display:inline-flex;flex-direction:column;gap:4px;min-width:0}
.dsh-team-value-date-text{display:inline-flex;align-items:center;box-sizing:border-box;height:34px;padding:0 12px;border-radius:9px;border:1px solid var(--dsw-alias-border-l2);background:color-mix(in srgb, var(--dsw-alias-brand-primary) 8%, transparent);font-size:12.5px;font-weight:600;font-variant-numeric:tabular-nums;white-space:nowrap}
.dsh-team-pre{margin:0;padding:12px;border-radius:10px;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-2);font-family:inherit;font-size:12.5px;line-height:1.5;white-space:pre-wrap;overflow-wrap:anywhere;max-height:220px;overflow-y:auto;overscroll-behavior:contain;scrollbar-width:thin;scrollbar-color:var(--dsw-alias-border-l3) transparent;color:var(--dsw-alias-label-primary)}
.dsh-team-mark{background:color-mix(in srgb, var(--dsw-alias-brand-primary) 20%, transparent);border-radius:4px;padding:0 2px;color:var(--dsw-alias-label-primary);font-weight:600}
.dsh-team-pending{background:transparent;border-bottom:1px dashed var(--dsw-alias-brand-primary);color:var(--dsw-alias-label-secondary);padding:0 1px}
.dsh-team-notice{font-size:12.5px;line-height:18px;color:var(--dsw-alias-label-secondary);text-align:justify;hyphens:auto;text-justify:inter-word;overflow-wrap:anywhere}
.dsh-team-notice.is-error{color:var(--dsw-alias-label-primary);border-left:3px solid var(--dsw-alias-state-error-primary);padding-left:8px}

/* Чек-лист */
.dsh-team-checklist{display:grid;grid-template-columns:repeat(auto-fit, minmax(min(100%, 216px), 1fr));gap:8px;min-width:0}
.dsh-team-check{display:flex;align-items:flex-start;gap:8px;font-size:12.5px;line-height:18px;cursor:pointer;min-width:0;padding:6px 8px;border-radius:10px;transition:background-color .12s ease}
.dsh-team-check:hover{background:color-mix(in srgb, var(--dsw-alias-label-primary) 4%, transparent)}
.dsh-team-check input{flex:0 0 auto;width:16px;height:16px;margin:1px 0 0;accent-color:var(--dsw-alias-brand-primary);cursor:pointer}
.dsh-team-check:focus-within{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px}
.dsh-team-check-text{min-width:0;overflow-wrap:anywhere;text-align:justify;hyphens:auto;text-justify:inter-word}
.dsh-team-progress{display:inline-flex;align-items:center;gap:6px;height:32px;padding:0 10px;border-radius:10px;border:1px solid var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-layer-2);font-size:12px;font-weight:600;line-height:1;font-variant-numeric:tabular-nums;white-space:nowrap}

/* Доска истории */
.dsh-team-board{display:grid;grid-template-columns:repeat(3, minmax(0, 1fr));gap:10px;min-width:0}
.dsh-team-board-col{display:flex;flex-direction:column;gap:8px;min-width:0;padding:10px;border-radius:12px;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-2)}
.dsh-team-board-title{display:flex;align-items:center;gap:6px;margin:0;font-size:12px;font-weight:600;line-height:16px;color:var(--dsw-alias-label-secondary);min-width:0}
.dsh-team-board-count{margin-left:auto;display:inline-flex;align-items:center;justify-content:center;min-width:20px;height:20px;padding:0 6px;border-radius:8px;background:color-mix(in srgb, var(--dsw-alias-brand-primary) 14%, transparent);color:var(--dsw-alias-label-primary);font-size:11px;font-weight:700;line-height:1;font-variant-numeric:tabular-nums}
.dsh-team-board-list{display:flex;flex-direction:column;gap:6px;margin:0;padding:0;list-style:none;min-height:0;max-height:220px;overflow-y:auto;overscroll-behavior:contain;scrollbar-width:thin;scrollbar-color:var(--dsw-alias-border-l3) transparent}
.dsh-team-board-empty{margin:0;padding:14px 10px;border:1px dashed var(--dsw-alias-border-l2);border-radius:10px;font-size:12px;line-height:17px;color:var(--dsw-alias-label-secondary);text-align:center;overflow-wrap:anywhere}
.dsh-team-board-row{box-sizing:border-box;display:flex;flex-direction:column;gap:4px;min-width:0;padding:8px 9px;border-radius:10px;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1)}
.dsh-team-board-row:hover{border-color:var(--dsw-alias-border-l3)}
.dsh-team-board-head{display:flex;align-items:center;gap:6px;min-width:0}
.dsh-team-board-time{flex:0 0 auto;font-size:11px;font-weight:600;line-height:15px;color:var(--dsw-alias-label-secondary);font-variant-numeric:tabular-nums}
.dsh-team-board-actions{margin-left:auto;display:flex;align-items:center;gap:4px;flex:0 0 auto}
.dsh-team-board-text{margin:0;font-size:12px;line-height:16px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--dsw-alias-label-primary);min-width:0}
.dsh-team-history-empty{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;padding:18px 12px;border:1px dashed var(--dsw-alias-border-l2);border-radius:10px;background:color-mix(in srgb, var(--dsw-alias-label-primary) 3%, transparent);text-align:center}
.dsh-team-history-empty-icon{display:flex;align-items:center;justify-content:center;width:32px;height:32px;border-radius:10px;font-size:16px;line-height:1;background:color-mix(in srgb, var(--dsw-alias-brand-primary) 12%, transparent)}
.dsh-team-history-empty-text{margin:0;max-width:100%;font-size:12.5px;line-height:18px;color:var(--dsw-alias-label-secondary);overflow-wrap:anywhere}
.dsh-team-file{position:absolute;width:1px;height:1px;opacity:0;pointer-events:none}
.dsh-team-import{position:relative;overflow:hidden;cursor:pointer}
.dsh-team-import:hover{background:var(--dsw-alias-interactive-bg-hover)}
.dsh-team-import:focus-within{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:2px}
.dsh-team-catalog::-webkit-scrollbar,.dsh-team-user-list::-webkit-scrollbar,.dsh-team-board-list::-webkit-scrollbar,.dsh-team-pre::-webkit-scrollbar,.dsh-team-page::-webkit-scrollbar{width:6px;height:6px}
.dsh-team-catalog::-webkit-scrollbar-thumb,.dsh-team-user-list::-webkit-scrollbar-thumb,.dsh-team-board-list::-webkit-scrollbar-thumb,.dsh-team-pre::-webkit-scrollbar-thumb,.dsh-team-page::-webkit-scrollbar-thumb{background:var(--dsw-alias-border-l3);border-radius:999px}
.dsh-team-catalog::-webkit-scrollbar-track,.dsh-team-user-list::-webkit-scrollbar-track,.dsh-team-board-list::-webkit-scrollbar-track,.dsh-team-pre::-webkit-scrollbar-track,.dsh-team-page::-webkit-scrollbar-track{background:transparent}
@media (max-width:900px){.dsh-team-layout{grid-template-columns:minmax(0, 1fr)}.dsh-team-side{flex-direction:row;flex-wrap:wrap;align-items:stretch}.dsh-team-side>*{flex:1 1 300px}}
@media (max-width:640px){.dsh-team-page{padding:18px 16px !important;padding-bottom:24px !important}.dsh-team-head-actions{margin-left:0;width:100%;justify-content:flex-start}.dsh-team-btn{max-width:100%}.dsh-team-side{flex-direction:column;flex-wrap:nowrap}.dsh-team-side>*{flex:1 1 auto}.dsh-team-values{grid-template-columns:minmax(0, 1fr)}.dsh-team-board{grid-template-columns:minmax(0, 1fr)}.dsh-team-card{padding:14px}}
@media (max-width:480px){.dsh-team-page{padding:14px 12px !important;padding-bottom:20px !important}.dsh-team-head{gap:10px}.dsh-team-head-icon{width:44px;height:44px;border-radius:12px;font-size:20px}.dsh-team-head-title{font-size:18px;line-height:24px}.dsh-team-head-actions{gap:8px}.dsh-team-btn{width:100%;max-width:100%}.dsh-team-card .dsh-team-row .dsh-team-btn{flex:1 1 100%}.dsh-team-icon-btn{width:32px}.dsh-team-roles{grid-template-columns:minmax(0, 1fr)}.dsh-team-checklist{grid-template-columns:minmax(0, 1fr)}.dsh-team-value-date{width:100%}.dsh-team-value-date-text{width:100%;justify-content:center}.dsh-team-catalog{max-height:300px}}
`

    /* --- Компоненты страницы --------------------------------------------- */

    /** Карточка-секция с акцентной полоской у заголовка и счётчиком. */
    function Card({ title, count, titleAttr, className, children }) {
      const classes = className === undefined ? 'dsh-team-card' : `dsh-team-card ${className}`
      return h(
        'section',
        { className: classes },
        h(
          'h2',
          { className: 'dsh-team-card-title', title: titleAttr },
          h('span', { className: 'dsh-team-card-bar' }),
          title,
          count === undefined || count === null ? null : h('span', { className: 'dsh-team-card-count' }, count),
        ),
        children,
      )
    }

    function stageLabel(stageId, t) {
      const stage = STAGES.find((item) => item.id === stageId)
      return stage === undefined ? '' : t(stage.labelKey)
    }

    /** Одна строка предпросмотра: части с подсветкой подстановок. */
    function renderParts(parts, t, keyPrefix) {
      return parts.map((part, index) => {
        if (part.kind === 'value') {
          return h('span', { key: `${keyPrefix}-v${index}`, className: 'dsh-team-mark', title: t('titleMark') }, part.text)
        }
        if (part.kind === 'pending') {
          return h('span', { key: `${keyPrefix}-p${index}`, className: 'dsh-team-pending', title: t('titlePending') }, part.text)
        }
        return part.text
      })
    }

    /** Карточка роли: чекбокс, этап, что делает и что вернёт. */
    function RoleOption({ role, t, checked, onToggle }) {
      return h(
        'label',
        {
          className: checked ? 'dsh-team-role is-selected' : 'dsh-team-role',
          'data-role': role.id,
          title: t('titleRole'),
        },
        h(
          'div',
          { className: 'dsh-team-role-head' },
          h('input', {
            className: 'dsh-team-role-check',
            type: 'checkbox',
            checked,
            onChange: () => onToggle(role.id),
          }),
          h('span', { className: 'dsh-team-role-icon', 'aria-hidden': 'true' }, role.icon),
          h('span', { className: 'dsh-team-role-name' }, t(role.labelKey)),
          h('span', { className: 'dsh-team-role-stage' }, stageLabel(role.stage, t)),
        ),
        h('p', { className: 'dsh-team-role-does' }, t(role.doesKey)),
        h(
          'p',
          { className: 'dsh-team-role-returns' },
          h('span', { className: 'dsh-team-role-label' }, `${t('roleReturns')}: `),
          t(role.returnsKey),
        ),
      )
    }

    /** Свой шаблон: применить или удалить. */
    function UserTemplateRow({ entry, t, onApply, onDelete, pendingDelete, onConfirmDelete, onCancelDelete }) {
      return h(
        'div',
        { className: 'dsh-team-user-row', 'data-user-template': entry.id },
        h(
          'div',
          { className: 'dsh-team-user-name' },
          h('p', { className: 'dsh-team-user-title', title: entry.name }, entry.name),
          h('p', { className: 'dsh-team-user-desc', title: entry.task }, entry.task),
        ),
        h(
          'button',
          {
            type: 'button',
            className: 'dsh-team-icon-btn',
            title: t('titleApplyUserTemplate'),
            'aria-label': `${t('applyTemplate')}: ${entry.name}`,
            onClick: () => onApply(entry),
          },
          '↗',
        ),
        pendingDelete === true
          ? h(
              'button',
              {
                type: 'button',
                className: 'dsh-team-btn is-small is-danger',
                title: t('titleConfirmDeleteUserTemplate'),
                'aria-label': `${t('titleConfirmDeleteUserTemplate')}: ${entry.name}`,
                'data-confirm-delete': entry.id,
                onClick: () => onConfirmDelete(entry),
              },
              t('deleteConfirm'),
            )
          : h(
              'button',
              {
                type: 'button',
                className: 'dsh-team-icon-btn',
                title: t('titleDeleteUserTemplate'),
                'aria-label': `${t('deleteTemplate')}: ${entry.name}`,
                onClick: () => onDelete(entry),
              },
              '✕',
            ),
        pendingDelete === true
          ? h(
              'button',
              {
                type: 'button',
                className: 'dsh-team-icon-btn',
                title: t('cancel'),
                'aria-label': `${t('cancel')}: ${entry.name}`,
                onClick: () => onCancelDelete(),
              },
              '↩',
            )
          : null,
      )
    }

    /** Колонка доски истории: статус, счётчик и записи. */
    function HistoryColumn({ group, t, onRepeat, onAdvance }) {
      return h(
        'div',
        { className: 'dsh-team-board-col', 'data-status': group.status.id },
        h(
          'h3',
          { className: 'dsh-team-board-title' },
          t(group.status.labelKey),
          h('span', { className: 'dsh-team-board-count' }, String(group.entries.length)),
        ),
        group.entries.length === 0
          ? h('p', { className: 'dsh-team-board-empty' }, '—')
          : h(
              'ul',
              { className: 'dsh-team-board-list' },
              ...group.entries.map((entry, index) =>
                h(
                  'li',
                  { key: `${entry.at}-${index}`, className: 'dsh-team-board-row' },
                  h(
                    'div',
                    { className: 'dsh-team-board-head' },
                    h('span', { className: 'dsh-team-board-time' }, formatClock(entry.at)),
                    h(
                      'span',
                      { className: 'dsh-team-board-actions' },
                      entry.status === group.status.id && group.status.next !== null
                        ? h(
                            'button',
                            {
                              type: 'button',
                              className: 'dsh-team-icon-btn',
                              title: t(group.status.advanceKey),
                              'aria-label': t(group.status.advanceKey),
                              onClick: () => onAdvance(entry),
                            },
                            group.status.next === 'done' ? '✓' : '→',
                          )
                        : null,
                      h(
                        'button',
                        {
                          type: 'button',
                          className: 'dsh-team-icon-btn',
                          title: t('historyRepeatTitle'),
                          'aria-label': t('repeat'),
                          onClick: () => onRepeat(entry),
                        },
                        '↻',
                      ),
                    ),
                  ),
                  h('p', { className: 'dsh-team-board-text', title: entry.task }, entry.task),
                ),
              ),
            ),
      )
    }

    /**
     * Страница «Команда». Порядок useState фиксирован — тесты адресуют сеттеры
     * по индексу: 0 поиск, 1 категория, 2 задача, 3 роли, 4 порядок внутри
     * этапа, 5 уведомление, 6 вид уведомления, 7 значения переменных,
     * 8 название шаблона, 9 свои шаблоны, 10 чек-лист, 11 история.
     */
    function TeamPage(props) {
      const t = (key) => translate(key)
      // Начальное состояние можно передать пропом `initial`: так страницу
      // рендерят headless-стенд и тесты, не подделывая хуки.
      const initial = props !== null && typeof props === 'object' && props.initial !== null && typeof props.initial === 'object'
        ? props.initial
        : {}
      const initialValues = initial.values !== null && typeof initial.values === 'object' ? initial.values : {}
      const [search, setSearch] = React.useState(typeof initial.search === 'string' ? initial.search : '')
      const [category, setCategory] = React.useState(typeof initial.category === 'string' ? initial.category : 'all')
      const [task, setTask] = React.useState(typeof initial.task === 'string' ? initial.task : '')
      const [roles, setRoles] = React.useState(() => normalizeRoles(initial.roles ?? DEFAULT_ROLES))
      const [parallel, setParallel] = React.useState(initial.parallel !== false)
      const [notice, setNotice] = React.useState(typeof initial.notice === 'string' ? initial.notice : '')
      const [noticeKind, setNoticeKind] = React.useState(initial.noticeKind === 'error' ? 'error' : 'ok')
      const [values, setValues] = React.useState({
        workspace: '',
        plugin: '',
        file: '',
        session: '',
        branch: '',
        date: todayIso(),
        ...initialValues,
      })
      const [templateName, setTemplateName] = React.useState('')
      const [userTemplates, setUserTemplates] = React.useState(() =>
        Array.isArray(initial.userTemplates) ? initial.userTemplates : readUserTemplates(),
      )
      const [checklist, setChecklist] = React.useState(() =>
        initial.checklist !== null && typeof initial.checklist === 'object' ? normalizeChecklist(initial.checklist) : readChecklist(),
      )
      const [history, setHistory] = React.useState(() => (Array.isArray(initial.history) ? initial.history : readHistory()))
      // Подтверждение опасных действий: удаление своего шаблона и очистка
      // длинного текста задачи. Хуки добавлены в конец, чтобы порядок старых
      // состояний не сдвигался.
      const [pendingDeleteId, setPendingDeleteId] = React.useState(
        typeof initial.pendingDeleteId === 'string' ? initial.pendingDeleteId : '',
      )
      const [pendingClear, setPendingClear] = React.useState(initial.pendingClear === true)

      const hasTask = task.trim() !== ''
      const prepared = hasTask ? buildRequest({ task, roles, parallel, checklist, values }) : ''
      const previewLines = hasTask ? buildRequestParts({ task, roles, parallel, checklist, values }) : null
      const plan = buildPlan(roles)
      const chosen = selectedRoles(roles)
      const progress = checklistProgress(checklist)
      const visibleTemplates = filterTemplates(TASK_TEMPLATES, search, category, t)
      const groups = historyGroups(history)

      const notify = (text, kind = 'ok') => {
        setNotice(text)
        setNoticeKind(kind)
      }

      const setValue = (id, value) => setValues((current) => ({ ...current, [id]: value }))

      const toggleRole = (id) =>
        setRoles((current) => (current[id] === true ? { ...current, [id]: false } : { ...current, [id]: true }))

      /** Взять шаблон: в задачу кладётся исходный текст с {переменными}. */
      const applyTemplate = (item) => {
        setTask(String(item.prompt ?? ''))
        setRoles(normalizeRoles(item.roles))
        setParallel(item.parallel !== false)
        setPendingClear(false)
        notify(t('templateApplied'))
      }

      const applyUserTemplate = (entry) => {
        setTask(entry.task)
        setRoles(normalizeRoles(entry.roles))
        setParallel(entry.parallel)
        setPendingClear(false)
        notify(t('templateApplied'))
      }

      const copy = async () => {
        if (!hasTask) {
          notify(t('needTask'), 'error')
          return
        }
        const copied = await copyToClipboard(prepared)
        if (!copied) {
          notify(t('copyFailed'), 'error')
          return
        }
        const next = addHistoryEntry(history, buildHistoryEntry({ task, roles, parallel }))
        setHistory(next)
        writeHistory(next)
        notify(t('copied'))
      }

      const build = () => {
        if (!hasTask) {
          notify(t('needTask'), 'error')
          return
        }
        notify(t('built'))
      }

      const clear = () => {
        if (hasTask && !pendingClear) {
          setPendingClear(true)
          notify(t('clearConfirm'))
          return
        }
        setPendingClear(false)
        setTask('')
        setNotice('')
        setNoticeKind('ok')
      }

      const saveTemplate = () => {
        if (!hasTask) {
          notify(t('needTask'), 'error')
          return
        }
        const name = templateName.trim() === '' ? `${t('myTemplatesLabel')} ${userTemplates.length + 1}` : templateName.trim()
        const entry = userTemplateFromState({ name, task, roles, parallel })
        const next = [entry, ...userTemplates].slice(0, 50)
        setUserTemplates(next)
        writeUserTemplates(next)
        setTemplateName('')
        notify(t('templateSaved'))
      }

      const deleteUserTemplate = (entry) => {
        const next = userTemplates.filter((item) => item.id !== entry.id)
        setUserTemplates(next)
        writeUserTemplates(next)
        setPendingDeleteId('')
        notify(t('templateDeleted'))
      }

      const exportUserTemplates = async () => {
        const text = serializeUserTemplates(userTemplates)
        const saved = downloadText(TEMPLATES_EXPORT_FILE, text, 'application/json;charset=utf-8')
        if (saved) {
          notify(t('templatesExported'))
          return
        }
        const copied = await copyToClipboard(text)
        notify(copied ? t('templatesCopiedClipboard') : t('exportFailedNotCopied'), copied ? 'ok' : 'error')
      }

      const importUserTemplates = async (event) => {
        const input = event?.target
        const file = input?.files?.[0]
        if (!file || typeof file.text !== 'function') {
          notify(t('importFailed'), 'error')
          return
        }
        let text = ''
        try {
          text = await file.text()
        } catch {
          notify(t('importFailed'), 'error')
          return
        }
        const result = parseUserTemplates(text)
        if (input) input.value = ''
        if (!result.ok) {
          notify(result.error === 'empty' ? t('importNothing') : t('importFailed'), 'error')
          return
        }
        const next = mergeUserTemplates(userTemplates, result.templates)
        setUserTemplates(next)
        writeUserTemplates(next)
        notify(`${t('templatesImported')} ${result.templates.length}`)
      }

      const exportMarkdown = async () => {
        if (!hasTask) {
          notify(t('needTask'), 'error')
          return
        }
        const text = buildMarkdown({ task, roles, checklist, values })
        const saved = downloadText(TASK_EXPORT_FILE, text)
        if (saved) {
          notify(t('exported'))
          return
        }
        const copied = await copyToClipboard(text)
        notify(copied ? t('exportFailed') : t('exportFailedNotCopied'), copied ? 'ok' : 'error')
      }

      const repeatEntry = (entry) => {
        setTask(entry.task)
        setRoles(normalizeRoles(entry.roles))
        setParallel(entry.parallel)
        setPendingClear(false)
        notify('')
      }

      const advanceEntry = (entry) => {
        const status = advanceStatus(entry.status)
        if (status === null) return
        const next = history.map((item) => (item === entry ? { ...item, status } : item))
        setHistory(next)
        writeHistory(next)
        notify(t('historyAdvanced'))
      }

      const toggleCheck = (id) => {
        const next = toggleChecklist(checklist, id)
        setChecklist(next)
        writeChecklist(next)
      }

      const resetChecklist = () => {
        const next = normalizeChecklist({})
        setChecklist(next)
        writeChecklist(next)
      }

      /** «Обновить»: перечитать историю, шаблоны и отметки из хранилища. */
      const refresh = () => {
        setHistory(readHistory())
        setUserTemplates(readUserTemplates())
        setChecklist(readChecklist())
        setPendingDeleteId('')
        setPendingClear(false)
        setNotice('')
        setNoticeKind('ok')
      }

      const categories = [
        { id: 'all', label: t('categoryAll') },
        ...CATEGORIES.map((item) => ({ id: item.id, label: t(item.labelKey) })),
      ]

      const roleCountLabel = (item) => `${templateRoleCount(item)} ${t('rolesShort')}`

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
          { className: 'dsh-team-layout' },
          h(
            'aside',
            { className: 'dsh-team-side' },
            h(
              Card,
              { title: t('catalogLabel'), count: `${visibleTemplates.length}/${TASK_TEMPLATES.length}`, titleAttr: t('titleTemplate') },
              h('input', {
                className: 'dsh-team-search',
                type: 'search',
                value: search,
                placeholder: t('searchPlaceholder'),
                title: t('titleSearch'),
                'aria-label': t('searchLabel'),
                onChange: (event) => setSearch(event.target.value),
              }),
              h(
                'div',
                { className: 'dsh-team-categories', role: 'group', 'aria-label': t('catalogLabel') },
                ...categories.map((item) =>
                  h(
                    'button',
                    {
                      key: item.id,
                      type: 'button',
                      className:
                        category === item.id ? 'dsh-team-category is-active' : 'dsh-team-category',
                      title: t('titleCategory'),
                      'aria-pressed': category === item.id,
                      'data-category': item.id,
                      onClick: () => setCategory(item.id),
                    },
                    item.label,
                  ),
                ),
              ),
              visibleTemplates.length === 0
                ? h(
                    'div',
                    { className: 'dsh-team-empty' },
                    h('span', { className: 'dsh-team-empty-icon', 'aria-hidden': 'true' }, '🔍'),
                    h('p', { className: 'dsh-team-empty-text' }, t('searchEmpty')),
                  )
                : h(
                    'div',
                    { className: 'dsh-team-catalog' },
                    ...visibleTemplates.map((item) =>
                      h(
                        'button',
                        {
                          key: item.id,
                          type: 'button',
                          className: 'dsh-team-catalog-row',
                          'data-template': item.id,
                          title: t('titleTemplate'),
                          onClick: () => applyTemplate(item),
                        },
                        h('span', { className: 'dsh-team-catalog-icon', 'aria-hidden': 'true' }, item.icon),
                        h(
                          'span',
                          { className: 'dsh-team-catalog-text' },
                          h('span', { className: 'dsh-team-catalog-title' }, t(item.titleKey)),
                          h('span', { className: 'dsh-team-catalog-desc' }, t(item.descKey)),
                          h(
                            'span',
                            { className: 'dsh-team-catalog-meta' },
                            `${categoryLabelOf(item.category, t)} · ${roleCountLabel(item)}`,
                          ),
                        ),
                      ),
                    ),
                  ),
              h('p', { className: 'dsh-team-hint is-plain' }, t('catalogHint')),
            ),
            h(
              Card,
              { title: t('myTemplatesLabel'), count: userTemplates.length },
              h(
                'div',
                { className: 'dsh-team-row' },
                h(
                  'button',
                  {
                    type: 'button',
                    className: 'dsh-team-btn is-small',
                    title: t('titleExportTemplates'),
                    onClick: () => void exportUserTemplates(),
                  },
                  t('exportTemplates'),
                ),
                h(
                  'label',
                  { className: 'dsh-team-btn is-small dsh-team-import', title: t('titleImportTemplates') },
                  t('importTemplates'),
                  h('input', {
                    className: 'dsh-team-file',
                    type: 'file',
                    accept: '.json,application/json',
                    'aria-label': t('importTemplates'),
                    onChange: (event) => void importUserTemplates(event),
                  }),
                ),
              ),
              userTemplates.length === 0
                ? h('p', { className: 'dsh-team-hint is-plain' }, t('myTemplatesEmpty'))
                : h(
                    'div',
                    { className: 'dsh-team-user-list' },
                    ...userTemplates.map((entry) =>
                      h(UserTemplateRow, {
                        key: entry.id,
                        entry,
                        t,
                        onApply: applyUserTemplate,
                        pendingDelete: pendingDeleteId === entry.id,
                        onDelete: (item) => {
                          setPendingDeleteId(item.id)
                          notify(t('titleConfirmDeleteUserTemplate'))
                        },
                        onConfirmDelete: deleteUserTemplate,
                        onCancelDelete: () => {
                          setPendingDeleteId('')
                          notify('')
                        },
                      }),
                    ),
                  ),
            ),
          ),
          h(
            'div',
            { className: 'dsh-team-main' },
            h(
              Card,
              {
                title: t('rolesLabel'),
                count: `${chosen.length}/${ROLES.length}`,
                titleAttr: t('rolesHint'),
              },
              h('p', { className: 'dsh-team-hint is-plain' }, t('rolesHint')),
              h(
                'div',
                { className: 'dsh-team-roles' },
                ...ROLES.map((role) =>
                  h(RoleOption, { key: role.id, role, t, checked: roles[role.id] === true, onToggle: toggleRole }),
                ),
              ),
            ),
            h(
              Card,
              { title: t('planLabel'), titleAttr: t('titleDependencies') },
              h(
                'p',
                { className: 'dsh-team-hint is-plain' },
                plan.length === 0
                  ? t('planEmpty')
                  : plan.map((group) => t(group.stage.labelKey)).join(' → '),
              ),
              plan.length === 0
                ? null
                : h(
                    'div',
                    { className: 'dsh-team-plan' },
                    ...plan.map((group, index) =>
                      h(
                        'div',
                        { key: group.stage.id, className: 'dsh-team-plan-step', 'data-stage': group.stage.id },
                        h('span', { className: 'dsh-team-plan-num' }, String(index + 1)),
                        h(
                          'div',
                          { className: 'dsh-team-plan-body' },
                          h('span', { className: 'dsh-team-plan-stage' }, t(group.stage.labelKey)),
                          h(
                            'span',
                            { className: 'dsh-team-plan-roles' },
                            ...group.roles.map((role) =>
                              h('span', { key: role.id, className: 'dsh-team-plan-chip' }, t(role.labelKey)),
                            ),
                            group.roles.length > 1
                              ? h(
                                  'span',
                                  { className: 'dsh-team-plan-mode' },
                                  parallel ? t('planParallel') : t('planSequential'),
                                )
                              : null,
                          ),
                        ),
                      ),
                    ),
                  ),
              h('p', { className: 'dsh-team-hint', title: t('titleDependencies') }, t('planHint')),
            ),
            h(
              Card,
              { title: t('variablesLabel') },
              h(
                'div',
                { className: 'dsh-team-values' },
                ...VARIABLE_FIELDS.map((field) =>
                  h(
                    'label',
                    { key: field.id, className: 'dsh-team-value' },
                    h('span', { className: 'dsh-team-value-label' }, t(field.labelKey)),
                    h('input', {
                      className: 'dsh-team-input',
                      type: 'text',
                      value: values[field.id] ?? '',
                      placeholder: t(field.placeholderKey),
                      'aria-label': t(field.labelKey),
                      'data-variable': field.id,
                      onChange: (event) => setValue(field.id, event.target.value),
                    }),
                  ),
                ),
                h(
                  'span',
                  { className: 'dsh-team-value-date', title: t('dateLabel') },
                  h('span', { className: 'dsh-team-value-label' }, t('dateLabel')),
                  h('span', { className: 'dsh-team-value-date-text', 'data-variable': 'date' }, values.date),
                ),
              ),
              h('p', { className: 'dsh-team-hint is-plain' }, t('variablesHint')),
            ),
            h(
              Card,
              { title: t('taskLabel'), className: 'dsh-team-task' },
              h('p', { className: 'dsh-team-hint is-plain' }, t('taskHint')),
              h('textarea', {
                className: 'dsh-team-area',
                placeholder: t('taskPlaceholder'),
                title: t('taskHint'),
                'aria-label': t('taskLabel'),
                value: task,
                onChange: (event) => {
                  setTask(event.target.value)
                  setPendingClear(false)
                },
              }),
              h(
                'label',
                { className: 'dsh-team-check', title: t('titleParallel') },
                h('input', {
                  type: 'checkbox',
                  checked: parallel,
                  onChange: (event) => setParallel(event.target.checked),
                }),
                h('span', { className: 'dsh-team-check-text' }, t('parallelLabel')),
              ),
              h(
                'label',
                { className: 'dsh-team-value', title: t('titleName') },
                h('span', { className: 'dsh-team-value-label' }, t('nameLabel')),
                h('input', {
                  className: 'dsh-team-input',
                  type: 'text',
                  value: templateName,
                  placeholder: t('namePlaceholder'),
                  title: t('titleName'),
                  'aria-label': t('nameLabel'),
                  onChange: (event) => setTemplateName(event.target.value),
                }),
              ),
              h(
                'div',
                { className: 'dsh-team-row' },
                h(
                  'button',
                  { type: 'button', className: 'dsh-team-btn is-primary', title: t('titleBuild'), onClick: build },
                  t('build'),
                ),
                h(
                  'button',
                  { type: 'button', className: 'dsh-team-btn', title: t('titleCopy'), onClick: () => void copy() },
                  t('copy'),
                ),
                h(
                  'button',
                  { type: 'button', className: 'dsh-team-btn', title: t('titleExport'), onClick: () => void exportMarkdown() },
                  t('export'),
                ),
                h(
                  'button',
                  { type: 'button', className: 'dsh-team-btn', title: t('titleSaveTemplate'), onClick: saveTemplate },
                  t('saveTemplate'),
                ),
                h(
                  'button',
                  {
                    type: 'button',
                    className: 'dsh-team-btn is-danger',
                    title: pendingClear && hasTask ? t('titleConfirmClear') : t('titleClear'),
                    onClick: clear,
                  },
                  pendingClear && hasTask ? t('confirmClear') : t('clear'),
                ),
              ),
            ),
            h(
              Card,
              { title: t('previewLabel') },
              hasTask && previewLines !== null
                ? h(
                    'pre',
                    { className: 'dsh-team-pre' },
                    ...previewLines.flatMap((parts, index) => [...renderParts(parts, t, `line-${index}`), '\n']),
                  )
                : h('p', { className: 'dsh-team-hint is-plain' }, t('previewEmpty')),
              notice === ''
                ? null
                : h(
                    'span',
                    {
                      className: noticeKind === 'error' ? 'dsh-team-notice is-error' : 'dsh-team-notice',
                      role: noticeKind === 'error' ? 'alert' : 'status',
                      'aria-live': noticeKind === 'error' ? 'assertive' : 'polite',
                    },
                    notice,
                  ),
            ),
            h(
              Card,
              {
                title: t('checklistLabel'),
                count: `${progress.checked}/${progress.total}`,
                titleAttr: t('titleChecklist'),
              },
              h(
                'div',
                { className: 'dsh-team-row' },
                h(
                  'span',
                  { className: 'dsh-team-progress', title: t('titleChecklist') },
                  `${t('checklistProgress')}: ${progress.checked}/${progress.total}`,
                ),
                h(
                  'button',
                  {
                    type: 'button',
                    className: 'dsh-team-btn is-small',
                    title: t('checklistReset'),
                    onClick: resetChecklist,
                  },
                  t('checklistReset'),
                ),
              ),
              h(
                'div',
                { className: 'dsh-team-checklist' },
                ...CHECKLIST.map((item) =>
                  h(
                    'label',
                    { key: item.id, className: 'dsh-team-check', title: t('titleChecklist'), 'data-check': item.id },
                    h('input', {
                      type: 'checkbox',
                      checked: checklist[item.id] === true,
                      onChange: () => toggleCheck(item.id),
                    }),
                    h('span', { className: 'dsh-team-check-text' }, t(item.labelKey)),
                  ),
                ),
              ),
              h('p', { className: 'dsh-team-hint is-plain' }, t('checklistHint')),
            ),
            h(
              Card,
              { title: t('historyLabel'), count: history.length, titleAttr: t('titleHistory') },
              history.length === 0
                ? h(
                    'div',
                    { className: 'dsh-team-history-empty' },
                    h('span', { className: 'dsh-team-history-empty-icon', 'aria-hidden': 'true' }, '🕘'),
                    h('p', { className: 'dsh-team-history-empty-text' }, t('historyEmpty')),
                  )
                : h(
                    'div',
                    { className: 'dsh-team-board' },
                    ...groups.map((group) =>
                      h(HistoryColumn, {
                        key: group.status.id,
                        group,
                        t,
                        onRepeat: repeatEntry,
                        onAdvance: advanceEntry,
                      }),
                    ),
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
     * задания командой — тот же компонент, что и в карточке плагина.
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
    exports.TeamPage = TeamPage
    exports.buildRequest = buildRequest
    exports.buildRequestParts = buildRequestParts
    exports.buildMarkdown = buildMarkdown
    exports.composeRequest = composeRequest
    exports.renderTemplate = renderTemplate
    exports.textParts = textParts
    exports.buildPlan = buildPlan
    exports.normalizeRoles = normalizeRoles
    exports.selectedRoles = selectedRoles
    exports.todayIso = todayIso
    exports.placeholderValues = placeholderValues
    exports.buildHistoryEntry = buildHistoryEntry
    exports.advanceStatus = advanceStatus
    exports.historyGroups = historyGroups
    exports.normalizeStatus = normalizeStatus
    exports.readHistory = readHistory
    exports.writeHistory = writeHistory
    exports.addHistoryEntry = addHistoryEntry
    exports.userTemplateFromState = userTemplateFromState
    exports.serializeUserTemplates = serializeUserTemplates
    exports.parseUserTemplates = parseUserTemplates
    exports.mergeUserTemplates = mergeUserTemplates
    exports.readUserTemplates = readUserTemplates
    exports.writeUserTemplates = writeUserTemplates
    exports.readChecklist = readChecklist
    exports.writeChecklist = writeChecklist
    exports.normalizeChecklist = normalizeChecklist
    exports.toggleChecklist = toggleChecklist
    exports.checklistProgress = checklistProgress
    exports.filterTemplates = filterTemplates
    exports.categoryLabelOf = categoryLabelOf
    exports.formatClock = formatClock
    exports.STAGES = STAGES
    exports.ROLES = ROLES
    exports.CATEGORIES = CATEGORIES
    exports.CHECKLIST = CHECKLIST
    exports.STATUSES = STATUSES
    exports.TASK_TEMPLATES = TASK_TEMPLATES
    exports.TASK_PROMPTS = TASK_PROMPTS
    exports.CSS = CSS
    return module.exports
  },
})
