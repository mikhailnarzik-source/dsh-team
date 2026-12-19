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
    const ARCHIVE_KEY = 'dsh-team:history-archive'
    const ROLE_MODELS_KEY = 'dsh-team:role-models'
    const PRESETS_KEY = 'dsh-team:presets'
    const SETTINGS_KEY = 'dsh-team:settings'
    const HISTORY_LIMIT = 20
    const HISTORY_ARCHIVE_LIMIT = 20
    const PRESET_LIMIT = 20
    const PRESET_NAME_MAX = 80

    // Подсказки для полей provider/model: это только datalist, вводить можно
    // любое допустимое значение. Секреты сюда не попадают.
    const PROVIDER_HINTS = ['deepseek', 'openai', 'anthropic', 'google', 'openrouter']
    const MODEL_HINTS = ['deepseek-chat', 'deepseek-reasoner', 'gpt-4o', 'gpt-4o-mini', 'claude-sonnet-4', 'gemini-2.5-flash']
    const MODEL_FIELD_LIMITS = { provider: 80, model: 120 }
    const MODEL_FIELD_RE = /^[A-Za-z0-9][A-Za-z0-9._:/@+-]*$/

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
        'Pick a template, describe the task and send it to a session — the agent will run the helpers and bring back a summary.',
        'Выберите шаблон, опишите задачу и отправьте её в сессию — агент запустит помощников и пришлёт сводку.',
      ],
      tabsLabel: ['Team sections', 'Разделы «Команды»'],
      tabBuild: ['Build a request', 'Собрать задание'],
      tabRoles: ['Roles and order', 'Роли и порядок'],
      tabTemplates: ['My templates', 'Мои шаблоны'],
      tabHistory: ['History', 'История'],
      tabBuildHint: ['Pick a template, describe the task and send it to a session', 'Выбрать шаблон, описать задачу и отправить её в сессию'],
      tabRolesHint: ['Who helps and in what order the work goes', 'Кого позвать и в каком порядке идёт работа'],
      tabTemplatesHint: ['Save the current task or load your own templates', 'Сохранить текущее задание или загрузить свои шаблоны'],
      tabHistoryHint: ['Your notes about copied and sent tasks', 'Ваши отметки о скопированных и отправленных заданиях'],
      stepTemplate: ['1. Choose a template', '1. Выберите готовый шаблон'],
      stepTemplateHint: [
        'A template is a ready-made request. It fills the text and marks the needed roles and order. Pick a suitable one — or skip it and write your task below.',
        'Шаблон — это готовая заготовка задания. Он подставит текст, отметит нужные роли и порядок. Возьмите подходящий — или пропустите этот шаг и напишите задачу ниже.',
      ],
      templateChosen: ['Template: {name}', 'Шаблон: {name}'],
      dropTemplate: ['Remove template', 'Убрать шаблон'],
      titleDropTemplate: ['Clear the template choice — the task text stays', 'Сбросить выбор шаблона — текст задачи останется'],
      stepTask: ['2. Describe the task', '2. Опишите задачу'],
      stepValues: ['3. Fill in the values', '3. Заполните значения'],
      variablesNone: [
        'The text has no placeholders — there is nothing to fill in. You can type {workspace} or {file} straight into the task if needed.',
        'В тексте нет подстановок — заполнять нечего. При необходимости впишите {workspace} или {file} прямо в задачу.',
      ],
      valueMissing: ['Empty — {placeholder} stays in the request', 'Пусто — в задании останется {placeholder}'],
      stepTeam: ['4. Who to invite', '4. Кого позвать'],
      rolesSummaryHint: [
        'The template already marked the right helpers. You can add or remove roles and change the order on the “Roles and order” tab.',
        'Шаблон уже отметил подходящих помощников. Добавить или убрать роли и изменить порядок можно на вкладке «Роли и порядок».',
      ],
      editRoles: ['Edit roles and order', 'Изменить роли и порядок'],
      titleEditRoles: ['Open the “Roles and order” tab', 'Открыть вкладку «Роли и порядок»'],
      stepSend: ['5. Send to the team', '5. Отправьте команде'],
      sendToLabel: ['Which session to send to', 'В какую сессию отправить'],
      sendPlaceholder: ['Choose a session…', 'Выберите сессию…'],
      sendHint: [
        'The request goes as a message to the chosen session. The agent of that session will start the helpers and bring back a summary — the plugin itself does not launch them.',
        'Задание уйдёт сообщением в выбранную сессию. Агент этой сессии запустит помощников и пришлёт сводку — сам плагин помощников не запускает.',
      ],
      send: ['Send to session', 'Отправить в сессию'],
      sending: ['Sending…', 'Отправляю…'],
      titleSend: ['Send the ready request as a message to the chosen session', 'Отправить готовое задание сообщением в выбранную сессию'],
      needSession: ['Choose the session to send the request to first.', 'Сначала выберите сессию, в которую отправить задание.'],
      sendUnavailable: ['The session service is unavailable right now. Copy or export the request instead.', 'Сервис сессий сейчас недоступен. Скопируйте задание или скачайте его файлом.'],
      sendFailed: ['Could not send the request.', 'Не удалось отправить задание.'],
      sent: ['The request has been sent to the chosen session.', 'Задание отправлено в выбранную сессию.'],
      sentToBlock: ['Sent to session “{title}”', 'Отправлено в сессию «{title}»'],
      openSession: ['Open session', 'Открыть сессию'],
      titleOpenSession: ['Open this session in DSH', 'Открыть эту сессию в DSH'],
      openUnavailable: ['Could not open the session — the navigation service is unavailable.', 'Не удалось открыть сессию — сервис навигации недоступен.'],
      noSessions: ['No sessions available. Create a session in DSH and come back — or copy the request.', 'Нет доступных сессий. Создайте сессию в DSH и вернитесь сюда — или скопируйте задание.'],
      sendHookUnavailable: ['Session sending is not available in this window. Copy the request or export it as a file.', 'Отправка в сессию в этом окне недоступна. Скопируйте задание или выгрузите его файлом.'],
      sessionUntitled: ['Untitled session', 'Сессия без названия'],
      previewToggle: ['Show the ready request text', 'Показать готовый текст задания'],
      previewNote: [
        'This is what the agent will see. Filled values are highlighted; empty ones stay as {workspace}.',
        'Так задание увидит агент. Подставленные значения подсвечены, пустые остались как {workspace}.',
      ],
      rolesTabHint: [
        'Tick the helpers you need. A tick means the role goes into the request. The template already marked suitable roles — remove extras or add missing ones. Each card says what the role does and what it returns. The model profile (strong/fast) is a recommendation; provider and model are optional and go into the request text — the plugin does not switch the core model, and the agent passes them to the subagent tool.',
        'Отметьте нужных помощников. Галочка — роль попадёт в задание. Шаблон уже отметил подходящих — уберите лишних или добавьте недостающих. На каждой карточке написано, что роль делает и что вернёт. Профиль модели (сильная/быстрая), провайдер и модель — это рекомендация в тексте задания, а не переключение модели: плагин не переключает модель ядра, а агент передаёт provider/model инструменту subagent.',
      ],
      parallelHint: [
        'On — roles of one stage work at the same time (faster). Off — strictly one after another. Stages always go in order regardless.',
        'Включено — роли одного этапа работают одновременно (быстрее). Выключено — строго по очереди. На порядок этапов это не влияет: они всегда идут друг за другом.',
      ],
      backToBuild: ['Back to the request', 'Вернуться к заданию'],
      titleBackToBuild: ['Return to the “Build a request” tab', 'Вернуться на вкладку «Собрать задание»'],
      saveCurrentLabel: ['Save the current task as a template', 'Сохранить текущее задание как шаблон'],
      saveTemplateHint: ['The task text, chosen roles and order are saved. You will see the template in the list below.', 'Сохранятся текст задачи, выбранные роли и порядок. Шаблон появится в списке ниже.'],
      saveNeedsTask: ['There is no task yet. Describe it on the “Build a request” tab first.', 'Задачи пока нет. Сначала опишите её на вкладке «Собрать задание».'],
      myTemplatesIntro: ['Your templates are stored in this browser. Press ↗ to put a template into the task.', 'Ваши шаблоны хранятся в этом браузере. Нажмите ↗, чтобы подставить шаблон в задание.'],
      historyTabHint: [
        'This is your manual board. Copying adds the task to “Sent”; sending to a session adds it to “In progress”. The → and ✓ buttons move your mark — they are only for you. For entries with a session, a live chip shows whether that session is running now, according to this window’s session list; a running session moves a “Sent” entry to “In progress” but never to “Done”.',
        'Это ваша ручная доска. Копирование добавляет задание в «Отправлено», отправка в сессию — в «В работе». Кнопки → и ✓ двигают отметку — она только для вас. У записей с сессией живой чип показывает, выполняется ли она сейчас, по списку сессий этого окна; выполняющаяся сессия переводит «Отправлено» в «В работе», но никогда — в «Готово».',
      ],
      entrySession: ['Session: {title}', 'Сессия: {title}'],
      liveRunning: ['Running now', 'Сейчас в работе'],
      liveIdle: ['Not running now', 'Сейчас не выполняется'],
      liveUnknown: ['No progress data', 'Нет данных о ходе'],
      liveLabel: ['Live session status', 'Живой статус сессии'],
      liveHint: [
        'Taken from the session list of this window; the manual board mark is shown separately.',
        'По списку сессий этого окна; ручная отметка на доске показывается отдельно.',
      ],
      liveRunningCount: ['Running now: {count}', 'Сейчас в работе: {count}'],
      modelStrong: ['Strong model', 'Сильная модель'],
      modelFast: ['Fast model', 'Быстрая модель'],
      modelTierHint: [
        'Recommendation for the request text only: the plugin does not switch the model of a session. If model choice is unavailable, work on the current model and note it in the report.',
        'Рекомендация только для текста задания: плагин не переключает модель сессии. Если выбор модели недоступен, работайте на текущей модели и отметьте это в отчёте.',
      ],
      modelPlanNote: [
        'Role models: if a role has a concrete provider/model below, use it; otherwise for “Strong model” roles pick the most capable model available and for “Fast model” roles a fast, economical one. If model choice is unavailable, work on the current model and note it in the report.',
        'Модели ролей: если ниже для роли указаны конкретные provider/model, используй их; иначе для ролей «Сильная модель» выбирай самую мощную доступную модель, для «Быстрая модель» — быструю/экономную. Если выбор модели недоступен, работай на текущей модели и отметь это в отчёте.',
      ],
      modelAssignmentsLabel: ['Role models (provider / model)', 'Модели ролей (provider / model)'],
      modelUnset: ['not set', 'не задан'],
      modelProfileLabel: ['profile', 'профиль'],
      modelAssignmentNote: [
        'How to launch: use the subagent tool and pass the provider and model from the list above as its provider and model parameters. The plugin itself does not launch helpers or switch the core model. If a listed provider/model is unavailable or not set, work on the current model and note it in the report.',
        'Как запускать: вызывай инструмент subagent и передавай провайдера и модель из списка выше в его параметры provider и model. Сам плагин помощников не запускает и модель ядра не переключает. Если указанные provider/model не заданы или недоступны, работай на текущей модели и отметь это в отчёте.',
      ],
      roleProvider: ['Provider', 'Провайдер'],
      roleModel: ['Model', 'Модель'],
      roleProviderPlaceholder: ['for example: deepseek', 'например: deepseek'],
      roleModelPlaceholder: ['for example: deepseek-chat', 'например: deepseek-chat'],
      modelFieldHint: [
        'Optional. Empty — use the model profile recommendation. Letters, digits and . _ : / @ + - only; no spaces or secrets.',
        'Необязательно. Пусто — используется рекомендация профиля модели. Только латиница, цифры и . _ : / @ + -; без пробелов и секретов.',
      ],
      modelFieldInvalid: [
        'Only letters, digits and . _ : / @ + - are allowed; no spaces.',
        'Допустимы только латиница, цифры и . _ : / @ + -; без пробелов.',
      ],
      modelFieldLong: ['The value is too long.', 'Слишком длинное значение.'],
      planCardTitle: ['Plan and confirmation', 'План и подтверждение'],
      planSummaryEmpty: ['Describe the task — the plan summary will appear here.', 'Опишите задачу — здесь появится сводка плана.'],
      planSummaryTask: ['Task: {task}', 'Задача: {task}'],
      planSummaryOrder: ['Order: {order}', 'Порядок: {order}'],
      planSummaryMode: ['Within a stage: {mode}', 'Внутри этапа: {mode}'],
      planApprove: ['Confirm plan', 'Подтвердить план'],
      planApprovedButton: ['Plan confirmed', 'План подтверждён'],
      planApprovedShort: ['Confirmed', 'Подтверждён'],
      planPendingShort: ['Not confirmed', 'Не подтверждён'],
      planApproved: ['Plan confirmed — you can send the request. If you change the task, roles, template, values, checklist or models, confirm the plan again.', 'План подтверждён — задание можно отправлять. Если изменить задачу, роли, шаблон, значения, чек-лист или модели, план нужно подтвердить заново.'],
      planApprovedAt: ['Plan confirmed at {time}', 'План подтверждён в {time}'],
      planNotApproved: [
        'The plan is not confirmed yet. Press “Confirm plan”, then “Send to session” becomes available.',
        'План ещё не подтверждён. Нажмите «Подтвердить план» — после этого станет доступна кнопка «Отправить в сессию».',
      ],
      planNeedsTask: ['Describe the task first — then the plan can be confirmed.', 'Сначала опишите задачу — затем план можно подтвердить.'],
      approvalOffHint: [
        'Confirmation is turned off in the settings — the request can be sent right away.',
        'Подтверждение выключено в настройках — задание можно отправлять сразу.',
      ],
      askApproval: ['Ask for confirmation before sending', 'Спрашивать подтверждение перед отправкой'],
      askApprovalHint: [
        'On by default. Off — “Send to session” is available immediately, without the plan confirmation step.',
        'Включено по умолчанию. Выключено — «Отправить в сессию» доступна сразу, без шага подтверждения плана.',
      ],
      titleAskApproval: ['Save this setting in browser storage', 'Сохранить настройку в хранилище браузера'],
      titlePlanApprove: ['Confirm the plan so the request can be sent', 'Подтвердить план, чтобы задание можно было отправить'],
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
        'Nothing here yet. Save the current task as a template on this tab — it will appear here.',
        'Пока пусто. Сохраните текущее задание как шаблон на этой вкладке — он появится здесь.',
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
        'A tick means the helper takes part in the request. Each role says what it does and what it returns. Stages go in order; roles of one stage can run at the same time.',
        'Галочка — помощник участвует в задании. У каждой роли написано, что она делает и что вернёт. Этапы идут по порядку; роли одного этапа можно запустить одновременно.',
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
        'Write it like a normal message. The text is editable — the request is assembled from it.',
        'Пишите как обычное сообщение. Текст можно править — из него собирается задание.',
      ],
      nameLabel: ['Template name', 'Название шаблона'],
      namePlaceholder: ['For example: Sync review', 'Например: Ревью синхронизации'],
      saveTemplate: ['Save template', 'Сохранить шаблон'],
      templateSaved: ['Template saved to My templates.', 'Шаблон сохранён в «Мои шаблоны».'],
      needTask: ['Add a task description first.', 'Сначала опишите задачу.'],
      variablesLabel: ['Values to substitute', 'Значения для подстановки'],
      variablesHint: [
        'Fill in the values used by the text. An empty field stays in the request as {workspace} — you can finish it later.',
        'Заполните значения, которые использует текст. Пустое поле останется в задании как {workspace} — его можно дописать позже.',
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
        'Tick what the team must check and describe in its final report. The marks go into the request and the export. It is a request, not an automatic check.',
        'Отметьте, что команда должна проверить и описать в итоговом отчёте. Отметки попадут в текст задания и в экспорт. Это просьба, а не автоматическая проверка.',
      ],
      checklistProgress: ['Done', 'Готово'],
      checklistReset: ['Reset marks', 'Сбросить отметки'],
      historyLabel: ['History board', 'История'],
      historyEmpty: ['Copied and sent requests will appear here.', 'Скопированные и отправленные задания появятся здесь.'],
      statusSent: ['Sent', 'Отправлено'],
      statusWork: ['In progress', 'В работе'],
      statusDone: ['Done', 'Готово'],
      advanceWork: ['Start', 'В работу'],
      advanceDone: ['Finish', 'Готово'],
      repeat: ['Repeat', 'Повторить'],
      historyRepeatTitle: ['Restore the task from history into the fields', 'Вернуть задание из истории в поля'],
      historyAdvanced: ['Stage updated.', 'Статус обновлён.'],
      archiveToggle: ['Show archive ({count})', 'Показать архив ({count})'],
      archiveToggleHint: [
        'Turn on to archive board entries and see the archive. Archived entries are hidden from the board and can be restored.',
        'Включите, чтобы архивировать записи доски и увидеть архив. Архивные записи скрыты с доски, их можно восстановить.',
      ],
      archiveLabel: ['Archive', 'Архив'],
      archiveEmpty: ['The archive is empty.', 'Архив пуст.'],
      archiveHint: [
        'The board keeps 20 entries and the archive keeps 20 more. Old entries are dropped first.',
        'На доске хранится 20 записей и ещё 20 — в архиве. Первыми удаляются самые старые.',
      ],
      archiveAction: ['Archive', 'В архив'],
      titleArchive: ['Hide from the board and move to the archive', 'Скрыть с доски и перенести в архив'],
      archiveRestore: ['Restore', 'Восстановить'],
      titleArchiveRestore: ['Return the entry to the board', 'Вернуть запись на доску'],
      archiveDone: ['Entry moved to the archive.', 'Запись перенесена в архив.'],
      archiveRestored: ['Entry restored to the board.', 'Запись возвращена на доску.'],
      presetsLabel: ['Team presets', 'Пресеты команды'],
      presetsHint: [
        'A preset saves the selected roles, the order mode (in parallel or one by one) and the provider/model of every role. It does not save the task text — use My templates for that.',
        'Пресет сохраняет выбранные роли, режим порядка (параллельно или по очереди) и провайдера/модель каждой роли. Текст задачи он не сохраняет — для этого есть «Мои шаблоны».',
      ],
      presetNameLabel: ['Preset name', 'Название пресета'],
      presetNamePlaceholder: ['For example: Review team', 'Например: Команда ревью'],
      savePreset: ['Save preset', 'Сохранить пресет'],
      presetSaved: ['Preset saved.', 'Пресет сохранён.'],
      presetLoaded: ['Preset loaded into the form.', 'Пресет загружен в форму.'],
      presetDeleted: ['Preset deleted.', 'Пресет удалён.'],
      presetRenamed: ['Preset renamed.', 'Пресет переименован.'],
      presetNameNeeded: ['Enter a preset name.', 'Введите название пресета.'],
      presetsEmpty: [
        'No presets yet. Set up roles, order and models — then save the preset here.',
        'Пресетов пока нет. Настройте роли, порядок и модели — затем сохраните пресет здесь.',
      ],
      presetRolesCount: ['{count} roles', '{count} ролей'],
      presetModelsCount: ['models: {count}', 'моделей: {count}'],
      presetLoad: ['Load', 'Загрузить'],
      presetRename: ['Rename', 'Переименовать'],
      presetSaveName: ['Save', 'Сохранить'],
      presetDeleteConfirm: ['Delete?', 'Удалить?'],
      titlePresetLoad: ['Load this preset into roles, order and models', 'Загрузить пресет в роли, порядок и модели'],
      titlePresetRename: ['Rename this preset', 'Переименовать пресет'],
      titlePresetDelete: ['Delete this preset from browser storage', 'Удалить пресет из хранилища браузера'],
      titlePresetConfirmDelete: ['Confirm deletion of this preset', 'Подтвердите удаление пресета'],
      titleCancelRename: ['Cancel renaming', 'Отменить переименование'],
      titlePresetName: ['The name of the preset in Team presets', 'Название пресета в «Пресетах команды»'],
      titleSavePreset: ['Save the current roles, order and models as a preset', 'Сохранить текущие роли, порядок и модели как пресет'],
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
      parallelLabel: ['Run roles of one stage at the same time', 'Одновременно запускать роли одного этапа'],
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
      { id: 'researcher', icon: '🔎', stage: 'analyze', modelTier: 'strong', labelKey: 'roleResearcher', doesKey: 'roleResearcherDoes', returnsKey: 'roleResearcherReturns' },
      { id: 'analyst', icon: '🧠', stage: 'analyze', modelTier: 'strong', labelKey: 'roleAnalyst', doesKey: 'roleAnalystDoes', returnsKey: 'roleAnalystReturns' },
      { id: 'data', icon: '🗄️', stage: 'analyze', modelTier: 'fast', labelKey: 'roleData', doesKey: 'roleDataDoes', returnsKey: 'roleDataReturns' },
      { id: 'designer', icon: '📐', stage: 'design', modelTier: 'strong', labelKey: 'roleDesigner', doesKey: 'roleDesignerDoes', returnsKey: 'roleDesignerReturns' },
      { id: 'doer', icon: '🛠️', stage: 'implement', modelTier: 'fast', labelKey: 'roleDoer', doesKey: 'roleDoerDoes', returnsKey: 'roleDoerReturns' },
      { id: 'tester', icon: '🧪', stage: 'verify', modelTier: 'fast', labelKey: 'roleTester', doesKey: 'roleTesterDoes', returnsKey: 'roleTesterReturns' },
      { id: 'checker', icon: '✅', stage: 'verify', modelTier: 'strong', labelKey: 'roleChecker', doesKey: 'roleCheckerDoes', returnsKey: 'roleCheckerReturns' },
      { id: 'security', icon: '🛡️', stage: 'verify', modelTier: 'strong', labelKey: 'roleSecurity', doesKey: 'roleSecurityDoes', returnsKey: 'roleSecurityReturns' },
      { id: 'writer', icon: '📝', stage: 'deliver', modelTier: 'fast', labelKey: 'roleWriter', doesKey: 'roleWriterDoes', returnsKey: 'roleWriterReturns' },
      { id: 'release', icon: '📦', stage: 'deliver', modelTier: 'fast', labelKey: 'roleRelease', doesKey: 'roleReleaseDoes', returnsKey: 'roleReleaseReturns' },
      { id: 'integrator', icon: '🧩', stage: 'summary', modelTier: 'strong', labelKey: 'roleIntegrator', doesKey: 'roleIntegratorDoes', returnsKey: 'roleIntegratorReturns' },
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

    /** Вкладки страницы: сборка задания, роли, свои шаблоны и история. */
    const TABS = [
      { id: 'build', labelKey: 'tabBuild', hintKey: 'tabBuildHint' },
      { id: 'roles', labelKey: 'tabRoles', hintKey: 'tabRolesHint' },
      { id: 'templates', labelKey: 'tabTemplates', hintKey: 'tabTemplatesHint' },
      { id: 'history', labelKey: 'tabHistory', hintKey: 'tabHistoryHint' },
    ]
    const TAB_IDS = TABS.map((tab) => tab.id)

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

    /** Контекст плагина: через него доступны необязательные сервисы DSH. */
    let teamContext = null
    /** Привязанный переводчик хоста: запасной вариант для незнакомых ключей. */
    let hostTranslate = (key) => key

    /** Активный словарь этого модуля: ru для русского, иначе en. */
    function ownDictionary() {
      let active = ''
      try {
        const snapshot = teamContext?.locale?.getLocale?.()
        active = String(snapshot?.active ?? '')
      } catch {
        // без сервиса локали считаем язык русским
      }
      return active.toLowerCase().startsWith('ru') ? ru : (active === '' ? ru : en)
    }

    /**
     * Свой словарь важнее зарегистрированного в хосте: после горячей замены
     * модуля старый словарь может не знать новых ключей, и страница показала бы
     * голые имена вместо текста. Незнакомые ключи добираем у хоста.
     */
    let translate = (key) => {
      const own = ownDictionary()[key]
      if (typeof own === 'string') return own
      return typeof hostTranslate === 'function' ? hostTranslate(key) : key
    }

    /** Необязательный клиентский сервис DSH: его отсутствие не ломает страницу. */
    function teamService(name) {
      if (teamContext === null || teamContext === undefined) return undefined
      try {
        if (typeof teamContext.get === 'function') {
          const service = teamContext.get(name)
          if (service !== undefined && service !== null) return service
        }
        return teamContext[name]
      } catch {
        return undefined
      }
    }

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

    /** Какие подстановки реально встречаются в тексте задания. */
    function usedPlaceholders(text) {
      const ids = new Set()
      String(text ?? '').replace(PLACEHOLDER_RE, (match, key) => {
        ids.add(key)
        return match
      })
      return ids
    }

    /** Подставить значения в короткую подпись интерфейса (без плейсхолдеров задания). */
    function formatText(template, vars = {}) {
      let out = String(template ?? '')
      for (const [key, value] of Object.entries(vars)) out = out.split(`{${key}}`).join(String(value ?? ''))
      return out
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

    /* --- Провайдер и модель роли: настройка, а не секрет ---------------- */

    /** Пустая настройка моделей для всех ролей. */
    function emptyRoleModels() {
      const result = {}
      for (const role of ROLES) result[role.id] = { provider: '', model: '' }
      return result
    }

    /** Нормализовать одно поле provider/model: trim и проверка допустимых символов. */
    function normalizeModelValue(value, kind = 'model') {
      if (typeof value !== 'string') return ''
      const text = value.trim()
      const limit = kind === 'provider' ? MODEL_FIELD_LIMITS.provider : MODEL_FIELD_LIMITS.model
      if (text === '' || text.length > limit) return ''
      return MODEL_FIELD_RE.test(text) ? text : ''
    }

    /** Текст ошибки поля provider/model: '' — допустимо или пусто. */
    function modelFieldError(value, kind = 'model') {
      if (typeof value !== 'string' || value.trim() === '') return ''
      const text = value.trim()
      const limit = kind === 'provider' ? MODEL_FIELD_LIMITS.provider : MODEL_FIELD_LIMITS.model
      if (text.length > limit) return 'modelFieldLong'
      if (!MODEL_FIELD_RE.test(text)) return 'modelFieldInvalid'
      return ''
    }

    /** Настройка моделей по всем ролям: {roleId: {provider, model}}. */
    function normalizeRoleModels(input) {
      const source = input !== null && typeof input === 'object' && !Array.isArray(input) ? input : {}
      const result = emptyRoleModels()
      for (const role of ROLES) {
        const entry = source[role.id]
        if (entry === null || typeof entry !== 'object') continue
        result[role.id] = {
          provider: normalizeModelValue(entry.provider, 'provider'),
          model: normalizeModelValue(entry.model, 'model'),
        }
      }
      return result
    }

    /**
     * Сырые значения для состояния формы (initial/стенд): без валидации,
     * чтобы только что набранный, но ещё неверный текст не исчезал из поля.
     * В localStorage и в задание попадает только normalizeRoleModels.
     */
    function rawRoleModels(input) {
      const source = input !== null && typeof input === 'object' && !Array.isArray(input) ? input : {}
      const result = emptyRoleModels()
      for (const role of ROLES) {
        const entry = source[role.id]
        if (entry === null || typeof entry !== 'object') continue
        result[role.id] = {
          provider: typeof entry.provider === 'string' ? entry.provider : '',
          model: typeof entry.model === 'string' ? entry.model : '',
        }
      }
      return result
    }

    /** Компактная запись для localStorage/истории: только заполненные роли; null — пусто. */
    function compactRoleModels(input) {
      const all = normalizeRoleModels(input)
      const result = {}
      for (const role of ROLES) {
        const entry = all[role.id]
        if (entry.provider !== '' || entry.model !== '') result[role.id] = { provider: entry.provider, model: entry.model }
      }
      return Object.keys(result).length === 0 ? null : result
    }

    /** Строка «Исполнитель — provider: deepseek, model: deepseek-chat (профиль: …)». */
    function roleModelLine(role, input, t) {
      const all = normalizeRoleModels(input)
      const entry = all[role.id]
      const provider = entry.provider === '' ? t('modelUnset') : entry.provider
      const model = entry.model === '' ? t('modelUnset') : entry.model
      return `${t(role.labelKey)} — provider: ${provider}, model: ${model} (${t('modelProfileLabel')}: ${t(modelTierKey(role.modelTier))})`
    }

    function readRoleModels() {
      return normalizeRoleModels(readJson(ROLE_MODELS_KEY, {}))
    }

    function writeRoleModels(models) {
      return writeJson(ROLE_MODELS_KEY, compactRoleModels(models) ?? {})
    }

    /* --- Настройка подтверждения плана ---------------------------------- */

    function readSettings() {
      const parsed = readJson(SETTINGS_KEY, {})
      const source = parsed !== null && typeof parsed === 'object' ? parsed : {}
      return { requireApproval: source.requireApproval !== false }
    }

    function writeSettings(input) {
      const source = input !== null && typeof input === 'object' ? input : {}
      return writeJson(SETTINGS_KEY, { requireApproval: source.requireApproval !== false })
    }

    /**
     * Отпечаток плана: всё, что влияет на отправляемое задание. Подтверждение
     * действительно только для того же отпечатка; изменение любого поля
     * сбрасывает его (и в UI, и при сравнении).
     */
    function planSignature({ task, roles, parallel = true, checklist = {}, values = {}, templateId = '', roleModels } = {}) {
      const flags = normalizeRoles(roles)
      const marks = normalizeChecklist(checklist)
      const source = values !== null && typeof values === 'object' ? values : {}
      const models = compactRoleModels(roleModels) ?? {}
      return JSON.stringify({
        task: String(task ?? '').trim(),
        roles: ROLES.map((role) => flags[role.id] === true),
        parallel: parallel !== false,
        checklist: CHECKLIST.map((item) => marks[item.id] === true),
        values: VARIABLE_IDS.filter((id) => id !== 'date').map((id) => String(source[id] ?? '')),
        date: String(source.date ?? ''),
        templateId: String(templateId ?? ''),
        models: ROLES.map((role) => (models[role.id] === undefined ? null : [models[role.id].provider, models[role.id].model])),
      })
    }

    /** Одна строка: массив частей {text, kind}. */
    function joinParts(parts) {
      return parts.map((part) => (typeof part === 'string' ? part : part.text)).join('')
    }

    /**
     * Собрать готовое задание по частям, чтобы предпросмотр подсветил
     * подставленные значения. Возвращает массив строк, строка — массив частей.
     */
    function composeRequest({ task, roles, parallel = true, checklist = {}, values = {}, roleModels } = {}) {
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
          const roleNames = group.roles.map((role) => roleWithTier(role, t))
          let detail
          if (roleNames.length === 1) detail = roleNames[0]
          else if (parallel) detail = `${t('planParallel')}: ${roleNames.join(', ')}`
          else detail = `${t('planSequential')}: ${roleNames.join(' → ')}`
          lines.push(plain(`${index + 1}. ${t(group.stage.labelKey)} — ${detail}`))
        })
        if (chosen.length > 0) lines.push(plain(t('modelPlanNote')))
      }
      lines.push(plain(''))

      if (chosen.length > 0) {
        lines.push(plain(`${t('modelAssignmentsLabel')}:`))
        for (const role of chosen) lines.push(plain(`- ${roleModelLine(role, roleModels, t)}`))
        lines.push(plain(t('modelAssignmentNote')))
        lines.push(plain(''))
      }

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
    function buildMarkdown({ task, roles, checklist = {}, values = {}, roleModels } = {}) {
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
          const roleNames = group.roles.map((role) => roleWithTier(role, t))
          lines.push(`${index + 1}. **${t(group.stage.labelKey)}** — ${roleNames.join(', ')}`)
        })
      }
      if (chosen.length > 0) {
        lines.push('')
        lines.push(t('modelPlanNote'))
      }
      lines.push('')
      if (chosen.length > 0) {
        lines.push(`## ${t('modelAssignmentsLabel')}`)
        for (const role of chosen) lines.push(`- ${roleModelLine(role, roleModels, t)}`)
        lines.push('')
        lines.push(t('modelAssignmentNote'))
        lines.push('')
      }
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

    /** Запись истории: текст, роли, порядок, статус, время и (если отправлено) сессия. */
    function buildHistoryEntry({ task, roles, parallel = true, status = 'sent', sessionId = '', sessionTitle = '', roleModels, approvedAt = '' } = {}) {
      const entry = {
        task: String(task ?? ''),
        roles: normalizeRoles(roles),
        parallel: Boolean(parallel),
        status: normalizeStatus(status),
        at: new Date().toISOString(),
      }
      if (String(sessionId ?? '') !== '') entry.sessionId = String(sessionId)
      if (String(sessionTitle ?? '') !== '') entry.sessionTitle = String(sessionTitle)
      if (String(approvedAt ?? '') !== '') entry.approvedAt = String(approvedAt)
      const models = compactRoleModels(roleModels)
      if (models !== null) entry.roleModels = models
      return entry
    }

    /** Нормализовать одну сохранённую запись истории (общую для доски и архива). */
    function normalizeStoredHistoryEntry(entry) {
      const copy = {
        task: entry.task,
        roles: normalizeRoles(entry.roles),
        parallel: entry.parallel !== false,
        status: normalizeStatus(entry.status),
        at: typeof entry.at === 'string' ? entry.at : new Date().toISOString(),
      }
      if (typeof entry.sessionId === 'string' && entry.sessionId !== '') copy.sessionId = entry.sessionId
      if (typeof entry.sessionTitle === 'string' && entry.sessionTitle !== '') copy.sessionTitle = entry.sessionTitle
      if (typeof entry.approvedAt === 'string' && entry.approvedAt !== '') copy.approvedAt = entry.approvedAt
      const models = compactRoleModels(entry.roleModels)
      if (models !== null) copy.roleModels = models
      return copy
    }

    function readHistory() {
      const parsed = readJson(HISTORY_KEY, [])
      if (!Array.isArray(parsed)) return []
      return parsed
        .filter((entry) => entry !== null && typeof entry === 'object' && typeof entry.task === 'string')
        .map(normalizeStoredHistoryEntry)
        .slice(0, HISTORY_LIMIT)
    }

    function writeHistory(entries) {
      return writeJson(HISTORY_KEY, entries.slice(0, HISTORY_LIMIT))
    }

    function addHistoryEntry(entries, entry) {
      return [entry, ...entries.filter((item) => item.task !== entry.task)].slice(0, HISTORY_LIMIT)
    }

    /** Архив истории: отдельный ключ и отдельный лимит, доска его не видит. */
    function readHistoryArchive() {
      const parsed = readJson(ARCHIVE_KEY, [])
      if (!Array.isArray(parsed)) return []
      return parsed
        .filter((entry) => entry !== null && typeof entry === 'object' && typeof entry.task === 'string')
        .map((entry) => {
          const copy = normalizeStoredHistoryEntry(entry)
          if (typeof entry.archivedAt === 'string' && entry.archivedAt !== '') copy.archivedAt = entry.archivedAt
          return copy
        })
        .slice(0, HISTORY_ARCHIVE_LIMIT)
    }

    function writeHistoryArchive(entries) {
      return writeJson(ARCHIVE_KEY, entries.slice(0, HISTORY_ARCHIVE_LIMIT))
    }

    /** Перенести запись с доски в архив. Возвращает {entries, archive}. */
    function moveToArchive(entries, archive, entry) {
      if (!Array.isArray(entries) || !Array.isArray(archive) || entry === null || typeof entry !== 'object') {
        return { entries, archive }
      }
      const rest = entries.filter((item) => item !== entry)
      if (rest.length === entries.length) return { entries, archive }
      const archived = { ...entry, archivedAt: new Date().toISOString() }
      const nextArchive = [archived, ...archive.filter((item) => !(item.task === entry.task && item.at === entry.at))]
        .slice(0, HISTORY_ARCHIVE_LIMIT)
      return { entries: rest, archive: nextArchive }
    }

    /** Вернуть запись из архива на доску с прежним статусом и подтверждением. */
    function restoreFromArchive(entries, archive, entry) {
      if (!Array.isArray(entries) || !Array.isArray(archive) || entry === null || typeof entry !== 'object') {
        return { entries, archive }
      }
      const rest = archive.filter((item) => item !== entry)
      if (rest.length === archive.length) return { entries, archive }
      const { archivedAt: _archivedAt, ...copy } = entry
      return { entries: addHistoryEntry(entries, copy), archive: rest }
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

    /** Ключ подписи профиля модели роли: strong → «Сильная модель», иначе быстрая. */
    function modelTierKey(tier) {
      return tier === 'strong' ? 'modelStrong' : 'modelFast'
    }

    /** Подпись роли с рекомендацией модели: «Исследователь (Сильная модель)». */
    function roleWithTier(role, t) {
      return `${t(role.labelKey)} (${t(modelTierKey(role.modelTier))})`
    }

    /**
     * Живое состояние записи истории по списку сессий этого окна.
     * null — у записи нет sessionId (живой статус не показывается);
     * 'running' — сессия выполняется; 'idle' — агент доступен и не выполняется;
     * 'unknown' — сессии нет в списке или о ней нет данных о ходе.
     */
    function liveStatus(sessionList, sessionId) {
      if (typeof sessionId !== 'string' || sessionId === '') return null
      const byId = sessionList !== null && typeof sessionList === 'object' ? sessionList.byId : null
      if (byId === null || typeof byId !== 'object') return 'unknown'
      if (!Object.prototype.hasOwnProperty.call(byId, sessionId)) return 'unknown'
      const row = byId[sessionId]
      if (row === null || typeof row !== 'object') return 'unknown'
      if (row.running === true) return 'running'
      if (row.running === false && row.agentAvailable === true) return 'idle'
      return 'unknown'
    }

    /**
     * Авто-переход sent → work для записей с sessionId, чья сессия сейчас
     * выполняется. Возвращает тот же массив, если менять нечего (эффект не
     * зацикливается); done и записи без сессии не трогает. В done не переводит.
     */
    function promoteRunningHistory(entries, sessionList) {
      if (!Array.isArray(entries)) return entries
      if (sessionList === null || sessionList === undefined) return entries
      let changed = false
      const next = entries.map((entry) => {
        if (entry === null || typeof entry !== 'object') return entry
        if (normalizeStatus(entry.status) !== 'sent') return entry
        if (liveStatus(sessionList, entry.sessionId) !== 'running') return entry
        changed = true
        return { ...entry, status: 'work' }
      })
      return changed ? next : entries
    }

    /** Сколько записей истории сейчас выполняются (для счётчика). */
    function countRunning(entries, sessionList) {
      if (!Array.isArray(entries)) return 0
      return entries.filter((entry) => entry !== null && typeof entry === 'object' && liveStatus(sessionList, entry.sessionId) === 'running').length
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

    /* --- Пресеты команды: роли + порядок + модели ------------------------ */

    /** Нормализовать название пресета: пробелы схлопнуть, длина ограничена. */
    function normalizePresetName(value) {
      return String(value ?? '').replace(/\s+/g, ' ').trim().slice(0, PRESET_NAME_MAX)
    }

    function normalizePresets(input) {
      if (!Array.isArray(input)) return []
      return input
        .filter((entry) => entry !== null && typeof entry === 'object')
        .map((entry, index) => ({
          id: typeof entry.id === 'string' && entry.id !== '' ? entry.id : `preset-${index}`,
          name: normalizePresetName(entry.name) || `#${index + 1}`,
          roles: normalizeRoles(entry.roles),
          parallel: entry.parallel !== false,
          roleModels: normalizeRoleModels(entry.roleModels),
          at: typeof entry.at === 'string' ? entry.at : '',
        }))
        .slice(0, PRESET_LIMIT)
    }

    function readPresets() {
      return normalizePresets(readJson(PRESETS_KEY, []))
    }

    function writePresets(entries) {
      return writeJson(
        PRESETS_KEY,
        normalizePresets(entries)
          .slice(0, PRESET_LIMIT)
          .map((entry) => ({ ...entry, roleModels: compactRoleModels(entry.roleModels) ?? {} })),
      )
    }

    /** Пресет из текущего состояния: роли, порядок и модели. */
    function presetFromState({ name, roles, parallel = true, roleModels } = {}) {
      return {
        id: `preset-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
        name: normalizePresetName(name),
        roles: normalizeRoles(roles),
        parallel: Boolean(parallel),
        roleModels: normalizeRoleModels(roleModels),
        at: new Date().toISOString(),
      }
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
.dsh-team-role-head{display:flex;align-items:center;gap:8px;flex-wrap:wrap;min-width:0}
.dsh-team-role-check{flex:0 0 auto;width:16px;height:16px;margin:0;accent-color:var(--dsw-alias-brand-primary);cursor:pointer}
.dsh-team-role-icon{flex:0 0 auto;font-size:14px;line-height:1}
.dsh-team-role-name{margin:0;min-width:0;font-size:13px;font-weight:600;line-height:18px;overflow-wrap:normal;word-break:normal}
.dsh-team-role-stage{margin-left:auto;flex:0 0 auto;display:inline-flex;align-items:center;height:22px;padding:0 8px;border-radius:8px;border:1px solid var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-layer-1);font-size:10.5px;font-weight:600;line-height:1;color:var(--dsw-alias-label-secondary);white-space:nowrap}
.dsh-team-role-tier{flex:0 0 auto;display:inline-flex;align-items:center;height:20px;padding:0 7px;border-radius:7px;border:1px solid var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-layer-1);font-size:10px;font-weight:600;line-height:1;color:var(--dsw-alias-label-secondary);white-space:nowrap;cursor:help}
.dsh-team-role-tier.is-strong{color:var(--dsw-alias-brand-primary);border-color:color-mix(in srgb, var(--dsw-alias-brand-primary) 38%, transparent);background:color-mix(in srgb, var(--dsw-alias-brand-primary) 10%, transparent)}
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
.dsh-team-notice{position:sticky;top:0;z-index:5;box-sizing:border-box;padding:8px 12px;border-radius:10px;border:1px solid var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-base);font-size:12.5px;line-height:18px;color:var(--dsw-alias-label-secondary);text-align:justify;hyphens:auto;text-justify:inter-word;overflow-wrap:anywhere;box-shadow:0 10px 24px -18px color-mix(in srgb, var(--dsw-alias-label-primary) 45%, transparent)}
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
/* Вкладки и новый поток сборки */
.dsh-team-tabs{display:flex;align-items:center;gap:6px;flex-wrap:wrap;min-width:0;border-bottom:1px solid var(--dsw-alias-border-l1);padding-bottom:10px}
.dsh-team-tab{box-sizing:border-box;display:inline-flex;align-items:center;justify-content:center;height:34px;padding:0 14px;border-radius:10px;border:1px solid transparent;background:transparent;color:var(--dsw-alias-label-secondary);font:inherit;font-size:12.5px;font-weight:600;line-height:1;white-space:nowrap;cursor:pointer;transition:background-color .12s ease,border-color .12s ease,color .12s ease}
.dsh-team-tab:hover{background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-primary)}
.dsh-team-tab.is-active{border-color:color-mix(in srgb, var(--dsw-alias-brand-primary) 48%, transparent);background:color-mix(in srgb, var(--dsw-alias-brand-primary) 16%, transparent);color:var(--dsw-alias-brand-primary)}
.dsh-team-tab:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:2px}
.dsh-team-panel{display:flex;flex-direction:column;gap:16px;min-width:0;min-height:0}
.dsh-team-templates{display:grid;grid-template-columns:repeat(auto-fit, minmax(min(100%, 224px), 1fr));gap:10px;min-width:0}
.dsh-team-template{box-sizing:border-box;display:flex;flex-direction:column;gap:6px;min-width:0;width:100%;padding:11px 12px;border-radius:12px;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary);font:inherit;text-align:left;cursor:pointer;transition:border-color .12s ease,background-color .12s ease}
.dsh-team-template:hover{border-color:var(--dsw-alias-border-l3);background:var(--dsw-alias-interactive-bg-hover)}
.dsh-team-template:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:-1px}
.dsh-team-template.is-active{border-color:color-mix(in srgb, var(--dsw-alias-brand-primary) 55%, transparent);background:color-mix(in srgb, var(--dsw-alias-brand-primary) 9%, transparent)}
.dsh-team-template-head{display:flex;align-items:center;gap:8px;min-width:0}
.dsh-team-template-icon{flex:0 0 auto;display:inline-flex;align-items:center;justify-content:center;width:28px;height:28px;border-radius:9px;font-size:14px;line-height:1;background:color-mix(in srgb, var(--dsw-alias-brand-primary) 13%, transparent);border:1px solid color-mix(in srgb, var(--dsw-alias-brand-primary) 28%, transparent)}
.dsh-team-template-title{margin:0;min-width:0;font-size:12.5px;font-weight:600;line-height:17px;overflow-wrap:break-word;hyphens:auto}
.dsh-team-template-desc{margin:0;font-size:11.5px;line-height:15px;color:var(--dsw-alias-label-secondary);overflow-wrap:anywhere;text-align:justify;hyphens:auto;text-justify:inter-word}
.dsh-team-template-meta{font-size:11px;line-height:15px;color:var(--dsw-alias-label-secondary);font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.dsh-team-chosen{display:flex;align-items:center;gap:8px;flex-wrap:wrap;min-width:0;padding:8px 10px;border-radius:10px;border:1px solid color-mix(in srgb, var(--dsw-alias-brand-primary) 32%, transparent);background:color-mix(in srgb, var(--dsw-alias-brand-primary) 8%, transparent);font-size:12px;line-height:17px}
.dsh-team-chosen-text{flex:1 1 auto;min-width:0;font-weight:600}
.dsh-team-role-summary{display:flex;align-items:center;gap:6px;flex-wrap:wrap;min-width:0}
.dsh-team-role-chip{display:inline-flex;align-items:center;gap:5px;height:26px;padding:0 9px;border-radius:8px;border:1px solid var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-layer-1);font-size:11.5px;font-weight:600;line-height:1;white-space:nowrap}
.dsh-team-value-missing{font-size:11px;line-height:15px;color:var(--dsw-alias-label-secondary)}
.dsh-team-row-end{justify-content:flex-end}
.dsh-team-details{min-width:0;padding:0}
.dsh-team-details-summary{cursor:pointer;font-size:12.5px;font-weight:600;line-height:20px;color:var(--dsw-alias-label-primary)}
.dsh-team-details-summary:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:2px}
.dsh-team-details[open] .dsh-team-details-summary{margin-bottom:8px}
.dsh-team-sent{display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:9px 10px;border-radius:10px;border:1px solid color-mix(in srgb, var(--dsw-alias-state-success-primary) 45%, transparent);background:color-mix(in srgb, var(--dsw-alias-state-success-primary) 10%, transparent);font-size:12px;line-height:17px}
.dsh-team-sent-text{flex:1 1 180px;min-width:0;font-weight:600}
.dsh-team-board-session{margin:0;font-size:11px;line-height:15px;color:var(--dsw-alias-label-secondary);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dsh-team-board-live{align-self:flex-start;display:inline-flex;align-items:center;gap:5px;max-width:100%;padding:2px 7px;border-radius:7px;border:1px solid var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-layer-2);font-size:10.5px;font-weight:600;line-height:14px;color:var(--dsw-alias-label-secondary)}
.dsh-team-board-live-dot{flex:0 0 auto;width:6px;height:6px;border-radius:50%;background:currentColor}
.dsh-team-board-live.is-running{color:var(--dsw-alias-brand-primary);border-color:color-mix(in srgb, var(--dsw-alias-brand-primary) 42%, transparent);background:color-mix(in srgb, var(--dsw-alias-brand-primary) 10%, transparent)}
.dsh-team-board-live.is-running .dsh-team-board-live-dot{background:var(--dsw-alias-brand-primary);animation:dsh-team-live-pulse 1.6s ease-in-out infinite}
.dsh-team-board-live.is-unknown{border-style:dashed}
.dsh-team-live-summary{align-self:flex-start;display:inline-flex;align-items:center;gap:6px;margin:0;padding:4px 9px;border-radius:9px;border:1px solid color-mix(in srgb, var(--dsw-alias-brand-primary) 36%, transparent);background:color-mix(in srgb, var(--dsw-alias-brand-primary) 9%, transparent);color:var(--dsw-alias-brand-primary);font-size:11.5px;font-weight:600;line-height:16px}
.dsh-team-live-summary-dot{flex:0 0 auto;width:7px;height:7px;border-radius:50%;background:var(--dsw-alias-brand-primary);animation:dsh-team-live-pulse 1.6s ease-in-out infinite}
.dsh-team-tab-live{margin-left:6px;display:inline-flex;align-items:center;height:18px;padding:0 6px;border-radius:7px;background:color-mix(in srgb, var(--dsw-alias-brand-primary) 18%, transparent);font-size:10.5px;font-weight:700;line-height:1;font-variant-numeric:tabular-nums}
@keyframes dsh-team-live-pulse{0%,100%{box-shadow:0 0 0 0 color-mix(in srgb, var(--dsw-alias-brand-primary) 55%, transparent);opacity:1}50%{box-shadow:0 0 0 4px transparent;opacity:.55}}
.dsh-team-value-hint{font-size:11px;line-height:15px;color:var(--dsw-alias-label-secondary);overflow-wrap:anywhere}
.dsh-team-role-pick{display:flex;align-items:center;gap:8px;min-width:0;cursor:pointer}
.dsh-team-role-model{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;min-width:0;padding-top:6px;border-top:1px solid var(--dsw-alias-border-l1)}
.dsh-team-role-model-field{display:flex;flex-direction:column;gap:3px;min-width:0}
.dsh-team-role-model-label{font-size:10.5px;font-weight:600;line-height:14px;color:var(--dsw-alias-label-secondary);overflow-wrap:normal}
.dsh-team-role-model-input{height:30px;padding:0 8px;font-size:11.5px;cursor:text}
.dsh-team-field-error{grid-column:1/-1;font-size:11px;line-height:15px;color:var(--dsw-alias-state-error-primary);overflow-wrap:anywhere}
.dsh-team-role-model-input[aria-invalid="true"]{border-color:var(--dsw-alias-state-error-primary)}
.dsh-team-plan-models{display:flex;flex-direction:column;gap:4px;margin:0;padding:0;list-style:none;min-width:0}
.dsh-team-plan-model-row{font-size:12px;line-height:17px;color:var(--dsw-alias-label-primary);overflow-wrap:anywhere;padding:4px 8px;border-radius:8px;background:var(--dsw-alias-bg-layer-2);border:1px solid var(--dsw-alias-border-l1)}
.dsh-team-plan-status{margin:0;padding:7px 10px;border-radius:10px;border:1px solid var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-layer-2);font-size:12px;line-height:17px;overflow-wrap:anywhere;text-align:justify;hyphens:auto}
.dsh-team-plan-status.is-approved{border-color:color-mix(in srgb, var(--dsw-alias-state-success-primary) 45%, transparent);background:color-mix(in srgb, var(--dsw-alias-state-success-primary) 10%, transparent)}
.dsh-team-plan-status.is-pending{border-style:dashed}
.dsh-team-preset-row{box-sizing:border-box;display:flex;align-items:center;gap:6px;width:100%;padding:6px 8px;border-radius:10px;border:1px solid transparent;min-width:0;flex-wrap:wrap}
.dsh-team-preset-row:hover{border-color:var(--dsw-alias-border-l2);background:color-mix(in srgb, var(--dsw-alias-label-primary) 4%, transparent)}
.dsh-team-preset-info{flex:1 1 140px;min-width:0;display:flex;flex-direction:column;gap:0}
.dsh-team-preset-edit{flex:1 1 100%;display:flex;flex-direction:column;gap:6px;min-width:0}
.dsh-team-preset-edit .dsh-team-row{margin-top:0}
.dsh-team-preset-list{max-height:260px}
.dsh-team-archive-bar{margin-top:2px}
.dsh-team-archive{display:flex;flex-direction:column;gap:8px;min-width:0;padding:10px;border-radius:12px;border:1px dashed var(--dsw-alias-border-l3);background:var(--dsw-alias-bg-layer-2)}
.dsh-team-archive-title{margin:0;font-size:13px;font-weight:600;line-height:18px}
.dsh-team-archive-list{display:flex;flex-direction:column;gap:6px;margin:0;padding:0;list-style:none;min-width:0;max-height:260px;overflow-y:auto;overscroll-behavior:contain;scrollbar-width:thin;scrollbar-color:var(--dsw-alias-border-l3) transparent}
.dsh-team-archive-row{box-sizing:border-box;display:flex;flex-direction:column;gap:4px;min-width:0;padding:8px 9px;border-radius:10px;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1)}
.dsh-team-archive-head{display:flex;align-items:center;gap:6px;min-width:0;flex-wrap:wrap}
.dsh-team-archive-status{font-size:10.5px;font-weight:600;line-height:14px;color:var(--dsw-alias-label-secondary)}
.dsh-team-archive-head .dsh-team-btn{margin-left:auto}
@media (max-width:900px){.dsh-team-layout{grid-template-columns:minmax(0, 1fr)}.dsh-team-side{flex-direction:row;flex-wrap:wrap;align-items:stretch}.dsh-team-side>*{flex:1 1 300px}}
@media (max-width:640px){.dsh-team-page{padding:18px 16px !important;padding-bottom:24px !important}.dsh-team-head-actions{margin-left:0;width:100%;justify-content:flex-start}.dsh-team-btn{max-width:100%}.dsh-team-side{flex-direction:column;flex-wrap:nowrap}.dsh-team-side>*{flex:1 1 auto}.dsh-team-values{grid-template-columns:minmax(0, 1fr)}.dsh-team-board{grid-template-columns:minmax(0, 1fr)}.dsh-team-card{padding:14px}.dsh-team-templates{grid-template-columns:repeat(auto-fit, minmax(min(100%, 200px), 1fr))}}
@media (max-width:480px){.dsh-team-page{padding:14px 12px !important;padding-bottom:20px !important}.dsh-team-head{gap:10px}.dsh-team-head-icon{width:44px;height:44px;border-radius:12px;font-size:20px}.dsh-team-head-title{font-size:18px;line-height:24px}.dsh-team-head-actions{gap:8px}.dsh-team-btn{width:100%;max-width:100%}.dsh-team-card .dsh-team-row .dsh-team-btn{flex:1 1 100%}.dsh-team-icon-btn{width:32px}.dsh-team-roles{grid-template-columns:minmax(0, 1fr)}.dsh-team-checklist{grid-template-columns:minmax(0, 1fr)}.dsh-team-value-date{width:100%}.dsh-team-value-date-text{width:100%;justify-content:center}.dsh-team-catalog{max-height:300px}.dsh-team-tab{flex:1 1 100%;justify-content:flex-start}.dsh-team-templates{grid-template-columns:minmax(0, 1fr)}}
@media (prefers-reduced-motion:reduce){.dsh-team-board-live.is-running .dsh-team-board-live-dot,.dsh-team-live-summary-dot{animation:none}}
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

    /** Карточка готового шаблона: нажатие выбирает шаблон и заполняет задание. */
    function TemplateCard({ item, t, active, onPick }) {
      return h(
        'button',
        {
          type: 'button',
          className: active ? 'dsh-team-template is-active' : 'dsh-team-template',
          'data-template': item.id,
          'aria-pressed': active,
          title: t('titleTemplate'),
          onClick: () => onPick(item),
        },
        h(
          'span',
          { className: 'dsh-team-template-head' },
          h('span', { className: 'dsh-team-template-icon', 'aria-hidden': 'true' }, item.icon),
          h('span', { className: 'dsh-team-template-title' }, t(item.titleKey)),
        ),
        h('span', { className: 'dsh-team-template-desc' }, t(item.descKey)),
        h(
          'span',
          { className: 'dsh-team-template-meta' },
          `${categoryLabelOf(item.category, t)} · ${templateRoleCount(item)} ${t('rolesShort')}`,
        ),
      )
    }

    /** Карточка роли: чекбокс, этап, что делает/вернёт и необязательные provider/model. */
    function RoleOption({ role, t, checked, onToggle, model, onModelChange }) {
      const entry = model !== null && typeof model === 'object' ? model : { provider: '', model: '' }
      const providerError = modelFieldError(entry.provider, 'provider')
      const modelError = modelFieldError(entry.model, 'model')
      const errorText = providerError !== '' ? t(providerError) : modelError !== '' ? t(modelError) : ''
      const name = t(role.labelKey)
      return h(
        'div',
        {
          className: checked ? 'dsh-team-role is-selected' : 'dsh-team-role',
          'data-role': role.id,
          title: t('titleRole'),
        },
        h(
          'div',
          { className: 'dsh-team-role-head' },
          h(
            'label',
            { className: 'dsh-team-role-pick' },
            h('input', {
              className: 'dsh-team-role-check',
              type: 'checkbox',
              checked,
              'aria-label': `${t('titleRole')}: ${name}`,
              onChange: () => onToggle(role.id),
            }),
            h('span', { className: 'dsh-team-role-icon', 'aria-hidden': 'true' }, role.icon),
            h('span', { className: 'dsh-team-role-name' }, name),
          ),
          h(
            'span',
            {
              className: role.modelTier === 'strong' ? 'dsh-team-role-tier is-strong' : 'dsh-team-role-tier',
              'data-model-tier': role.modelTier,
              title: t('modelTierHint'),
            },
            t(modelTierKey(role.modelTier)),
          ),
          h('span', { className: 'dsh-team-role-stage' }, stageLabel(role.stage, t)),
        ),
        h('p', { className: 'dsh-team-role-does' }, t(role.doesKey)),
        h(
          'p',
          { className: 'dsh-team-role-returns' },
          h('span', { className: 'dsh-team-role-label' }, `${t('roleReturns')}: `),
          t(role.returnsKey),
        ),
        h(
          'div',
          { className: 'dsh-team-role-model' },
          h(
            'label',
            { className: 'dsh-team-role-model-field' },
            h('span', { className: 'dsh-team-role-model-label' }, t('roleProvider')),
            h('input', {
              className: 'dsh-team-input dsh-team-role-model-input',
              type: 'text',
              value: entry.provider,
              placeholder: t('roleProviderPlaceholder'),
              list: 'dsh-team-provider-hints',
              title: t('modelFieldHint'),
              'aria-label': `${t('roleProvider')}: ${name}`,
              'aria-invalid': providerError !== '' ? 'true' : 'false',
              'data-role-provider': role.id,
              onChange: (event) => onModelChange(role.id, 'provider', event.target.value),
            }),
          ),
          h(
            'label',
            { className: 'dsh-team-role-model-field' },
            h('span', { className: 'dsh-team-role-model-label' }, t('roleModel')),
            h('input', {
              className: 'dsh-team-input dsh-team-role-model-input',
              type: 'text',
              value: entry.model,
              placeholder: t('roleModelPlaceholder'),
              list: 'dsh-team-model-hints',
              title: t('modelFieldHint'),
              'aria-label': `${t('roleModel')}: ${name}`,
              'aria-invalid': modelError !== '' ? 'true' : 'false',
              'data-role-model': role.id,
              onChange: (event) => onModelChange(role.id, 'model', event.target.value),
            }),
          ),
          errorText === ''
            ? null
            : h('span', { className: 'dsh-team-field-error', role: 'alert', 'data-role-error': role.id }, errorText),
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

    /** Строка пресета: загрузить, переименовать (в строке), удалить с подтверждением. */
    function PresetRow({
      entry,
      t,
      editing,
      draftName,
      pendingDelete,
      onApply,
      onRenameStart,
      onRenameDraft,
      onRenameSave,
      onRenameCancel,
      onDelete,
      onConfirmDelete,
      onCancelDelete,
    }) {
      const roleCount = ROLES.filter((role) => entry.roles[role.id] === true).length
      const modelCount = ROLES.filter((role) => {
        const pair = entry.roleModels[role.id]
        return pair !== undefined && (pair.provider !== '' || pair.model !== '')
      }).length
      const summary = [
        formatText(t('presetRolesCount'), { count: roleCount }),
        entry.parallel === false ? t('planSequential') : t('planParallel'),
        formatText(t('presetModelsCount'), { count: modelCount }),
      ].join(' · ')
      if (editing) {
        return h(
          'div',
          { className: 'dsh-team-preset-row is-editing', 'data-preset': entry.id },
          h(
            'div',
            { className: 'dsh-team-preset-edit' },
            h('input', {
              className: 'dsh-team-input',
              type: 'text',
              value: draftName,
              maxLength: PRESET_NAME_MAX,
              placeholder: t('presetNamePlaceholder'),
              title: t('titlePresetName'),
              'aria-label': `${t('presetNameLabel')}: ${entry.name}`,
              onChange: (event) => onRenameDraft(event.target.value),
            }),
            h(
              'div',
              { className: 'dsh-team-row' },
              h(
                'button',
                {
                  type: 'button',
                  className: 'dsh-team-btn is-small is-primary',
                  title: `${t('presetRename')}: ${entry.name}`,
                  'data-rename-save': entry.id,
                  onClick: () => onRenameSave(entry),
                },
                t('presetSaveName'),
              ),
              h(
                'button',
                {
                  type: 'button',
                  className: 'dsh-team-btn is-small',
                  title: t('titleCancelRename'),
                  'data-rename-cancel': entry.id,
                  onClick: () => onRenameCancel(),
                },
                t('cancel'),
              ),
            ),
          ),
        )
      }
      return h(
        'div',
        { className: 'dsh-team-preset-row', 'data-preset': entry.id },
        h(
          'div',
          { className: 'dsh-team-preset-info' },
          h('p', { className: 'dsh-team-user-title', title: entry.name }, entry.name),
          h('p', { className: 'dsh-team-user-desc', title: summary }, summary),
        ),
        h(
          'button',
          {
            type: 'button',
            className: 'dsh-team-icon-btn',
            title: t('titlePresetLoad'),
            'aria-label': `${t('presetLoad')}: ${entry.name}`,
            'data-preset-load': entry.id,
            onClick: () => onApply(entry),
          },
          '↗',
        ),
        pendingDelete === true
          ? [
              h(
                'button',
                {
                  key: 'confirm',
                  type: 'button',
                  className: 'dsh-team-btn is-small is-danger',
                  title: t('titlePresetConfirmDelete'),
                  'aria-label': `${t('titlePresetConfirmDelete')}: ${entry.name}`,
                  'data-confirm-preset-delete': entry.id,
                  onClick: () => onConfirmDelete(entry),
                },
                t('presetDeleteConfirm'),
              ),
              h(
                'button',
                {
                  key: 'cancel',
                  type: 'button',
                  className: 'dsh-team-icon-btn',
                  title: t('cancel'),
                  'aria-label': `${t('cancel')}: ${entry.name}`,
                  onClick: () => onCancelDelete(),
                },
                '↩',
              ),
            ]
          : [
              h(
                'button',
                {
                  key: 'rename',
                  type: 'button',
                  className: 'dsh-team-icon-btn',
                  title: t('titlePresetRename'),
                  'aria-label': `${t('presetRename')}: ${entry.name}`,
                  'data-preset-rename': entry.id,
                  onClick: () => onRenameStart(entry),
                },
                '✎',
              ),
              h(
                'button',
                {
                  key: 'delete',
                  type: 'button',
                  className: 'dsh-team-icon-btn',
                  title: t('titlePresetDelete'),
                  'aria-label': `${t('presetDeleteConfirm')}: ${entry.name}`,
                  'data-preset-delete': entry.id,
                  onClick: () => onDelete(entry),
                },
                '✕',
              ),
            ],
      )
    }

    /** Колонка доски истории: статус, счётчик и записи. */
    function HistoryColumn({ group, t, onRepeat, onAdvance, onOpen, onArchive, showArchive, sessionList }) {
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
              ...group.entries.map((entry, index) => {
                const brief = String(entry.task ?? '').trim().replace(/\s+/g, ' ');
                const taskBrief = brief.length > 80 ? `${brief.slice(0, 79)}…` : brief;
                const live = liveStatus(sessionList, entry.sessionId)
                const liveKey = live === 'running' ? 'liveRunning' : live === 'idle' ? 'liveIdle' : 'liveUnknown'
                return h(
                  'li',
                  { key: `${entry.at}-${index}`, className: 'dsh-team-board-row' },
                  h(
                    'div',
                    { className: 'dsh-team-board-head' },
                    h('span', { className: 'dsh-team-board-time' }, formatClock(entry.at)),
                    h(
                      'span',
                      { className: 'dsh-team-board-actions' },
                      typeof entry.sessionId === 'string' && entry.sessionId !== ''
                        ? h(
                            'button',
                            {
                              type: 'button',
                              className: 'dsh-team-icon-btn',
                              title: t('titleOpenSession'),
                              'aria-label': `${t('openSession')}: ${taskBrief}`,
                              onClick: () => onOpen(entry),
                            },
                            '↗',
                          )
                        : null,
                      entry.status === group.status.id && group.status.next !== null
                        ? h(
                            'button',
                            {
                              type: 'button',
                              className: 'dsh-team-icon-btn',
                              title: `${t(group.status.advanceKey)}: ${taskBrief}`,
                              'aria-label': `${t(group.status.advanceKey)}: ${taskBrief}`,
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
                          title: `${t('historyRepeatTitle')}: ${taskBrief}`,
                          'aria-label': `${t('repeat')}: ${taskBrief}`,
                          onClick: () => onRepeat(entry),
                        },
                        '↻',
                      ),
                      showArchive === true
                        ? h(
                            'button',
                            {
                              type: 'button',
                              className: 'dsh-team-icon-btn',
                              title: `${t('titleArchive')}: ${taskBrief}`,
                              'aria-label': `${t('archiveAction')}: ${taskBrief}`,
                              'data-archive-action': entry.at,
                              onClick: () => onArchive(entry),
                            },
                            '🗄',
                          )
                        : null,
                    ),
                  ),
                  live === null
                    ? null
                    : h(
                        'span',
                        {
                          className: `dsh-team-board-live is-${live}`,
                          'data-live': live,
                          'aria-label': `${t('liveLabel')}: ${t(liveKey)}`,
                          title: `${t(liveKey)} — ${t('liveHint')}`,
                        },
                        h('span', { className: 'dsh-team-board-live-dot', 'aria-hidden': 'true' }),
                        t(liveKey),
                      ),
                  typeof entry.sessionTitle === 'string' && entry.sessionTitle !== ''
                    ? h(
                        'p',
                        { className: 'dsh-team-board-session', title: entry.sessionTitle },
                        formatText(t('entrySession'), { title: entry.sessionTitle }),
                      )
                    : null,
                  h('p', { className: 'dsh-team-board-text', title: entry.task }, entry.task),
                );
              }),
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
      // Состояния вкладок и отправки в сессию — после прежних, их индексы
      // сохраняются для тестов и стенда.
      const [tab, setTab] = React.useState(TAB_IDS.includes(initial.tab) ? initial.tab : 'build')
      const [templateId, setTemplateId] = React.useState(typeof initial.templateId === 'string' ? initial.templateId : '')
      const [targetSessionId, setTargetSessionId] = React.useState(
        typeof initial.targetSessionId === 'string' ? initial.targetSessionId : '',
      )
      const [sending, setSending] = React.useState(false)
      const [sentTo, setSentTo] = React.useState(() => (
        initial.sentTo !== null && typeof initial.sentTo === 'object' && typeof initial.sentTo.id === 'string'
          ? { id: initial.sentTo.id, title: typeof initial.sentTo.title === 'string' ? initial.sentTo.title : '' }
          : null
      ))
      // Новые состояния 1.4.0 добавлены в конец: индексы прежних сеттеров
      // (на них опираются тесты и стенд) не сдвигаются.
      const [showArchive, setShowArchive] = React.useState(initial.showArchive === true)
      const [historyArchive, setHistoryArchive] = React.useState(() =>
        Array.isArray(initial.historyArchive) ? initial.historyArchive : readHistoryArchive(),
      )
      const [roleModels, setRoleModels] = React.useState(() =>
        initial.roleModels !== undefined ? rawRoleModels(initial.roleModels) : readRoleModels(),
      )
      const [presets, setPresets] = React.useState(() =>
        Array.isArray(initial.presets) ? normalizePresets(initial.presets) : readPresets(),
      )
      const [presetName, setPresetName] = React.useState(typeof initial.presetName === 'string' ? initial.presetName : '')
      const [editingPresetId, setEditingPresetId] = React.useState(
        typeof initial.editingPresetId === 'string' ? initial.editingPresetId : '',
      )
      const [presetDraftName, setPresetDraftName] = React.useState(
        typeof initial.presetDraftName === 'string' ? initial.presetDraftName : '',
      )
      const [pendingPresetDeleteId, setPendingPresetDeleteId] = React.useState(
        typeof initial.pendingPresetDeleteId === 'string' ? initial.pendingPresetDeleteId : '',
      )
      const [planApproval, setPlanApproval] = React.useState(() => (
        initial.planApproval !== null && typeof initial.planApproval === 'object'
          && typeof initial.planApproval.signature === 'string'
          && typeof initial.planApproval.approvedAt === 'string'
          ? { signature: initial.planApproval.signature, approvedAt: initial.planApproval.approvedAt }
          : null
      ))
      const [requireApproval, setRequireApproval] = React.useState(() => {
        if (typeof initial.requireApproval === 'boolean') return initial.requireApproval
        return readSettings().requireApproval
      })

      // Стандартный хук слота DSH со списком сессий. В стенде и без хоста
      // сессий его нет — страница остаётся рабочей в режиме «скопировать».
      const sessionList = typeof props?.useSessions === 'function' ? props.useSessions((state) => state) : null

      // Живые статусы: ручная отметка sent → work, пока сессия выполняется.
      // В done автоматически не переводим. Подмена массива та же, если менять
      // нечего, — эффект не вызывает лишних обновлений.
      React.useEffect(() => {
        if (sessionList === null || sessionList === undefined) return
        const promoted = promoteRunningHistory(history, sessionList)
        if (promoted === history) return
        setHistory(promoted)
        writeHistory(promoted)
      }, [history, sessionList])
      const runningCount = countRunning(history, sessionList)

      const hasTask = task.trim() !== ''
      const prepared = hasTask ? buildRequest({ task, roles, parallel, checklist, values, roleModels }) : ''
      const previewLines = hasTask ? buildRequestParts({ task, roles, parallel, checklist, values, roleModels }) : null
      const plan = buildPlan(roles)
      const chosen = selectedRoles(roles)
      const planKey = planSignature({ task, roles, parallel, checklist, values, templateId, roleModels })
      const planApproved = planApproval !== null && planApproval.signature === planKey
      const approvalRequired = requireApproval !== false
      const sendAllowed = sending !== true && (approvalRequired === false || planApproved)
      const orderText = plan
        .map((group) => `${t(group.stage.labelKey)}: ${group.roles.map((role) => t(role.labelKey)).join(parallel ? ', ' : ' → ')}`)
        .join(' → ')
      const taskFlat = task.trim().replace(/\s+/g, ' ')
      const taskBrief = taskFlat.length > 180 ? `${taskFlat.slice(0, 179)}…` : taskFlat
      const progress = checklistProgress(checklist)
      const visibleTemplates = filterTemplates(TASK_TEMPLATES, search, category, t)
      const groups = historyGroups(history)
      const activeTab = TAB_IDS.includes(tab) ? tab : 'build'
      const placeholdersUsed = usedPlaceholders(task)
      const visibleFields = VARIABLE_FIELDS.filter((field) => placeholdersUsed.has(field.id))
      const showDateValue = placeholdersUsed.has('date')
      const activeTemplate = templateId === '' ? null : (TASK_TEMPLATES.find((item) => item.id === templateId) ?? null)

      // Сессии для выпадающего списка: только обычные (без субагентов),
      // свежие сверху. Одинаковые названия различаем папкой проекта.
      const sessionRows = []
      if (sessionList !== null && sessionList !== undefined && Array.isArray(sessionList.ids) && sessionList.byId) {
        for (const id of sessionList.ids) {
          const row = sessionList.byId[id]
          if (row === undefined || row === null || row.origin === 'subagent') continue
          sessionRows.push(row)
        }
        sessionRows.sort((a, b) => (Number(b.updatedAt) || 0) - (Number(a.updatedAt) || 0))
      }
      const sessionTitleCounts = new Map()
      for (const row of sessionRows) {
        const base = String(row.displayTitle ?? row.title ?? '').trim() || t('sessionUntitled')
        sessionTitleCounts.set(base, (sessionTitleCounts.get(base) ?? 0) + 1)
      }
      const sessionLabel = (row) => {
        const base = String(row.displayTitle ?? row.title ?? '').trim() || t('sessionUntitled')
        const cwdName = String(row.cwd ?? '').split(/[\\/]/).filter((part) => part !== '').pop() ?? ''
        return sessionTitleCounts.get(base) > 1 && cwdName !== '' ? `${base} — ${cwdName}` : base
      }

      const notify = (text, kind = 'ok') => {
        setNotice(text)
        setNoticeKind(kind)
      }

      const switchTab = (id) => {
        if (!TAB_IDS.includes(id)) return
        setTab(id)
        setNotice('')
        setNoticeKind('ok')
      }

      /** Любое значимое изменение плана требует подтвердить его заново. */
      const resetApproval = () => setPlanApproval(null)

      const setValue = (id, value) => {
        setValues((current) => ({ ...current, [id]: value }))
        resetApproval()
      }

      const toggleRole = (id) => {
        setRoles((current) => (current[id] === true ? { ...current, [id]: false } : { ...current, [id]: true }))
        resetApproval()
      }

      const changeRoleModel = (id, field, value) => {
        setRoleModels((current) => {
          const next = { ...current, [id]: { ...current[id], [field]: value } }
          writeRoleModels(next)
          return next
        })
        resetApproval()
      }

      /** Взять готовый шаблон: в задачу кладётся исходный текст с {переменными}. */
      const applyTemplate = (item) => {
        setTask(String(item.prompt ?? ''))
        setRoles(normalizeRoles(item.roles))
        setParallel(item.parallel !== false)
        setTemplateId(item.id)
        setPendingClear(false)
        resetApproval()
        notify(t('templateApplied'))
      }

      const applyUserTemplate = (entry) => {
        setTask(entry.task)
        setRoles(normalizeRoles(entry.roles))
        setParallel(entry.parallel)
        setTemplateId('')
        setPendingClear(false)
        setTargetSessionId('')
        setSentTo(null)
        resetApproval()
        switchTab('build')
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
        const next = addHistoryEntry(history, buildHistoryEntry({
          task,
          roles,
          parallel,
          roleModels,
          approvedAt: planApproved ? planApproval.approvedAt : '',
        }))
        setHistory(next)
        writeHistory(next)
        notify(t('copied'))
      }

      const clear = () => {
        if (hasTask && !pendingClear) {
          setPendingClear(true)
          notify(t('clearConfirm'))
          return
        }
        setPendingClear(false)
        setTask('')
        setTemplateId('')
        resetApproval()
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

      /** Открыть сессию в DSH (если клиентский сервис навигации доступен). */
      const openSession = (id) => {
        if (typeof id !== 'string' || id === '') return false
        const workspace = teamService('uiWorkspace')
        if (workspace === undefined || workspace === null || typeof workspace.openSession !== 'function') {
          notify(t('openUnavailable'), 'error')
          return false
        }
        try {
          workspace.openSession(id)
          return true
        } catch (error) {
          notify(`${t('openUnavailable')} ${String(error?.message ?? error).trim()}`.trim(), 'error')
          return false
        }
      }

      /**
       * Отправить готовое задание сообщением в выбранную сессию. Помощников
       * запускает агент этой сессии; плагин только доставляет сообщение.
       */
      const sendToSession = async () => {
        if (sending) return
        if (!hasTask) {
          notify(t('needTask'), 'error')
          return
        }
        if (targetSessionId === '') {
          notify(t('needSession'), 'error')
          return
        }
        const sessionService = teamService('sessions')
        if (sessionService === undefined || sessionService === null || typeof sessionService.using !== 'function') {
          notify(t('sendUnavailable'), 'error')
          return
        }
        const target = sessionRows.find((row) => row.id === targetSessionId)
        const title = target ? (String(target.displayTitle ?? target.title ?? '').trim() || t('sessionUntitled')) : targetSessionId
        setSending(true)
        try {
          const text = prepared
          await sessionService.using(targetSessionId, { source: 'dshTeam' }, async (reference) => {
            const session = reference?.binding?.session
            if (session === undefined || session === null || typeof session.prompt !== 'function') {
              throw new Error('session is unavailable')
            }
            const result = await session.prompt([{ type: 'text', text }], 'queue')
            if (result === null || result === undefined) throw new Error('empty response')
            if (result.ok !== true) {
              const message = result.error?.message ?? result.error?.code ?? ''
              throw new Error(String(message))
            }
            return result
          })
          const next = addHistoryEntry(history, buildHistoryEntry({
            task,
            roles,
            parallel,
            status: 'work',
            sessionId: targetSessionId,
            sessionTitle: title,
            roleModels,
            approvedAt: planApproved ? planApproval.approvedAt : '',
          }))
          setHistory(next)
          writeHistory(next)
          setSentTo({ id: targetSessionId, title })
          setPendingClear(false)
          notify(t('sent'))
        } catch (error) {
          const reason = String(error?.message ?? error).trim()
          notify(reason === '' ? t('sendFailed') : `${t('sendFailed')} ${reason}`, 'error')
        } finally {
          setSending(false)
        }
      }

      const repeatEntry = (entry) => {
        setTask(entry.task)
        setRoles(normalizeRoles(entry.roles))
        setParallel(entry.parallel)
        if (entry.roleModels !== undefined) setRoleModels(normalizeRoleModels(entry.roleModels))
        setTemplateId('')
        setPendingClear(false)
        resetApproval()
        switchTab('build')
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
        resetApproval()
      }

      const resetChecklist = () => {
        const next = normalizeChecklist({})
        setChecklist(next)
        writeChecklist(next)
        resetApproval()
      }

      const approvePlan = () => {
        if (sending) return
        if (!hasTask) {
          notify(t('planNeedsTask'), 'error')
          return
        }
        setPlanApproval({ signature: planKey, approvedAt: new Date().toISOString() })
        notify(t('planApproved'))
      }

      const toggleApprovalSetting = (checked) => {
        const next = checked === true
        setRequireApproval(next)
        writeSettings({ requireApproval: next })
        resetApproval()
      }

      const archiveEntry = (entry) => {
        const result = moveToArchive(history, historyArchive, entry)
        if (result.entries === history) return
        setHistory(result.entries)
        writeHistory(result.entries)
        setHistoryArchive(result.archive)
        writeHistoryArchive(result.archive)
        notify(t('archiveDone'))
      }

      const restoreArchived = (entry) => {
        const result = restoreFromArchive(history, historyArchive, entry)
        if (result.archive === historyArchive) return
        setHistory(result.entries)
        writeHistory(result.entries)
        setHistoryArchive(result.archive)
        writeHistoryArchive(result.archive)
        notify(t('archiveRestored'))
      }

      const applyPreset = (entry) => {
        setRoles(normalizeRoles(entry.roles))
        setParallel(entry.parallel !== false)
        setRoleModels(normalizeRoleModels(entry.roleModels))
        setPendingClear(false)
        setTargetSessionId('')
        setSentTo(null)
        resetApproval()
        switchTab('build')
        notify(t('presetLoaded'))
      }

      const savePreset = () => {
        const name = normalizePresetName(presetName) || `${t('presetsLabel')} ${presets.length + 1}`
        const entry = presetFromState({ name, roles, parallel, roleModels })
        const next = [entry, ...presets].slice(0, PRESET_LIMIT)
        setPresets(next)
        writePresets(next)
        setPresetName('')
        notify(t('presetSaved'))
      }

      const startRenamePreset = (entry) => {
        setEditingPresetId(entry.id)
        setPresetDraftName(entry.name)
        setPendingPresetDeleteId('')
      }

      const saveRenamePreset = (entry) => {
        const name = normalizePresetName(presetDraftName)
        if (name === '') {
          notify(t('presetNameNeeded'), 'error')
          return
        }
        const next = presets.map((item) => (item.id === entry.id ? { ...item, name } : item))
        setPresets(next)
        writePresets(next)
        setEditingPresetId('')
        setPresetDraftName('')
        notify(t('presetRenamed'))
      }

      const deletePreset = (entry) => {
        const next = presets.filter((item) => item.id !== entry.id)
        setPresets(next)
        writePresets(next)
        setPendingPresetDeleteId('')
        if (editingPresetId === entry.id) {
          setEditingPresetId('')
          setPresetDraftName('')
        }
        notify(t('presetDeleted'))
      }

      /** «Обновить»: перечитать историю, архив, шаблоны, пресеты, модели и отметки. */
      const refresh = () => {
        setHistory(readHistory())
        setHistoryArchive(readHistoryArchive())
        setUserTemplates(readUserTemplates())
        setChecklist(readChecklist())
        setRoleModels(readRoleModels())
        setPresets(readPresets())
        setPendingDeleteId('')
        setPendingPresetDeleteId('')
        setEditingPresetId('')
        setPresetDraftName('')
        setPendingClear(false)
        setRequireApproval(readSettings().requireApproval)
        setNotice('')
        setNoticeKind('ok')
      }

      const categories = [
        { id: 'all', label: t('categoryAll') },
        ...CATEGORIES.map((item) => ({ id: item.id, label: t(item.labelKey) })),
      ]

      const backButton = (key) => h(
        'div',
        { className: 'dsh-team-row', key },
        h(
          'button',
          { type: 'button', className: 'dsh-team-btn is-primary', title: t('titleBackToBuild'), onClick: () => switchTab('build') },
          t('backToBuild'),
        ),
      )

      const buildNodes = [
        h(
          Card,
          {
            key: 'templates',
            title: t('stepTemplate'),
            count: `${visibleTemplates.length}/${TASK_TEMPLATES.length}`,
            titleAttr: t('titleTemplate'),
          },
          h('p', { className: 'dsh-team-hint is-plain' }, t('stepTemplateHint')),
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
                  className: category === item.id ? 'dsh-team-category is-active' : 'dsh-team-category',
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
                { className: 'dsh-team-templates' },
                ...visibleTemplates.map((item) =>
                  h(TemplateCard, {
                    key: item.id,
                    item,
                    t,
                    active: templateId === item.id,
                    onPick: applyTemplate,
                  }),
                ),
              ),
        ),
        h(
          Card,
          { key: 'task', title: t('stepTask') },
          activeTemplate === null
            ? null
            : h(
                'div',
                { className: 'dsh-team-chosen' },
                h('span', { className: 'dsh-team-chosen-text' }, formatText(t('templateChosen'), { name: t(activeTemplate.titleKey) })),
                h(
                  'button',
                  {
                    type: 'button',
                    className: 'dsh-team-btn is-small',
                    title: t('titleDropTemplate'),
                    onClick: () => {
                      setTemplateId('')
                      resetApproval()
                    },
                  },
                  t('dropTemplate'),
                ),
              ),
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
              resetApproval()
            },
          }),
          h(
            'div',
            { className: 'dsh-team-row dsh-team-row-end' },
            h(
              'button',
              {
                type: 'button',
                className: 'dsh-team-btn is-small is-danger',
                title: pendingClear && hasTask ? t('titleConfirmClear') : t('titleClear'),
                onClick: clear,
              },
              pendingClear && hasTask ? t('confirmClear') : t('clear'),
            ),
          ),
        ),
        h(
          Card,
          { key: 'values', title: t('stepValues') },
          visibleFields.length === 0 && !showDateValue
            ? h('p', { className: 'dsh-team-hint is-plain' }, t('variablesNone'))
            : [
                h(
                  'div',
                  { className: 'dsh-team-values', key: 'values' },
                  ...visibleFields.map((field) =>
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
                      String(values[field.id] ?? '').trim() === ''
                        ? h('span', { className: 'dsh-team-value-missing' }, formatText(t('valueMissing'), { placeholder: `{${field.id}}` }))
                        : null,
                    ),
                  ),
                  showDateValue
                    ? h(
                        'span',
                        { className: 'dsh-team-value-date', title: t('dateLabel') },
                        h('span', { className: 'dsh-team-value-label' }, t('dateLabel')),
                        h('span', { className: 'dsh-team-value-date-text', 'data-variable': 'date' }, values.date),
                      )
                    : null,
                ),
                h('p', { className: 'dsh-team-hint is-plain', key: 'values-hint' }, t('variablesHint')),
              ],
        ),
        h(
          Card,
          { key: 'team', title: t('stepTeam'), count: `${chosen.length}/${ROLES.length}`, titleAttr: t('rolesHint') },
          h('p', { className: 'dsh-team-hint is-plain' }, t('rolesSummaryHint')),
          chosen.length === 0
            ? h('p', { className: 'dsh-team-hint is-plain' }, t('rolesEmpty'))
            : h(
                'div',
                { className: 'dsh-team-role-summary' },
                ...chosen.map((role) =>
                  h('span', { key: role.id, className: 'dsh-team-role-chip' }, `${role.icon} ${t(role.labelKey)}`),
                ),
              ),
          plan.length === 0
            ? null
            : h('p', { className: 'dsh-team-hint is-plain' }, `${t('planLabel')}: ${plan.map((group) => t(group.stage.labelKey)).join(' → ')}`),
          h(
            'div',
            { className: 'dsh-team-row' },
            h(
              'button',
              { type: 'button', className: 'dsh-team-btn is-small', title: t('titleEditRoles'), onClick: () => switchTab('roles') },
              t('editRoles'),
            ),
          ),
        ),
        h(
          Card,
          {
            key: 'approval',
            title: t('planCardTitle'),
            count: approvalRequired ? (planApproved ? t('planApprovedShort') : t('planPendingShort')) : undefined,
            titleAttr: t('planCardTitle'),
          },
          hasTask
            ? [
                h(
                  'p',
                  { className: 'dsh-team-hint is-plain', key: 'summary-task', title: task },
                  formatText(t('planSummaryTask'), { task: taskBrief }),
                ),
                chosen.length === 0
                  ? h('p', { className: 'dsh-team-hint is-plain', key: 'summary-no-roles' }, t('rolesEmpty'))
                  : h(
                      'ul',
                      { className: 'dsh-team-plan-models', key: 'summary-models' },
                      ...chosen.map((role) =>
                        h(
                          'li',
                          { key: role.id, className: 'dsh-team-plan-model-row', 'data-plan-model': role.id },
                          `${role.icon} ${roleModelLine(role, roleModels, t)}`,
                        ),
                      ),
                    ),
                plan.length === 0
                  ? null
                  : h(
                      'p',
                      { className: 'dsh-team-hint is-plain', key: 'summary-order' },
                      `${formatText(t('planSummaryOrder'), { order: orderText })} · ${formatText(t('planSummaryMode'), { mode: parallel ? t('planParallel') : t('planSequential') })}`,
                    ),
              ]
            : [h('p', { className: 'dsh-team-hint is-plain', key: 'summary-empty' }, t('planSummaryEmpty'))],
          approvalRequired
            ? h(
                'p',
                {
                  key: 'approval-status',
                  id: 'dsh-team-plan-status',
                  className: planApproved ? 'dsh-team-plan-status is-approved' : 'dsh-team-plan-status is-pending',
                  'data-plan-status': planApproved ? 'approved' : 'pending',
                  role: 'status',
                  'aria-live': 'polite',
                },
                planApproved
                  ? formatText(t('planApprovedAt'), { time: formatClock(planApproval.approvedAt) })
                  : t('planNotApproved'),
              )
            : h(
                'p',
                {
                  key: 'approval-off',
                  id: 'dsh-team-plan-status',
                  className: 'dsh-team-plan-status is-off',
                  'data-plan-status': 'off',
                },
                t('approvalOffHint'),
              ),
          approvalRequired
            ? h(
                'div',
                { className: 'dsh-team-row', key: 'approval-actions' },
                h(
                  'button',
                  {
                    type: 'button',
                    className: 'dsh-team-btn is-primary',
                    title: hasTask ? t('titlePlanApprove') : t('planNeedsTask'),
                    disabled: hasTask !== true || sending === true || planApproved === true,
                    'aria-disabled': hasTask !== true || sending === true || planApproved === true ? 'true' : 'false',
                    'data-plan-approve': true,
                    onClick: approvePlan,
                  },
                  planApproved ? t('planApprovedButton') : t('planApprove'),
                ),
              )
            : null,
          h(
            'label',
            { className: 'dsh-team-check', title: t('titleAskApproval'), key: 'approval-setting' },
            h('input', {
              type: 'checkbox',
              checked: approvalRequired,
              'data-require-approval': true,
              onChange: (event) => toggleApprovalSetting(event.target.checked),
            }),
            h('span', { className: 'dsh-team-check-text' }, t('askApproval')),
          ),
          h('p', { className: 'dsh-team-hint is-plain', key: 'approval-setting-hint' }, t('askApprovalHint')),
        ),
        h(
          Card,
          { key: 'send', title: t('stepSend') },
          h('p', { className: 'dsh-team-hint is-plain' }, t('sendHint')),
          sessionList === null || sessionList === undefined
            ? [
                h('p', { className: 'dsh-team-hint is-plain', key: 'hook-unavailable' }, t('sendHookUnavailable')),
                h(
                  'div',
                  { className: 'dsh-team-row', key: 'actions' },
                  h('button', { type: 'button', className: 'dsh-team-btn', title: t('titleCopy'), onClick: () => void copy() }, t('copy')),
                  h('button', { type: 'button', className: 'dsh-team-btn', title: t('titleExport'), onClick: () => void exportMarkdown() }, t('export')),
                ),
              ]
            : [
                h(
                  'label',
                  { className: 'dsh-team-value', key: 'session' },
                  h('span', { className: 'dsh-team-value-label' }, t('sendToLabel')),
                  h(
                    'select',
                    {
                      className: 'dsh-team-select',
                      'data-session-select': true,
                      value: targetSessionId,
                      'aria-label': t('sendToLabel'),
                      title: t('sendToLabel'),
                      onChange: (event) => {
                        setTargetSessionId(event.target.value)
                        setSentTo(null)
                      },
                    },
                    h('option', { value: '' }, t('sendPlaceholder')),
                    ...sessionRows.map((row) => h('option', { key: row.id, value: row.id }, sessionLabel(row))),
                  ),
                ),
                sessionRows.length === 0
                  ? h('p', { className: 'dsh-team-hint is-plain', key: 'no-sessions' }, t('noSessions'))
                  : null,
                approvalRequired && !planApproved
                  ? h(
                      'p',
                      { className: 'dsh-team-hint is-plain', key: 'send-blocked', 'data-send-blocked': true },
                      t('planNotApproved'),
                    )
                  : null,
                h(
                  'div',
                  { className: 'dsh-team-row', key: 'actions' },
                  h(
                    'button',
                    {
                      type: 'button',
                      className: 'dsh-team-btn is-primary',
                      title: t('titleSend'),
                      disabled: sending === true || (approvalRequired && !planApproved),
                      'aria-disabled': sending === true || (approvalRequired && !planApproved) ? 'true' : 'false',
                      onClick: () => void sendToSession(),
                    },
                    sending ? t('sending') : t('send'),
                  ),
                  h('button', { type: 'button', className: 'dsh-team-btn', title: t('titleCopy'), onClick: () => void copy() }, t('copy')),
                  h('button', { type: 'button', className: 'dsh-team-btn', title: t('titleExport'), onClick: () => void exportMarkdown() }, t('export')),
                ),
                sentTo === null
                  ? null
                  : h(
                      'div',
                      { className: 'dsh-team-sent', key: 'sent', 'data-sent-session': sentTo.id },
                      h('span', { className: 'dsh-team-sent-text' }, formatText(t('sentToBlock'), { title: sentTo.title })),
                      h(
                        'button',
                        { type: 'button', className: 'dsh-team-btn is-small', title: t('titleOpenSession'), onClick: () => openSession(sentTo.id) },
                        t('openSession'),
                      ),
                    ),
              ],
        ),
        h(
          Card,
          { key: 'preview', title: t('previewLabel'), titleAttr: t('previewNote') },
          hasTask && previewLines !== null
            ? h(
                'details',
                { className: 'dsh-team-details' },
                h('summary', { className: 'dsh-team-details-summary' }, t('previewToggle')),
                h('p', { className: 'dsh-team-hint is-plain' }, t('previewNote')),
                h(
                  'pre',
                  { className: 'dsh-team-pre' },
                  ...previewLines.flatMap((parts, index) => [...renderParts(parts, t, `line-${index}`), '\n']),
                ),
              )
            : h('p', { className: 'dsh-team-hint is-plain' }, t('previewEmpty')),
        ),
      ]

      const rolesNodes = [
        h(
          Card,
          { key: 'roles', title: t('rolesLabel'), count: `${chosen.length}/${ROLES.length}`, titleAttr: t('rolesHint') },
          h('p', { className: 'dsh-team-hint is-plain' }, t('rolesTabHint')),
          h('p', { className: 'dsh-team-hint is-plain' }, t('modelFieldHint')),
          h(
            'datalist',
            { id: 'dsh-team-provider-hints' },
            ...PROVIDER_HINTS.map((value) => h('option', { key: value, value })),
          ),
          h(
            'datalist',
            { id: 'dsh-team-model-hints' },
            ...MODEL_HINTS.map((value) => h('option', { key: value, value })),
          ),
          h(
            'div',
            { className: 'dsh-team-roles' },
            ...ROLES.map((role) =>
              h(RoleOption, {
                key: role.id,
                role,
                t,
                checked: roles[role.id] === true,
                model: roleModels[role.id],
                onToggle: toggleRole,
                onModelChange: changeRoleModel,
              }),
            ),
          ),
        ),
        h(
          Card,
          { key: 'plan', title: t('planLabel'), titleAttr: t('titleDependencies') },
          plan.length === 0
            ? h('p', { className: 'dsh-team-hint is-plain' }, t('planEmpty'))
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
                          h(
                            'span',
                            {
                              key: role.id,
                              className: 'dsh-team-plan-chip',
                              'data-model-tier': role.modelTier,
                              title: t('modelTierHint'),
                            },
                            `${t(role.labelKey)} · ${t(modelTierKey(role.modelTier))}`,
                          ),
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
          h(
            'label',
            { className: 'dsh-team-check', title: t('titleParallel') },
            h('input', {
              type: 'checkbox',
              checked: parallel,
              onChange: (event) => {
                setParallel(event.target.checked)
                resetApproval()
              },
            }),
            h('span', { className: 'dsh-team-check-text' }, t('parallelLabel')),
          ),
          h('p', { className: 'dsh-team-hint is-plain' }, t('parallelHint')),
          h('p', { className: 'dsh-team-hint' }, t('planHint')),
        ),
        h(
          Card,
          { key: 'presets', title: t('presetsLabel'), count: presets.length, titleAttr: t('presetsHint') },
          h('p', { className: 'dsh-team-hint is-plain' }, t('presetsHint')),
          h(
            'label',
            { className: 'dsh-team-value', title: t('titlePresetName') },
            h('span', { className: 'dsh-team-value-label' }, t('presetNameLabel')),
            h('input', {
              className: 'dsh-team-input',
              type: 'text',
              value: presetName,
              maxLength: PRESET_NAME_MAX,
              placeholder: t('presetNamePlaceholder'),
              title: t('titlePresetName'),
              'aria-label': t('presetNameLabel'),
              'data-preset-name': true,
              onChange: (event) => setPresetName(event.target.value),
            }),
          ),
          h(
            'div',
            { className: 'dsh-team-row' },
            h(
              'button',
              { type: 'button', className: 'dsh-team-btn is-primary', title: t('titleSavePreset'), 'data-preset-save': true, onClick: savePreset },
              t('savePreset'),
            ),
          ),
          presets.length === 0
            ? h('p', { className: 'dsh-team-hint is-plain' }, t('presetsEmpty'))
            : h(
                'div',
                { className: 'dsh-team-user-list dsh-team-preset-list' },
                ...presets.map((entry) =>
                  h(PresetRow, {
                    key: entry.id,
                    entry,
                    t,
                    editing: editingPresetId === entry.id,
                    draftName: presetDraftName,
                    pendingDelete: pendingPresetDeleteId === entry.id,
                    onApply: applyPreset,
                    onRenameStart: startRenamePreset,
                    onRenameDraft: setPresetDraftName,
                    onRenameSave: saveRenamePreset,
                    onRenameCancel: () => {
                      setEditingPresetId('')
                      setPresetDraftName('')
                    },
                    onDelete: (item) => {
                      setPendingPresetDeleteId(item.id)
                      notify(t('titlePresetConfirmDelete'))
                    },
                    onConfirmDelete: deletePreset,
                    onCancelDelete: () => {
                      setPendingPresetDeleteId('')
                      notify('')
                    },
                  }),
                ),
              ),
        ),
        h(
          Card,
          { key: 'checklist', title: t('checklistLabel'), count: `${progress.checked}/${progress.total}`, titleAttr: t('titleChecklist') },
          h(
            'div',
            { className: 'dsh-team-row' },
            h('span', { className: 'dsh-team-progress', title: t('titleChecklist') }, `${t('checklistProgress')}: ${progress.checked}/${progress.total}`),
            h(
              'button',
              { type: 'button', className: 'dsh-team-btn is-small', title: t('checklistReset'), onClick: resetChecklist },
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
          'div',
          { className: 'dsh-team-row', key: 'back' },
          h(
            'button',
            { type: 'button', className: 'dsh-team-btn is-primary', title: t('titleBackToBuild'), onClick: () => switchTab('build') },
            t('backToBuild'),
          ),
        ),
      ]

      const templateNodes = [
        h(
          Card,
          { key: 'save', title: t('saveCurrentLabel'), titleAttr: t('titleSaveTemplate') },
          h('p', { className: 'dsh-team-hint is-plain' }, t('saveTemplateHint')),
          hasTask ? null : h('p', { className: 'dsh-team-hint is-plain' }, t('saveNeedsTask')),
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
              { type: 'button', className: 'dsh-team-btn is-primary', title: t('titleSaveTemplate'), onClick: saveTemplate },
              t('saveTemplate'),
            ),
            h(
              'button',
              { type: 'button', className: 'dsh-team-btn', title: t('titleBackToBuild'), onClick: () => switchTab('build') },
              t('backToBuild'),
            ),
          ),
        ),
        h(
          Card,
          { key: 'my', title: t('myTemplatesLabel'), count: userTemplates.length, titleAttr: t('templatesTabHint') },
          h('p', { className: 'dsh-team-hint is-plain' }, t('myTemplatesIntro')),
          h(
            'div',
            { className: 'dsh-team-row' },
            h(
              'button',
              { type: 'button', className: 'dsh-team-btn is-small', title: t('titleExportTemplates'), onClick: () => void exportUserTemplates() },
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
            h(
              'button',
              { type: 'button', className: 'dsh-team-btn is-small', title: t('titleRefresh'), onClick: refresh },
              t('refresh'),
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
      ]

      const historyNodes = [
        h(
          Card,
          { key: 'history', title: t('historyLabel'), count: history.length, titleAttr: t('titleHistory') },
          h('p', { className: 'dsh-team-hint is-plain' }, t('historyTabHint')),
          h(
            'div',
            { className: 'dsh-team-row dsh-team-archive-bar' },
            h(
              'label',
              { className: 'dsh-team-check', title: t('archiveToggleHint') },
              h('input', {
                type: 'checkbox',
                checked: showArchive,
                'aria-controls': 'dsh-team-archive',
                'aria-expanded': showArchive,
                'data-archive-toggle': true,
                onChange: (event) => setShowArchive(event.target.checked),
              }),
              h('span', { className: 'dsh-team-check-text' }, formatText(t('archiveToggle'), { count: historyArchive.length })),
            ),
          ),
          runningCount > 0
            ? h(
                'p',
                {
                  className: 'dsh-team-live-summary',
                  'data-live-count': runningCount,
                  title: t('liveHint'),
                },
                h('span', { className: 'dsh-team-live-summary-dot', 'aria-hidden': 'true' }),
                formatText(t('liveRunningCount'), { count: runningCount }),
              )
            : null,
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
                    onOpen: (entry) => openSession(entry.sessionId),
                    onArchive: archiveEntry,
                    showArchive,
                    sessionList,
                  }),
                ),
              ),
          showArchive !== true
            ? null
            : h(
                'div',
                { className: 'dsh-team-archive', id: 'dsh-team-archive', 'data-archive-count': historyArchive.length },
                h('h3', { className: 'dsh-team-archive-title' }, `${t('archiveLabel')} (${historyArchive.length})`),
                h('p', { className: 'dsh-team-hint is-plain' }, t('archiveHint')),
                historyArchive.length === 0
                  ? h('p', { className: 'dsh-team-hint is-plain' }, t('archiveEmpty'))
                  : h(
                      'ul',
                      { className: 'dsh-team-archive-list' },
                      ...historyArchive.map((entry, index) => {
                        const brief = String(entry.task ?? '').trim().replace(/\s+/g, ' ');
                        const taskBrief = brief.length > 80 ? `${brief.slice(0, 79)}…` : brief
                        const status = STATUS_BY_ID.get(normalizeStatus(entry.status))
                        return h(
                          'li',
                          { key: `${entry.at}-${index}`, className: 'dsh-team-archive-row', 'data-archive-item': entry.at },
                          h(
                            'div',
                            { className: 'dsh-team-archive-head' },
                            h('span', { className: 'dsh-team-board-time' }, formatClock(entry.archivedAt ?? entry.at)),
                            status === undefined
                              ? null
                              : h('span', { className: 'dsh-team-archive-status' }, t(status.labelKey)),
                            h(
                              'button',
                              {
                                type: 'button',
                                className: 'dsh-team-btn is-small',
                                title: `${t('titleArchiveRestore')}: ${taskBrief}`,
                                'aria-label': `${t('archiveRestore')}: ${taskBrief}`,
                                'data-archive-restore': entry.at,
                                onClick: () => restoreArchived(entry),
                              },
                              t('archiveRestore'),
                            ),
                          ),
                          h('p', { className: 'dsh-team-board-text', title: entry.task }, entry.task),
                        )
                      }),
                    ),
              ),
        ),
        backButton('history-back'),
      ]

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
        ),
        h(
          'div',
          { className: 'dsh-team-tabs', role: 'tablist', 'aria-label': t('tabsLabel') },
          ...TABS.map((item) =>
            h(
              'button',
              {
                key: item.id,
                type: 'button',
                role: 'tab',
                id: `dsh-team-tab-${item.id}`,
                'aria-selected': activeTab === item.id,
                'aria-controls': `dsh-team-panel-${item.id}`,
                className: activeTab === item.id ? 'dsh-team-tab is-active' : 'dsh-team-tab',
                title: t(item.hintKey),
                'data-tab': item.id,
                onClick: () => switchTab(item.id),
              },
              t(item.labelKey),
              item.id === 'history' && runningCount > 0
                ? h(
                    'span',
                    {
                      className: 'dsh-team-tab-live',
                      'data-live': 'running',
                      title: formatText(t('liveRunningCount'), { count: runningCount }),
                      'aria-label': formatText(t('liveRunningCount'), { count: runningCount }),
                    },
                    String(runningCount),
                  )
                : null,
            ),
          ),
        ),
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
        h(
          'div',
          {
            className: 'dsh-team-panel',
            role: 'tabpanel',
            id: `dsh-team-panel-${activeTab}`,
            'aria-labelledby': `dsh-team-tab-${activeTab}`,
            'data-tab': activeTab,
          },
          activeTab === 'build'
            ? buildNodes
            : activeTab === 'roles'
              ? rolesNodes
              : activeTab === 'templates'
                ? templateNodes
                : historyNodes,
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
      return h(TeamPage, props)
    }

    /**
     * Собственная main-панель: клик в левой панели показывает только сборку
     * задания командой — тот же компонент, что и в карточке плагина.
     */
    function TeamPanelPage(props) {
      return h(TeamPage, props)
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
      teamContext = ctx
      const registerLocale = () => {
        try {
          return ctx.locale.register(NS, { en, ru })
        } catch (error) {
          // HMR заменяет модуль поверх прежнего экземпляра. Словарь старой
          // версии мог остаться без disposer — не теряем из-за него панель.
          if (!String(error?.message ?? error).includes(`locale namespace "${NS}" already has locale`)) throw error
          return () => {}
        }
      }
      if (typeof ctx.effect === 'function') ctx.effect(registerLocale, 'dsh-team: locale dictionaries')
      else registerLocale()
      hostTranslate = ctx.locale.bind(NS)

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
    exports.usedPlaceholders = usedPlaceholders
    exports.formatText = formatText
    exports.buildPlan = buildPlan
    exports.normalizeRoles = normalizeRoles
    exports.selectedRoles = selectedRoles
    exports.todayIso = todayIso
    exports.placeholderValues = placeholderValues
    exports.buildHistoryEntry = buildHistoryEntry
    exports.advanceStatus = advanceStatus
    exports.liveStatus = liveStatus
    exports.promoteRunningHistory = promoteRunningHistory
    exports.countRunning = countRunning
    exports.modelTierKey = modelTierKey
    exports.roleWithTier = roleWithTier
    exports.historyGroups = historyGroups
    exports.normalizeStatus = normalizeStatus
    exports.readHistory = readHistory
    exports.writeHistory = writeHistory
    exports.addHistoryEntry = addHistoryEntry
    exports.readHistoryArchive = readHistoryArchive
    exports.writeHistoryArchive = writeHistoryArchive
    exports.moveToArchive = moveToArchive
    exports.restoreFromArchive = restoreFromArchive
    exports.HISTORY_LIMIT = HISTORY_LIMIT
    exports.HISTORY_ARCHIVE_LIMIT = HISTORY_ARCHIVE_LIMIT
    exports.PRESET_LIMIT = PRESET_LIMIT
    exports.planSignature = planSignature
    exports.normalizeModelValue = normalizeModelValue
    exports.modelFieldError = modelFieldError
    exports.normalizeRoleModels = normalizeRoleModels
    exports.compactRoleModels = compactRoleModels
    exports.roleModelLine = roleModelLine
    exports.readRoleModels = readRoleModels
    exports.writeRoleModels = writeRoleModels
    exports.readSettings = readSettings
    exports.writeSettings = writeSettings
    exports.normalizePresetName = normalizePresetName
    exports.normalizePresets = normalizePresets
    exports.presetFromState = presetFromState
    exports.readPresets = readPresets
    exports.writePresets = writePresets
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
    exports.TABS = TABS
    exports.TASK_TEMPLATES = TASK_TEMPLATES
    exports.TASK_PROMPTS = TASK_PROMPTS
    exports.CSS = CSS
    return module.exports
  },
})
