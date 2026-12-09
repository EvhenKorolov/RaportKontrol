'use strict';
/* Дополнительные возможности:
   главный экран, режим «неделя», перетаскивание рапорта на другой день, массовые действия,
   метки, корзина, журнал изменений, справочник служб (свой норматив, ответственный, телефон),
   текст напоминания службе, печать / Word, недельная сводка, импорт из Excel, горячие клавиши, светлая тема.
   Файл подключается до app.js: здесь только объявления, вызываются они из app.js. */

/* ================= Переводы ================= */
Object.assign(I18N.ru, {
  navHome: 'Главная', homeHello: 'Сводка на сегодня', hAttention: 'Требует внимания', hAttentionHint: 'Ведомости с истёкшим сроком — по службам',
  hSoon: 'Ближайшие сроки', hSoonHint: 'Срок истекает в ближайшие 5 дней', hRecent: 'Последние поступления', hRecentHint: 'Ведомости за 7 дней',
  hToPack: 'Готово к архиву', hNoOrder: 'Выполнены, но без приказа', hAllGood: 'Всё в порядке — просроченных ведомостей нет',
  hNothingSoon: 'В ближайшие дни сроки не истекают', hNoRecent: 'За неделю ведомостей не поступало',
  kOverdueSvc: 'Просрочено ведомостей', kSoon: 'Истекает за 5 дней', kWaiting: 'Ждём ведомостей', kNoOrderDone: 'Без приказа (выполнены)',
  inDays: n => n <= 0 ? 'сегодня' : n === 1 ? 'завтра' : `через ${n} ${pluralRu(n, 'день', 'дня', 'дней')}`,
  lateBy: n => `просрочено на ${n} ${pluralRu(n, 'день', 'дня', 'дней')}`,
  hWeek: 'Неделя', hWeekRange: (a, b) => `${a} – ${b}`, wSent: 'Отправлено рапортов', wRecv: 'Получено ведомостей', wDone: 'Выполнено рапортов', wNewLate: 'Новых просрочек',
  printSummary: 'Сводка за неделю', remindAll: 'Напоминание', remindOne: 'Скопировать текст напоминания службе', copied: 'Текст скопирован — вставьте его в сообщение (Ctrl+V)',
  remindText: o => `${o.svc}: ${o.rep} от ${o.sent}${o.title ? ` («${o.title}»)` : ''} — ведомость пока не получена, прошло ${o.days} ${pluralRu(o.days, 'день', 'дня', 'дней')}.`
    + (o.norm ? (o.late ? ` Срок по нормативу (${o.norm} дн.) истёк ${o.due}.` : ` Срок по нормативу — до ${o.due}.`) : '') + ' Прошу предоставить ведомость.',
  remindMany: (svc, n) => `${svc}: не получены ведомости (рапортов: ${n}):`,
  remindLine: o => `• ${o.rep} от ${o.sent} — прошло ${o.days} дн.${o.norm ? (o.late ? `, срок истёк ${o.due}` : `, срок до ${o.due}`) : ''}`,
  remindEnd: 'Прошу предоставить ведомости.',
  calMonthMode: 'Месяц', calWeekMode: 'Неделя', weekTitle: (a, b, y) => `${a} – ${b} ${y}`,
  moveAsk: (n, a, b) => `Перенести «${n}» с ${a} на ${b}?\nДата отправки изменится, сроки пересчитаются.`, moveBtn: 'Перенести', moved: d => `Дата отправки изменена на ${d}`,
  dragHint: 'Перетащите на другой день, чтобы изменить дату отправки',
  selected: n => `Выбрано: ${n}`, selAll: 'Выбрать все', selNone: 'Снять выбор', bulkRecv: 'Получено', bulkRecvTip: 'Поставить дату получения всем службам выбранных рапортов, у которых её ещё нет',
  bulkRecvAsk: (n, d) => `Поставить дату получения ${d} всем службам без даты в ${n} ${pluralRu(n, 'рапорте', 'рапортах', 'рапортах')}?`, bulkRecvDone: n => `Дата получения поставлена: ${n} ${pluralRu(n, 'служба', 'службы', 'служб')}`,
  bulkPack: 'Собрать пакеты', bulkExcel: 'В Excel', bulkPrint: 'Печать / Word', bulkRemind: 'Напоминания', bulkDel: 'В корзину',
  bulkDelAsk: n => `Переместить в корзину ${n} ${pluralRu(n, 'рапорт', 'рапорта', 'рапортов')}? Их можно восстановить в течение 30 дней.`, bulkPacked: n => `Пакетов собрано: ${n}`,
  bulkNoPending: 'У выбранных рапортов нет ожидаемых ведомостей',
  fTags: 'Метки', fTagsPh: 'например: списание, ремонт, ГСМ (через запятую)', dpToggle: 'Панель дня и месяца', hCharts: 'Графики', foldAll: 'Свернуть всё', unfoldAll: 'Развернуть всё', foldHint: 'Свернуть / развернуть', dockHide: 'Свернуть панель', dockShow: 'Развернуть панель', nCols: n => n + ' колонки', bdOpen: 'В работе', bdLate: 'Просрочены', bdNoOrd: 'Выполнены, ждут приказ', bdClosed: 'Закрыты', bdEmpty: 'Пусто', dockToday: 'создано сегодня', cmdNew: 'Создать', cmdQuick: 'Новый рапорт', cmdQuickHint: 'дата и службы распознаются', gcalTitle: 'Google Календарь', gcalHint: 'События рапортов попадают в ваш Google Календарь: отправка рапорта, получение ведомости, сборка пакета. Когда собраны все ведомости, а приказа ещё нет, в календаре появляется напоминание «Сделать приказ» на 9:00 — оно переносится на каждый следующий день, пока приказ не прикреплён.',
    gcalSteps: ['Откройте console.cloud.google.com и создайте проект (любое название).', '«APIs & Services → Library»: найдите и включите Google Calendar API.', '«OAuth consent screen»: тип External, заполните название и свою почту; в «Audience» нажмите «Publish app» — иначе Google будет требовать вход заново раз в неделю.', '«Credentials → Create credentials → OAuth client ID», тип «Desktop app».', 'Скопируйте сюда Client ID и Client secret и нажмите «Подключить». Если Google предупредит «приложение не проверено» — «Дополнительно → Перейти»: это ваше собственное приложение.'],
    gcalSetup: 'Как получить Client ID (один раз, ~5 минут)', gcalOneClick: 'Нажмите кнопку — откроется браузер, войдите в Google и разрешите доступ к календарю. Больше ничего делать не нужно.', gcalNeedKey: 'Для подключения нужен ключ Google-приложения (делается один раз). Нажмите «Открыть Google Cloud» — откроются нужные страницы по порядку; в конце нажмите «Download JSON». Программа сама найдёт скачанный файл в «Загрузках» — просто нажмите «Подключить» ещё раз.', gcalConsole: 'Открыть Google Cloud', gcalKey: 'Выбрать файл ключа…', gcalManual: 'Ввести Client ID вручную', gcalId: 'Client ID', gcalSecret: 'Client secret', gcalConnect: 'Подключить Google Календарь', gcalWaiting: 'Завершите вход в браузере…', gcalConnected: 'Google Календарь подключён', gcalAs: x => `Подключён: ${x}`, gcalOff: 'Отключить', gcalOffAsk: 'Отключить Google Календарь? События, уже созданные в календаре, останутся там.',
    gcalSync: 'Синхронизировать', gcalHistory: 'Выгрузить всю историю', gcalHistoryAsk: 'Добавить в календарь события всех прежних рапортов, а не только новых?', gcalCal: 'Календарь (ID; пусто — основной)',
    gcalRep: 'Рапорт отправлен', gcalSvc: 'Ведомость получена', gcalPack: 'Пакет собран', gcalOrd: 'Напоминание «Сделать приказ»', gcalNever: 'Ещё не синхронизировался', gcalLast: x => `Синхронизация: ${x}`, gcalErr: x => `Ошибка: ${x}`,
    setWorkdays: 'Считать срок в рабочих днях (суббота и воскресенье не входят)', escT1: 'Напомнить', escT2: 'Повторно', escT3: 'Доложить командиру', escHint: 'Уровень по дням просрочки: до 6 — напомнить, 7–13 — повторное напоминание, 14 и больше — доложить командиру', tagClear: 'Убрать все метки', tagAdd: 'Добавить:', tagDel: 'Убрать метку', dockLate: 'просроченных рапортов', tagsAll: 'Все', tagsTitle: 'Метки',
  movedToTrash: 'Перемещено в корзину', undo: 'Отменить', restored: 'Восстановлено',
  setLook: 'Оформление и поиск', setTheme: 'Тема', themesDark: 'Тёмные', themesLight: 'Светлые', themeAuto: 'Как в Windows',
  themeAutoHint: 'Тёмная или светлая — по режиму Windows. Выберите по одной теме в каждом ряду.',
  setOcr: 'Распознавать сканы (PDF-картинки, фото) для поиска по содержимому', setOcrHint: 'Встроенное распознавание текста Windows, работает без интернета. Скан страницы читается 1–2 секунды; лучше всего — с установленным языковым пакетом (русский или украинский).',
  setWeekly: 'Недельная сводка: каждый понедельник — уведомление «что пришло за неделю и что просрочено»',
  setDir: 'Справочник служб', setDirHint: 'Свой норматив срока (пусто — общий), ответственный и телефон. Подсказка «кому звонить» видна в карточке рапорта и на главной.',
  dirName: 'Служба', dirNorm: 'Норматив, дн.', dirPerson: 'Ответственный', dirPhone: 'Телефон', dirNote: 'Примечание', dirSaved: 'Справочник сохранён',
  setImport: 'Импорт из Excel', setImportHint: 'Загрузить старый журнал рапортов разом: программа сама найдёт столбцы «номер», «дата отправки», «тема», «службы», «дата получения», «приказ», а вы проверите перед загрузкой.',
  importBtnX: 'Выбрать файл Excel…',
  setTrash: 'Корзина', setTrashHint: 'Удалённые рапорты и открепленные файлы хранятся 30 дней, потом удаляются сами. Файлы на диске не трогаются.',
  trashEmpty: 'Корзина пуста', trashRestore: 'Восстановить', trashPurge: 'Удалить навсегда', trashClear: 'Очистить корзину',
  trashPurgeAsk: n => `Удалить навсегда «${n}»? Восстановить будет нельзя.`, trashClearAsk: n => `Удалить навсегда все записи корзины (${n})? Восстановить будет нельзя.`,
  trashLeft: n => `удалится через ${n} ${pluralRu(n, 'день', 'дня', 'дней')}`, trashReport: 'Рапорт', trashFile: 'Файл',
  setHistory: 'Журнал изменений', histFilter: 'Фильтр по журналу…', histEmpty: 'Записей пока нет', histCard: 'История изменений',
  hist: { cloud: 'копия в OneDrive', extend: 'срок службы', remind: 'напоминание', create: 'создан', edit: 'изменён', delete: 'удалён в корзину', restore: 'восстановлен из корзины', restore_file: 'файл восстановлен', received: 'дата получения',
    order_date: 'дата приказа', attach: 'прикреплён файл', unlink: 'файл откреплён', pack: 'собран пакет', unpack: 'пакет отменён', move_date: 'перенесена дата отправки', import: 'импорт из Excel' },
  docPrint: 'Печать / сохранить в PDF', docWord: 'Сохранить для Word (.doc)', docInventory: 'Опись пакета', docSaved: p => `Сохранено: ${p}`,
  invTitle: 'ОПИСЬ ДОКУМЕНТОВ ПАКЕТА', invNo: '№', invDoc: 'Документ', invFile: 'Файл', invDate: 'Дата', invReportDoc: 'Рапорт', invSheet: s => `Ведомость — ${s}`, invOrder: 'Приказ',
  invNoFile: 'файл не прикреплён', invMade: 'Составил', invTotal: n => `Всего документов: ${n}`, printedAt: d => `Сформировано: ${d}`,
  selListTitle: 'Список рапортов', thSvcDone: 'Получено', thOrderShort: 'Приказ',
  weeklyTitle: (r, l) => `Сводка за неделю: получено ${r}, просрочено ${l}`, weeklyBody: o => `Отправлено рапортов: ${o.sent}\nПолучено ведомостей: ${o.recv}\nВыполнено рапортов: ${o.done}\nПросрочено сейчас: ${o.late}`,
  wsTitle: 'СВОДКА ЗА НЕДЕЛЮ', wsRecv: 'Получены ведомости', wsLate: 'Просрочены (на сегодня)', wsSent: 'Отправлены рапорты',
  impTitle: 'Импорт рапортов из Excel', impSheet: 'Лист', impHead: 'Строка заголовков', impCols: 'Столбцы', impField: {
    number: 'Номер рапорта', sent: 'Дата отправки', title: 'Тема', services: 'Службы', received: 'Дата получения', order: 'Дата приказа', note: 'Примечание', tags: 'Метки' },
  impNone: '— нет —', impPreview: n => `Будет загружено рапортов: ${n}`, impSkipDup: 'Пропускать рапорты, которые уже есть (тот же номер и дата)',
  impDup: 'уже есть', impGo: n => `Загрузить ${n}`, impDone: n => `Загружено рапортов: ${n}`, impNoDate: n => `Строк без даты отправки (пропущены): ${n}`,
  impNeedDate: 'Укажите столбец с датой отправки', impMore: n => `…и ещё ${n}`,
  keysTitle: 'Горячие клавиши', keysBtn: 'Горячие клавиши (F1)',
  keys: [['← →', 'предыдущий / следующий месяц (неделя)'], ['T', 'сегодня'], ['W', 'месяц / неделя'], ['N', 'новый рапорт'], ['1–6', 'Главная, Календарь, Календарь рапортов, Рапорты, Отчёты, Настройки'],
    ['Ctrl+K', 'быстрые команды: разделы, рапорты, темы, напоминания'], ['Ctrl+F', 'поиск'], ['Esc', 'закрыть окно / очистить поиск'], ['? F1', 'эта подсказка']],
  modeLight: 'Светлая', modeDark: 'Тёмная', modeTitle: 'Светлая / тёмная тема',
  showList: 'Показать список', cloudTitle: 'Копии пакетов в OneDrive', cloudDir: 'Папка OneDrive', cloudPick: 'Выбрать…',
  cloudUse: p => `Взять OneDrive: ${p}`, cloudNoOd: 'OneDrive на этом компьютере не найден — выберите любую папку (облако, флешка, сетевой диск).',
  cloudAuto: 'Копировать в OneDrive сразу после сборки пакета', cloudAll: 'Скопировать все пакеты',
  cloudHint: 'Собранные пакеты копируются целиком в отдельную папку; OneDrive сам выгрузит их в облако. Повторная копия заменяет прежнюю.',
  cloudBtn: 'Копия в OneDrive', cloudRefresh: 'Обновить копию', cloudNone: 'Копии в OneDrive нет', cloudAt: d => `копия в OneDrive от ${d}`,
  cloudStale: 'пакет изменился после копирования', cloudDone: n => `Скопировано в OneDrive: ${n} файл(ов)`,
  cloudAllDone: (n, f) => `Скопировано пакетов: ${n}` + (f ? ` · ошибок: ${f}` : ''), cloudNeedDir: 'Сначала укажите папку OneDrive в настройках',
  hSheetsGot: 'получено', hReportsClosed: 'закрыто', hPicture: 'Общая картина', hSheets: 'Ведомости', hReports: 'Рапорты и приказы', hBySvc: 'По службам', hBySvcHint: 'щелчок — рапорты службы',
  hMonthly: 'Динамика по месяцам', hTodo: 'Что стоит сделать', hTodoNone: 'Срочных дел нет — всё под контролем',
  hRem: 'Напоминания', hRemHint: 'кому и когда напоминали', hRemNone: 'Напоминаний ещё не было — кнопка «📋 Напоминание» запишет первое',
  rDoneOrd: 'выполнены, приказ есть', rDoneNoOrd: 'выполнены, без приказа', rOpen: 'в работе', rLate: 'просрочены',
  tdRemind: (svc, n, last) => `${svc}: просрочено ведомостей — ${n}` + (last ? `, последнее напоминание ${last}` : ', напоминаний не было'),
  tdSoon: n => `Срок истекает в ближайшие 5 дней: ${n} ведомост(ей) — напомните заранее`,
  tdNoOrder: n => `Выполнены, но без приказа: ${n} рапорт(ов)`, tdNoFile: n => `Нет файла рапорта: ${n}`,
  tdPack: n => `Готовы к архиву, пакет не собран: ${n}`, tdCloud: n => `Пакеты без свежей копии в OneDrive: ${n}`,
  tdDueSoon: n => `Продлённый срок истекает в ближайшие 3 дня: ${n}`,
  tdRemindBtn: 'Напомнить', tdShow: 'Показать', tdPackAll: 'Собрать все', tdCopyAll: 'Скопировать',
  remindLogged: 'отмечено в журнале напоминаний', remindN: n => `напомнено ${n}×`, remindLast: d => `посл. ${d}`,
  remHist: 'Напоминания', remAdd: 'Отметить', remNotePh: 'как и кому: звонок, письмо, ФИО…', remNone: 'Напоминаний ещё не было',
  remTip: 'Журнал напоминаний этой службе', remDel: 'Удалить запись',
  dueExtend: 'Продлить срок', dueTo: d => `срок продлён до ${d}`, dueNormal: d => `срок до ${d}`, dueReset: 'по нормативу',
  dueReasonPh: 'причина (необязательно)', dueSave: 'Сохранить', dueSaved: 'Срок изменён', dueExtTip: 'Срок продлён',
  cmdPh: 'Команда, раздел, рапорт или служба…', cmdNone: 'Ничего не найдено', cmdGo: 'Перейти', cmdAct: 'Действие', cmdRep: 'Рапорт',
  cmdTheme: 'Тема', cmdRemind: n => `Напоминание службе ${n}`, cmdToday: 'Календарь: сегодня', cmdWeek: 'Календарь: месяц / неделя',
  cmdPrintWeek: 'Печать сводки за неделю', cmdHint: '↑↓ выбрать · Enter выполнить · Esc закрыть',
  sdOcr: 'скан', svcNormOwn: n => `свой норматив ${n} дн.`, contactTip: 'Кому звонить',
});
Object.assign(I18N.uk, {
  navHome: 'Головна', homeHello: 'Зведення на сьогодні', hAttention: 'Потребує уваги', hAttentionHint: 'Відомості з простроченим строком — за службами',
  hSoon: 'Найближчі строки', hSoonHint: 'Строк спливає протягом 5 днів', hRecent: 'Останні надходження', hRecentHint: 'Відомості за 7 днів',
  hToPack: 'Готово до архіву', hNoOrder: 'Виконані, але без наказу', hAllGood: 'Усе гаразд — прострочених відомостей немає',
  hNothingSoon: 'Найближчими днями строки не спливають', hNoRecent: 'За тиждень відомостей не надходило',
  kOverdueSvc: 'Прострочено відомостей', kSoon: 'Спливає за 5 днів', kWaiting: 'Чекаємо відомостей', kNoOrderDone: 'Без наказу (виконані)',
  inDays: n => n <= 0 ? 'сьогодні' : n === 1 ? 'завтра' : `через ${n} ${pluralRu(n, 'день', 'дні', 'днів')}`,
  lateBy: n => `прострочено на ${n} ${pluralRu(n, 'день', 'дні', 'днів')}`,
  hWeek: 'Тиждень', wSent: 'Надіслано рапортів', wRecv: 'Отримано відомостей', wDone: 'Виконано рапортів', wNewLate: 'Нових прострочень',
  printSummary: 'Зведення за тиждень', remindAll: 'Нагадування', remindOne: 'Скопіювати текст нагадування службі', copied: 'Текст скопійовано — вставте його в повідомлення (Ctrl+V)',
  remindText: o => `${o.svc}: ${o.rep} від ${o.sent}${o.title ? ` («${o.title}»)` : ''} — відомість досі не отримано, минуло ${o.days} ${pluralRu(o.days, 'день', 'дні', 'днів')}.`
    + (o.norm ? (o.late ? ` Строк за нормативом (${o.norm} дн.) сплив ${o.due}.` : ` Строк за нормативом — до ${o.due}.`) : '') + ' Прошу надати відомість.',
  remindMany: (svc, n) => `${svc}: не отримано відомостей (рапортів: ${n}):`,
  remindLine: o => `• ${o.rep} від ${o.sent} — минуло ${o.days} дн.${o.norm ? (o.late ? `, строк сплив ${o.due}` : `, строк до ${o.due}`) : ''}`,
  remindEnd: 'Прошу надати відомості.',
  calMonthMode: 'Місяць', calWeekMode: 'Тиждень',
  moveAsk: (n, a, b) => `Перенести «${n}» з ${a} на ${b}?\nДата відправлення зміниться, строки буде перераховано.`, moveBtn: 'Перенести', moved: d => `Дату відправлення змінено на ${d}`,
  dragHint: 'Перетягніть на інший день, щоб змінити дату відправлення',
  selected: n => `Вибрано: ${n}`, selAll: 'Вибрати всі', selNone: 'Зняти вибір', bulkRecv: 'Отримано', bulkRecvTip: 'Поставити дату отримання всім службам вибраних рапортів, у яких її ще немає',
  bulkRecvAsk: (n, d) => `Поставити дату отримання ${d} всім службам без дати в ${n} ${pluralRu(n, 'рапорті', 'рапортах', 'рапортах')}?`, bulkRecvDone: n => `Дату отримання поставлено: ${n} ${pluralRu(n, 'служба', 'служби', 'служб')}`,
  bulkPack: 'Зібрати пакети', bulkExcel: 'В Excel', bulkPrint: 'Друк / Word', bulkRemind: 'Нагадування', bulkDel: 'У кошик',
  bulkDelAsk: n => `Перемістити в кошик ${n} ${pluralRu(n, 'рапорт', 'рапорти', 'рапортів')}? Їх можна відновити протягом 30 днів.`, bulkPacked: n => `Пакетів зібрано: ${n}`,
  bulkNoPending: 'У вибраних рапортах немає очікуваних відомостей',
  fTags: 'Мітки', fTagsPh: 'наприклад: списання, ремонт, ПММ (через кому)', dpToggle: 'Панель дня і місяця', hCharts: 'Графіки', foldAll: 'Згорнути все', unfoldAll: 'Розгорнути все', foldHint: 'Згорнути / розгорнути', dockHide: 'Згорнути панель', dockShow: 'Розгорнути панель', nCols: n => n + ' колонки', bdOpen: 'В роботі', bdLate: 'Прострочені', bdNoOrd: 'Виконані, чекають наказ', bdClosed: 'Закриті', bdEmpty: 'Порожньо', dockToday: 'створено сьогодні', cmdNew: 'Створити', cmdQuick: 'Новий рапорт', cmdQuickHint: 'дата і служби розпізнаються', gcalTitle: 'Google Календар', gcalHint: 'Події рапортів потрапляють у ваш Google Календар: відправлення рапорту, отримання відомості, збирання пакета. Коли зібрано всі відомості, а наказу ще немає, у календарі з’являється нагадування «Зробити наказ» на 9:00 — воно переноситься на кожен наступний день, доки наказ не прикріплено.',
    gcalSteps: ['Відкрийте console.cloud.google.com і створіть проєкт (будь-яка назва).', '«APIs & Services → Library»: знайдіть і ввімкніть Google Calendar API.', '«OAuth consent screen»: тип External, заповніть назву та свою пошту; в «Audience» натисніть «Publish app» — інакше Google вимагатиме вхід заново раз на тиждень.', '«Credentials → Create credentials → OAuth client ID», тип «Desktop app».', 'Скопіюйте сюди Client ID і Client secret та натисніть «Підключити». Якщо Google попередить «застосунок не перевірено» — «Додатково → Перейти»: це ваш власний застосунок.'],
    gcalSetup: 'Як отримати Client ID (один раз, ~5 хвилин)', gcalOneClick: 'Натисніть кнопку — відкриється браузер, увійдіть у Google і дозвольте доступ до календаря. Більше нічого робити не потрібно.', gcalNeedKey: 'Для підключення потрібен ключ Google-застосунку (робиться один раз). Натисніть «Відкрити Google Cloud» — відкриються потрібні сторінки по черзі; наприкінці натисніть «Download JSON». Програма сама знайде завантажений файл у «Завантаженнях» — просто натисніть «Підключити» ще раз.', gcalConsole: 'Відкрити Google Cloud', gcalKey: 'Вибрати файл ключа…', gcalManual: 'Ввести Client ID вручну', gcalId: 'Client ID', gcalSecret: 'Client secret', gcalConnect: 'Підключити Google Календар', gcalWaiting: 'Завершіть вхід у браузері…', gcalConnected: 'Google Календар підключено', gcalAs: x => `Підключено: ${x}`, gcalOff: 'Відключити', gcalOffAsk: 'Відключити Google Календар? Події, уже створені в календарі, залишаться там.',
    gcalSync: 'Синхронізувати', gcalHistory: 'Вивантажити всю історію', gcalHistoryAsk: 'Додати до календаря події всіх попередніх рапортів, а не лише нових?', gcalCal: 'Календар (ID; порожньо — основний)',
    gcalRep: 'Рапорт відправлено', gcalSvc: 'Відомість отримано', gcalPack: 'Пакет зібрано', gcalOrd: 'Нагадування «Зробити наказ»', gcalNever: 'Ще не синхронізувався', gcalLast: x => `Синхронізація: ${x}`, gcalErr: x => `Помилка: ${x}`,
    setWorkdays: 'Рахувати строк у робочих днях (субота й неділя не входять)', escT1: 'Нагадати', escT2: 'Повторно', escT3: 'Доповісти командиру', escHint: 'Рівень за днями прострочення: до 6 — нагадати, 7–13 — повторне нагадування, 14 і більше — доповісти командиру', tagClear: 'Прибрати всі мітки', tagAdd: 'Додати:', tagDel: 'Прибрати мітку', dockLate: 'прострочених рапортів', tagsAll: 'Усі', tagsTitle: 'Мітки',
  movedToTrash: 'Переміщено в кошик', undo: 'Скасувати', restored: 'Відновлено',
  setLook: 'Оформлення і пошук', setTheme: 'Тема', themesDark: 'Темні', themesLight: 'Світлі', themeAuto: 'Як у Windows',
  themeAutoHint: 'Темна чи світла — за режимом Windows. Оберіть по одній темі в кожному ряду.',
  setOcr: 'Розпізнавати скани (PDF-зображення, фото) для пошуку за вмістом', setOcrHint: 'Вбудоване розпізнавання тексту Windows, працює без інтернету. Скан сторінки читається 1–2 секунди; найкраще — зі встановленим мовним пакетом (українська або російська).',
  setWeekly: 'Тижневе зведення: щопонеділка — сповіщення «що надійшло за тиждень і що прострочено»',
  setDir: 'Довідник служб', setDirHint: 'Свій норматив строку (порожньо — загальний), відповідальний і телефон. Підказка «кому дзвонити» видна в картці рапорту й на головній.',
  dirName: 'Служба', dirNorm: 'Норматив, дн.', dirPerson: 'Відповідальний', dirPhone: 'Телефон', dirNote: 'Примітка', dirSaved: 'Довідник збережено',
  setImport: 'Імпорт з Excel', setImportHint: 'Завантажити старий журнал рапортів одразу: програма сама знайде стовпці «номер», «дата відправлення», «тема», «служби», «дата отримання», «наказ», а ви перевірите перед завантаженням.',
  importBtnX: 'Вибрати файл Excel…',
  setTrash: 'Кошик', setTrashHint: 'Видалені рапорти й відкріплені файли зберігаються 30 днів, потім видаляються самі. Файли на диску не змінюються.',
  trashEmpty: 'Кошик порожній', trashRestore: 'Відновити', trashPurge: 'Видалити назавжди', trashClear: 'Очистити кошик',
  trashPurgeAsk: n => `Видалити назавжди «${n}»? Відновити буде неможливо.`, trashClearAsk: n => `Видалити назавжди всі записи кошика (${n})? Відновити буде неможливо.`,
  trashLeft: n => `видалиться через ${n} ${pluralRu(n, 'день', 'дні', 'днів')}`, trashReport: 'Рапорт', trashFile: 'Файл',
  setHistory: 'Журнал змін', histFilter: 'Фільтр за журналом…', histEmpty: 'Записів поки немає', histCard: 'Історія змін',
  hist: { cloud: 'копія в OneDrive', extend: 'строк служби', remind: 'нагадування', create: 'створено', edit: 'змінено', delete: 'видалено в кошик', restore: 'відновлено з кошика', restore_file: 'файл відновлено', received: 'дата отримання',
    order_date: 'дата наказу', attach: 'прикріплено файл', unlink: 'файл відкріплено', pack: 'зібрано пакет', unpack: 'пакет скасовано', move_date: 'перенесено дату відправлення', import: 'імпорт з Excel' },
  docPrint: 'Друк / зберегти в PDF', docWord: 'Зберегти для Word (.doc)', docInventory: 'Опис пакета', docSaved: p => `Збережено: ${p}`,
  invTitle: 'ОПИС ДОКУМЕНТІВ ПАКЕТА', invDoc: 'Документ', invFile: 'Файл', invDate: 'Дата', invReportDoc: 'Рапорт', invSheet: s => `Відомість — ${s}`, invOrder: 'Наказ',
  invNoFile: 'файл не прикріплено', invMade: 'Склав', invTotal: n => `Усього документів: ${n}`, printedAt: d => `Сформовано: ${d}`,
  selListTitle: 'Список рапортів', thSvcDone: 'Отримано', thOrderShort: 'Наказ',
  weeklyTitle: (r, l) => `Зведення за тиждень: отримано ${r}, прострочено ${l}`, weeklyBody: o => `Надіслано рапортів: ${o.sent}\nОтримано відомостей: ${o.recv}\nВиконано рапортів: ${o.done}\nПрострочено зараз: ${o.late}`,
  wsTitle: 'ЗВЕДЕННЯ ЗА ТИЖДЕНЬ', wsRecv: 'Отримані відомості', wsLate: 'Прострочені (на сьогодні)', wsSent: 'Надіслані рапорти',
  impTitle: 'Імпорт рапортів з Excel', impSheet: 'Аркуш', impHead: 'Рядок заголовків', impCols: 'Стовпці', impField: {
    number: 'Номер рапорту', sent: 'Дата відправлення', title: 'Тема', services: 'Служби', received: 'Дата отримання', order: 'Дата наказу', note: 'Примітка', tags: 'Мітки' },
  impNone: '— немає —', impPreview: n => `Буде завантажено рапортів: ${n}`, impSkipDup: 'Пропускати рапорти, які вже є (той самий номер і дата)',
  impDup: 'вже є', impGo: n => `Завантажити ${n}`, impDone: n => `Завантажено рапортів: ${n}`, impNoDate: n => `Рядків без дати відправлення (пропущено): ${n}`,
  impNeedDate: 'Вкажіть стовпець з датою відправлення', impMore: n => `…і ще ${n}`,
  keysTitle: 'Гарячі клавіші', keysBtn: 'Гарячі клавіші (F1)',
  keys: [['← →', 'попередній / наступний місяць (тиждень)'], ['T', 'сьогодні'], ['W', 'місяць / тиждень'], ['N', 'новий рапорт'], ['1–6', 'Головна, Календар, Календар рапортів, Рапорти, Звіти, Налаштування'],
    ['Ctrl+K', 'швидкі команди: розділи, рапорти, теми, нагадування'], ['Ctrl+F', 'пошук'], ['Esc', 'закрити вікно / очистити пошук'], ['? F1', 'ця підказка']],
  modeLight: 'Світла', modeDark: 'Темна', modeTitle: 'Світла / темна тема',
  showList: 'Показати список', cloudTitle: 'Копії пакетів в OneDrive', cloudDir: 'Папка OneDrive', cloudPick: 'Вибрати…',
  cloudUse: p => `Узяти OneDrive: ${p}`, cloudNoOd: 'OneDrive на цьому компʼютері не знайдено — оберіть будь-яку папку (хмара, флешка, мережевий диск).',
  cloudAuto: 'Копіювати в OneDrive одразу після збирання пакета', cloudAll: 'Скопіювати всі пакети',
  cloudHint: 'Зібрані пакети копіюються цілком в окрему папку; OneDrive сам вивантажить їх у хмару. Повторна копія замінює попередню.',
  cloudBtn: 'Копія в OneDrive', cloudRefresh: 'Оновити копію', cloudNone: 'Копії в OneDrive немає', cloudAt: d => `копія в OneDrive від ${d}`,
  cloudStale: 'пакет змінився після копіювання', cloudDone: n => `Скопійовано в OneDrive: ${n} файл(ів)`,
  cloudAllDone: (n, f) => `Скопійовано пакетів: ${n}` + (f ? ` · помилок: ${f}` : ''), cloudNeedDir: 'Спершу вкажіть папку OneDrive в налаштуваннях',
  hSheetsGot: 'отримано', hReportsClosed: 'закрито', hPicture: 'Загальна картина', hSheets: 'Відомості', hReports: 'Рапорти й накази', hBySvc: 'За службами', hBySvcHint: 'клік — рапорти служби',
  hMonthly: 'Динаміка за місяцями', hTodo: 'Що варто зробити', hTodoNone: 'Термінових справ немає — все під контролем',
  hRem: 'Нагадування', hRemHint: 'кому і коли нагадували', hRemNone: 'Нагадувань ще не було — кнопка «📋 Нагадування» запише перше',
  rDoneOrd: 'виконані, наказ є', rDoneNoOrd: 'виконані, без наказу', rOpen: 'в роботі', rLate: 'прострочені',
  tdRemind: (svc, n, last) => `${svc}: прострочено відомостей — ${n}` + (last ? `, останнє нагадування ${last}` : ', нагадувань не було'),
  tdSoon: n => `Строк спливає протягом 5 днів: ${n} відомост(ей) — нагадайте заздалегідь`,
  tdNoOrder: n => `Виконані, але без наказу: ${n} рапорт(ів)`, tdNoFile: n => `Немає файлу рапорту: ${n}`,
  tdPack: n => `Готові до архіву, пакет не зібрано: ${n}`, tdCloud: n => `Пакети без свіжої копії в OneDrive: ${n}`,
  tdDueSoon: n => `Продовжений строк спливає протягом 3 днів: ${n}`,
  tdRemindBtn: 'Нагадати', tdShow: 'Показати', tdPackAll: 'Зібрати всі', tdCopyAll: 'Скопіювати',
  remindLogged: 'відмічено в журналі нагадувань', remindN: n => `нагадано ${n}×`, remindLast: d => `ост. ${d}`,
  remHist: 'Нагадування', remAdd: 'Відмітити', remNotePh: 'як і кому: дзвінок, лист, ПІБ…', remNone: 'Нагадувань ще не було',
  remTip: 'Журнал нагадувань цій службі', remDel: 'Видалити запис',
  dueExtend: 'Продовжити строк', dueTo: d => `строк продовжено до ${d}`, dueNormal: d => `строк до ${d}`, dueReset: 'за нормативом',
  dueReasonPh: 'причина (необовʼязково)', dueSave: 'Зберегти', dueSaved: 'Строк змінено', dueExtTip: 'Строк продовжено',
  cmdPh: 'Команда, розділ, рапорт чи служба…', cmdNone: 'Нічого не знайдено', cmdGo: 'Перейти', cmdAct: 'Дія', cmdRep: 'Рапорт',
  cmdTheme: 'Тема', cmdRemind: n => `Нагадування службі ${n}`, cmdToday: 'Календар: сьогодні', cmdWeek: 'Календар: місяць / тиждень',
  cmdPrintWeek: 'Друк зведення за тиждень', cmdHint: '↑↓ вибрати · Enter виконати · Esc закрити',
  sdOcr: 'скан', svcNormOwn: n => `свій норматив ${n} дн.`, contactTip: 'Кому дзвонити',
});

/* ================= Общее ================= */
function svcNorm(s) { return s.norm ?? norm(); }
function addDays(d, n) { const x = parse(d); x.setDate(x.getDate() + n); return iso(x); }
function mondayOf(d) { const x = typeof d === 'string' ? parse(d) : new Date(d); x.setDate(x.getDate() - (x.getDay() + 6) % 7); return iso(x); }
function dueDate(r, s) { const n = svcNorm(s); return n ? addDays(r.sent_date, n) : null; }
function pending(s) { return !s.done && !s.received_date; }
function dirOf(name) { const k = String(name || '').trim().toUpperCase(); return (S.service_dir || []).find(d => d.key === k); }
function svcContact(name) { const d = dirOf(name); return d ? [d.person, d.phone].filter(Boolean).join(', ') : ''; }
function contactHtml(name) {
  const c = svcContact(name);
  return c ? `<span class="contact" title="${esc(t('contactTip'))}">☎ ${esc(c)}</span>` : '';
}
function nowStamp() { const d = new Date(); return `${ru(iso(d))} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; }

async function copyText(text) {
  try { await navigator.clipboard.writeText(text); }
  catch {
    const ta = document.createElement('textarea'); ta.value = text; ta.style.cssText = 'position:fixed;opacity:0';
    document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove();
  }
  toast(t('copied'), 'good');
}

/* ================= Тема ================= */
/* Палитры. dark/light — базовые (заданы в style.css и theme-light.css), остальные
   переопределяют только переменные. Статусные цвета в каждой палитре подобраны под её фон:
   в тёмных — светлее и мягче, в светлых — темнее, чтобы текст оставался читаемым. */
const THEMES = [
  { id: 'dark', dark: true, ru: 'Ночь', uk: 'Ніч', bg: '#0d1220', text: '#e6e9f2', base: '24,30,48', ink: '220,226,240', top: '#0e1424', bottom: '#0a0e1a',
    blobs: ['rgba(72,112,220,.34)', 'rgba(40,170,160,.14)', 'rgba(130,90,210,.30)', 'rgba(210,120,150,.12)'],
    accent: '#5b8def', sent: '#6b9cf0', recv: '#9a8ce0', done: '#3fb98a', late: '#e0697a', warn: '#d9a83c', p50: '#d6c13f', p75: '#e2873a', order: '#c9a54a' },
  { id: 'graphite', dark: true, ru: 'Графит', uk: 'Графіт', bg: '#121315', text: '#e8e8ea', base: '30,31,35', ink: '226,227,231', top: '#18191c', bottom: '#0e0f11',
    blobs: ['rgba(150,165,190,.16)', 'rgba(120,135,155,.08)', 'rgba(110,120,145,.16)', 'rgba(200,170,130,.07)'],
    accent: '#7aa2c8', sent: '#86a9cc', recv: '#a49cc9', done: '#5fb592', late: '#df7480', warn: '#d4a84e', p50: '#cfc057', p75: '#d98a4e', order: '#c3a464' },
  { id: 'olive', dark: true, ru: 'Хаки', uk: 'Хакі', bg: '#10130d', text: '#e7e9dc', base: '28,33,23', ink: '226,230,212', top: '#161b11', bottom: '#0b0d09',
    blobs: ['rgba(120,150,70,.28)', 'rgba(180,160,90,.12)', 'rgba(90,110,60,.28)', 'rgba(200,140,80,.10)'],
    accent: '#9bb661', sent: '#8fb4c8', recv: '#b3a3d6', done: '#74c08a', late: '#e07a6a', warn: '#d8ad4a', p50: '#cdbf4f', p75: '#dd8b45', order: '#d1aa5a' },
  { id: 'ocean', dark: true, ru: 'Океан', uk: 'Океан', bg: '#07141a', text: '#e2eef0', base: '14,32,40', ink: '214,232,236', top: '#0a1b22', bottom: '#050d11',
    blobs: ['rgba(30,150,170,.30)', 'rgba(40,110,200,.18)', 'rgba(20,120,140,.26)', 'rgba(120,200,190,.10)'],
    accent: '#2bb3a8', sent: '#4fa6d8', recv: '#8f9ce6', done: '#63c787', late: '#ec7a7f', warn: '#e0b04f', p50: '#d8c85a', p75: '#ea9150', order: '#d4b062' },
  { id: 'bordeaux', dark: true, ru: 'Бордо и золото', uk: 'Бордо і золото', bg: '#170b10', text: '#f1e6e8', base: '40,20,27', ink: '240,224,228', top: '#1e0e15', bottom: '#0f080b',
    blobs: ['rgba(150,40,70,.34)', 'rgba(200,150,70,.12)', 'rgba(110,30,60,.32)', 'rgba(220,120,100,.10)'],
    accent: '#d0a85a', sent: '#8fa8e0', recv: '#c79ad8', done: '#6cc18f', late: '#ff7a8a', warn: '#e3b45a', p50: '#d9c45a', p75: '#ec8f55', order: '#d8b26a' },
  { id: 'amethyst', dark: true, ru: 'Аметист', uk: 'Аметист', bg: '#110d1b', text: '#ebe6f6', base: '32,25,48', ink: '230,224,244', top: '#171226', bottom: '#0b0912',
    blobs: ['rgba(140,90,240,.32)', 'rgba(220,100,180,.14)', 'rgba(90,70,200,.30)', 'rgba(100,180,230,.10)'],
    accent: '#a78bfa', sent: '#7ea6f2', recv: '#d48be0', done: '#5fc79a', late: '#f07a92', warn: '#e2b04e', p50: '#d9c75a', p75: '#ec8e5a', order: '#d2ad62' },
  { id: 'emerald', dark: true, ru: 'Изумруд', uk: 'Смарагд', bg: '#07140f', text: '#e3f2ea', base: '16,36,28', ink: '220,240,230', top: '#0a1a13', bottom: '#050d09',
    blobs: ['rgba(30,180,120,.32)', 'rgba(40,140,200,.14)', 'rgba(20,130,90,.30)', 'rgba(200,210,120,.10)'],
    accent: '#34c38f', sent: '#5aa8e0', recv: '#a495e3', done: '#4fd08a', late: '#ef7b80', warn: '#e1b14c', p50: '#d6c75a', p75: '#ec9152', order: '#d4b062' },
  { id: 'sunset', dark: true, ru: 'Закат', uk: 'Захід сонця', bg: '#170c12', text: '#f5e9e6', base: '42,22,30', ink: '245,228,224', top: '#1f0f17', bottom: '#0f070b',
    blobs: ['rgba(240,110,70,.30)', 'rgba(250,180,90,.14)', 'rgba(170,50,110,.32)', 'rgba(120,90,200,.12)'],
    accent: '#ff8a5c', sent: '#8fa8f0', recv: '#cf9ae0', done: '#6cc995', late: '#ff6f86', warn: '#f0b44e', p50: '#e3cc5a', p75: '#ff9850', order: '#e5b766' },
  { id: 'steel', dark: true, ru: 'Сталь', uk: 'Сталь', bg: '#0e1318', text: '#e4eaf0', base: '26,34,42', ink: '222,230,238', top: '#121a21', bottom: '#0a0e12',
    blobs: ['rgba(90,140,190,.26)', 'rgba(120,170,190,.12)', 'rgba(70,100,150,.26)', 'rgba(190,200,220,.08)'],
    accent: '#6fa8dc', sent: '#7fb0e0', recv: '#a59ad8', done: '#5cc29a', late: '#e87885', warn: '#d9ac4f', p50: '#d1c15a', p75: '#df8f50', order: '#c9a865' },
  { id: 'coffee', dark: true, ru: 'Кофе', uk: 'Кава', bg: '#14100c', text: '#f0e8df', base: '38,30,23', ink: '240,230,218', top: '#1b1510', bottom: '#0d0a07',
    blobs: ['rgba(190,130,70,.28)', 'rgba(230,190,130,.12)', 'rgba(140,80,50,.28)', 'rgba(120,150,120,.10)'],
    accent: '#d39b5f', sent: '#8fa9d6', recv: '#c09ad0', done: '#6fbf8a', late: '#e57a72', warn: '#dcae55', p50: '#d4c05e', p75: '#e08f52', order: '#d8b070' },
  { id: 'cosmos', dark: true, ru: 'Космос', uk: "Космос", bg: '#0d0b19', text: '#eae9f2', base: '27,24,47', ink: '234,233,242', top: '#100e20', bottom: '#080710',
    blobs: ['rgba(143,156,255,.26)', 'rgba(186,71,209,.12)', 'rgba(68,52,178,.24)', 'rgba(190,204,102,.08)'],
    accent: '#8f9cff', sent: '#6ea4ee', recv: '#a597e6', done: '#4fc98e', late: '#ef7a86', warn: '#e0b04e', p50: '#d8c75a', p75: '#ea9152', order: '#d4ae62' },
  { id: 'pine', dark: true, ru: 'Хвоя', uk: "Хвоя", bg: '#0c170e', text: '#e9f2ea', base: '27,44,29', ink: '233,242,234', top: '#101e12', bottom: '#080f09',
    blobs: ['rgba(124,207,107,.26)', 'rgba(71,209,186,.12)', 'rgba(52,178,68,.24)', 'rgba(204,102,190,.08)'],
    accent: '#7ccf6b', sent: '#6ea4ee', recv: '#a597e6', done: '#4fc98e', late: '#ef7a86', warn: '#e0b04e', p50: '#d8c75a', p75: '#ea9152', order: '#d4ae62' },
  { id: 'plum', dark: true, ru: 'Слива', uk: "Слива", bg: '#180c18', text: '#f2e9f2', base: '45,27,45', ink: '242,233,242', top: '#1e101e', bottom: '#0f080f',
    blobs: ['rgba(217,139,217,.26)', 'rgba(209,71,140,.12)', 'rgba(178,52,178,.24)', 'rgba(102,204,102,.08)'],
    accent: '#d98bd9', sent: '#6ea4ee', recv: '#a597e6', done: '#4fc98e', late: '#ef7a86', warn: '#e0b04e', p50: '#d8c75a', p75: '#ea9152', order: '#d4ae62' },
  { id: 'ruby', dark: true, ru: 'Рубин', uk: "Рубін", bg: '#190a0c', text: '#f2e9ea', base: '48,24,27', ink: '242,233,234', top: '#210d10', bottom: '#100708',
    blobs: ['rgba(255,107,138,.26)', 'rgba(209,117,71,.12)', 'rgba(178,52,68,.24)', 'rgba(102,204,190,.08)'],
    accent: '#ff6b8a', sent: '#6ea4ee', recv: '#a597e6', done: '#4fc98e', late: '#ef7a86', warn: '#e0b04e', p50: '#d8c75a', p75: '#ea9152', order: '#d4ae62' },
  { id: 'teal', dark: true, ru: 'Бирюза', uk: "Бірюза", bg: '#0b1919', text: '#e9f1f2', base: '24,46,47', ink: '233,241,242', top: '#0e2020', bottom: '#071010',
    blobs: ['rgba(47,208,200,.26)', 'rgba(71,140,209,.12)', 'rgba(52,174,178,.24)', 'rgba(204,105,102,.08)'],
    accent: '#2fd0c8', sent: '#6ea4ee', recv: '#a597e6', done: '#4fc98e', late: '#ef7a86', warn: '#e0b04e', p50: '#d8c75a', p75: '#ea9152', order: '#d4ae62' },
  { id: 'amber', dark: true, ru: 'Янтарь', uk: "Бурштин", bg: '#19140b', text: '#f2eee9', base: '47,39,25', ink: '242,238,233', top: '#20190e', bottom: '#100d07',
    blobs: ['rgba(242,181,68,.26)', 'rgba(209,106,71,.12)', 'rgba(178,132,52,.24)', 'rgba(102,139,204,.08)'],
    accent: '#f2b544', sent: '#6ea4ee', recv: '#a597e6', done: '#4fc98e', late: '#ef7a86', warn: '#e0b04e', p50: '#d8c75a', p75: '#ea9152', order: '#d4ae62' },
  { id: 'oled', dark: true, ru: 'Чёрная', uk: "Чорна", bg: '#000000', text: '#ededed', base: '22,22,26', ink: '237,237,237', top: '#08080a', bottom: '#000000',
    blobs: ['rgba(10,132,255,.14)', 'rgba(90,90,110,.06)', 'rgba(60,60,80,.10)', 'rgba(255,255,255,.03)'],
    accent: '#0a84ff', sent: '#6ea4ee', recv: '#a597e6', done: '#4fc98e', late: '#ef7a86', warn: '#e0b04e', p50: '#d8c75a', p75: '#ea9152', order: '#d4ae62' },
  { id: 'fuchsia', dark: true, ru: 'Фуксия', uk: "Фуксія", bg: '#190b14', text: '#f2e9ee', base: '47,24,39', ink: '242,233,238', top: '#200e19', bottom: '#10070d',
    blobs: ['rgba(255,95,200,.26)', 'rgba(163,71,209,.12)', 'rgba(178,52,132,.24)', 'rgba(102,204,139,.08)'],
    accent: '#ff5fc8', sent: '#6ea4ee', recv: '#a597e6', done: '#4fc98e', late: '#ef7a86', warn: '#e0b04e', p50: '#d8c75a', p75: '#ea9152', order: '#d4ae62' },
  { id: 'twilight', dark: true, ru: 'Сумерки', uk: "Сутінки", bg: '#120b18', text: '#ede9f2', base: '36,25,46', ink: '237,233,242', top: '#170f1f', bottom: '#0b0710',
    blobs: ['rgba(255,164,92,.26)', 'rgba(209,117,71,.12)', 'rgba(115,52,178,.24)', 'rgba(153,204,102,.08)'],
    accent: '#ffa45c', sent: '#6ea4ee', recv: '#a597e6', done: '#4fc98e', late: '#ef7a86', warn: '#e0b04e', p50: '#d8c75a', p75: '#ea9152', order: '#d4ae62' },
  { id: 'nordic', dark: true, ru: 'Нордика', uk: "Нордика", bg: '#0e1115', text: '#eaedf1', base: '30,35,41', ink: '234,237,241', top: '#12161c', bottom: '#090b0e',
    blobs: ['rgba(136,192,208,.26)', 'rgba(71,186,209,.12)', 'rgba(52,104,178,.24)', 'rgba(204,162,102,.08)'],
    accent: '#88c0d0', sent: '#6ea4ee', recv: '#a597e6', done: '#4fc98e', late: '#ef7a86', warn: '#e0b04e', p50: '#d8c75a', p75: '#ea9152', order: '#d4ae62' },

  { id: 'light', dark: false, ru: 'День', uk: 'День', bg: '#e9edf5', text: '#182033', base: '250,251,254', ink: '22,30,52', top: '#fafbfe', bottom: '#f3f5fa',
    blobs: ['rgba(72,112,220,.34)', 'rgba(40,170,160,.14)', 'rgba(130,90,210,.30)', 'rgba(210,120,150,.12)'],
    accent: '#3f74df', sent: '#3d74d6', recv: '#6f5fc6', done: '#1f9467', late: '#c9475b', warn: '#b07f12', p50: '#a38d0c', p75: '#c4661c', order: '#a8821d' },
  { id: 'sand', dark: false, ru: 'Пергамент', uk: 'Пергамент', bg: '#f2ece0', text: '#2a2218', base: '253,250,244', ink: '42,34,24', shade: '90,70,40', top: '#faf6ee', bottom: '#efe7d8',
    blobs: ['rgba(214,160,90,.30)', 'rgba(170,190,120,.16)', 'rgba(200,120,80,.20)', 'rgba(230,190,120,.22)'],
    accent: '#a8742a', sent: '#3f6fb0', recv: '#7a5aa8', done: '#3f8a4f', late: '#b8453a', warn: '#a8780e', p50: '#8f830c', p75: '#b8621a', order: '#946a12' },
  { id: 'mint', dark: false, ru: 'Мята', uk: "М'ята", bg: '#e8f3ef', text: '#14302a', base: '248,253,251', ink: '20,48,42', shade: '30,80,70', top: '#f4fbf8', bottom: '#e3f0ea',
    blobs: ['rgba(60,180,150,.26)', 'rgba(90,170,220,.16)', 'rgba(120,200,170,.24)', 'rgba(240,200,120,.14)'],
    accent: '#1f8a70', sent: '#2f74b8', recv: '#6a58b8', done: '#2f9d55', late: '#c4475a', warn: '#a87a10', p50: '#8e870c', p75: '#c0651c', order: '#9c7a1c' },
  { id: 'lavender', dark: false, ru: 'Лаванда', uk: 'Лаванда', bg: '#eeebf8', text: '#241d3d', base: '251,250,255', ink: '36,29,61', shade: '70,60,120', top: '#f8f6fe', bottom: '#ebe7f8',
    blobs: ['rgba(140,110,230,.28)', 'rgba(230,140,200,.18)', 'rgba(110,130,230,.22)', 'rgba(240,190,150,.14)'],
    accent: '#6b5bd6', sent: '#4570d0', recv: '#b0479c', done: '#22906a', late: '#c9455e', warn: '#ab7c12', p50: '#988a0c', p75: '#c4641e', order: '#a07c22' },
  { id: 'cloud', dark: false, ru: 'Облако', uk: 'Хмара', bg: '#eef0f3', text: '#1d232c', base: '252,252,253', ink: '29,35,44', shade: '60,66,76', top: '#f8f9fa', bottom: '#eaecef',
    blobs: ['rgba(150,165,190,.24)', 'rgba(130,180,200,.12)', 'rgba(170,170,200,.20)', 'rgba(210,190,170,.10)'],
    accent: '#3a6ea5', sent: '#3d6fae', recv: '#6c62b4', done: '#26896a', late: '#bf4a5a', warn: '#a37812', p50: '#93860e', p75: '#bd641f', order: '#9e7d24' },
  { id: 'field', dark: false, ru: 'Полевая', uk: 'Польова', bg: '#eef0e3', text: '#262b1a', base: '251,252,245', ink: '38,43,26', shade: '70,80,40', top: '#f7f8ef', bottom: '#e8ebda',
    blobs: ['rgba(150,180,80,.28)', 'rgba(230,190,90,.18)', 'rgba(110,150,90,.22)', 'rgba(220,140,100,.12)'],
    accent: '#5f7a2e', sent: '#3e6ea8', recv: '#7a5aa8', done: '#2f8a4a', late: '#bf4a3e', warn: '#a37a0c', p50: '#8a8410', p75: '#bb6418', order: '#9a7416' },
  { id: 'sakura', dark: false, ru: 'Сакура', uk: 'Сакура', bg: '#f8ecef', text: '#3a1f28', base: '255,250,251', ink: '58,31,40', shade: '120,60,80', top: '#fdf6f8', bottom: '#f5e6eb',
    blobs: ['rgba(240,140,170,.28)', 'rgba(200,160,230,.18)', 'rgba(250,180,190,.26)', 'rgba(150,200,230,.14)'],
    accent: '#d14d7e', sent: '#3f72c4', recv: '#7a5cc0', done: '#2a9460', late: '#c43c52', warn: '#a8770e', p50: '#938a0e', p75: '#c2611c', order: '#a27b1c' },
  { id: 'peach', dark: false, ru: 'Персик', uk: 'Персик', bg: '#fbefe6', text: '#33221a', base: '255,251,247', ink: '51,34,26', shade: '120,80,50', top: '#fff8f2', bottom: '#f8e8dc',
    blobs: ['rgba(250,170,120,.30)', 'rgba(250,210,140,.20)', 'rgba(240,140,120,.22)', 'rgba(140,200,200,.14)'],
    accent: '#e06a3a', sent: '#3d70bd', recv: '#7a5ab8', done: '#2c9058', late: '#c8434e', warn: '#a8760c', p50: '#928a0e', p75: '#c45f18', order: '#a47a18' },
  { id: 'ice', dark: false, ru: 'Лёд', uk: 'Крига', bg: '#e8f2f8', text: '#162836', base: '248,252,255', ink: '22,40,54', shade: '40,80,110', top: '#f4f9fd', bottom: '#e2eef6',
    blobs: ['rgba(90,170,230,.28)', 'rgba(130,220,230,.20)', 'rgba(120,150,230,.22)', 'rgba(200,220,250,.18)'],
    accent: '#2b86c8', sent: '#2f6fc0', recv: '#6a5cc2', done: '#1f9466', late: '#c6445a', warn: '#a57a10', p50: '#8f880c', p75: '#c0641c', order: '#a07c1c' },
  { id: 'lemon', dark: false, ru: 'Лимон', uk: 'Лимон', bg: '#f6f4e2', text: '#2a2a14', base: '254,254,246', ink: '42,42,20', shade: '90,90,40', top: '#fcfbef', bottom: '#f2efd6',
    blobs: ['rgba(230,210,80,.30)', 'rgba(150,200,90,.18)', 'rgba(240,190,80,.22)', 'rgba(120,190,220,.14)'],
    accent: '#a8860a', sent: '#3b6db8', recv: '#7458b0', done: '#2c8c48', late: '#c0443e', warn: '#9a7408', p50: '#86800c', p75: '#bb6216', order: '#9a740e' },
  { id: 'paper', dark: false, ru: 'Бумага', uk: "Папір", bg: '#ededed', text: '#242424', base: '252,252,252', ink: '36,36,36', shade: '76,76,76', top: '#f9f9f9', bottom: '#e4e4e4',
    blobs: ['rgba(37,99,235,.18)', 'rgba(92,133,214,.14)', 'rgba(97,134,209,.18)', 'rgba(217,191,140,.10)'],
    accent: '#2563eb', sent: '#2f6fc0', recv: '#6a5cc2', done: '#1f8f5c', late: '#c4404f', warn: '#a5780e', p50: '#8c860c', p75: '#c0621a', order: '#9e7a18' },
  { id: 'coral', dark: false, ru: 'Коралл', uk: "Корал", bg: '#f7e6e3', text: '#311a16', base: '254,251,250', ink: '49,26,22', shade: '102,58,51', top: '#fcf6f5', bottom: '#f3d9d5',
    blobs: ['rgba(201,67,47,.18)', 'rgba(214,163,92,.14)', 'rgba(209,112,97,.18)', 'rgba(140,207,217,.10)'],
    accent: '#c9432f', sent: '#2f6fc0', recv: '#6a5cc2', done: '#1f8f5c', late: '#c4404f', warn: '#a5780e', p50: '#8c860c', p75: '#c0621a', order: '#9e7a18' },
  { id: 'sage', dark: false, ru: 'Шалфей', uk: "Шавлія", bg: '#e9f1e9', text: '#1e291e', base: '251,253,251', ink: '30,41,30', shade: '65,88,65', top: '#f7faf7', bottom: '#deeade',
    blobs: ['rgba(79,127,82,.18)', 'rgba(173,214,92,.14)', 'rgba(97,209,97,.18)', 'rgba(217,140,217,.10)'],
    accent: '#4f7f52', sent: '#2f6fc0', recv: '#6a5cc2', done: '#1f8f5c', late: '#c4404f', warn: '#a5780e', p50: '#8c860c', p75: '#c0621a', order: '#9e7a18' },
  { id: 'lilac', dark: false, ru: 'Сирень', uk: "Бузок", bg: '#f1e5f5', text: '#29182f', base: '253,251,253', ink: '41,24,47', shade: '87,56,97', top: '#faf6fb', bottom: '#ead8f0',
    blobs: ['rgba(138,79,196,.18)', 'rgba(214,92,173,.14)', 'rgba(181,97,209,.18)', 'rgba(159,217,140,.10)'],
    accent: '#8a4fc4', sent: '#2f6fc0', recv: '#6a5cc2', done: '#1f8f5c', late: '#c4404f', warn: '#a5780e', p50: '#8c860c', p75: '#c0621a', order: '#9e7a18' },
  { id: 'sea', dark: false, ru: 'Море', uk: "Море", bg: '#e4f3f6', text: '#172c30', base: '250,253,253', ink: '23,44,48', shade: '54,92,99', top: '#f5fbfc', bottom: '#d7edf2',
    blobs: ['rgba(10,122,149,.18)', 'rgba(92,214,173,.14)', 'rgba(97,190,209,.18)', 'rgba(217,153,140,.10)'],
    accent: '#0a7a95', sent: '#2f6fc0', recv: '#6a5cc2', done: '#1f8f5c', late: '#c4404f', warn: '#a5780e', p50: '#8c860c', p75: '#c0621a', order: '#9e7a18' },
  { id: 'berry', dark: false, ru: 'Ягода', uk: "Ягода", bg: '#f5e5f0', text: '#2f1828', base: '253,251,252', ink: '47,24,40', shade: '97,56,85', top: '#fbf6fa', bottom: '#f0d8e9',
    blobs: ['rgba(168,50,121,.18)', 'rgba(214,92,112,.14)', 'rgba(209,97,175,.18)', 'rgba(140,217,163,.10)'],
    accent: '#a83279', sent: '#2f6fc0', recv: '#6a5cc2', done: '#1f8f5c', late: '#c4404f', warn: '#a5780e', p50: '#8c860c', p75: '#c0621a', order: '#9e7a18' },
  { id: 'linen', dark: false, ru: 'Лён', uk: "Льон", bg: '#f3eee8', text: '#2b241c', base: '253,252,251', ink: '43,36,28', shade: '90,77,63', top: '#fbf9f7', bottom: '#ece5dc',
    blobs: ['rgba(138,90,43,.18)', 'rgba(214,214,92,.14)', 'rgba(209,157,97,.18)', 'rgba(140,176,217,.10)'],
    accent: '#8a5a2b', sent: '#2f6fc0', recv: '#6a5cc2', done: '#1f8f5c', late: '#c4404f', warn: '#a5780e', p50: '#8c860c', p75: '#c0621a', order: '#9e7a18' },
  { id: 'fog', dark: false, ru: 'Туман', uk: "Туман", bg: '#ebedf0', text: '#202327', base: '251,252,253', ink: '32,35,39', shade: '65,75,88', top: '#f8f8fa', bottom: '#e0e4e8',
    blobs: ['rgba(71,85,105,.18)', 'rgba(92,173,214,.14)', 'rgba(97,144,209,.18)', 'rgba(217,185,140,.10)'],
    accent: '#475569', sent: '#2f6fc0', recv: '#6a5cc2', done: '#1f8f5c', late: '#c4404f', warn: '#a5780e', p50: '#8c860c', p75: '#c0621a', order: '#9e7a18' },
  { id: 'violet', dark: false, ru: 'Фиалка', uk: "Фіалка", bg: '#ebe4f6', text: '#201730', base: '252,250,253', ink: '32,23,48', shade: '70,54,99', top: '#f8f5fc', bottom: '#e1d7f2',
    blobs: ['rgba(109,75,214,.18)', 'rgba(214,92,214,.14)', 'rgba(138,97,209,.18)', 'rgba(189,217,140,.10)'],
    accent: '#6d4bd6', sent: '#2f6fc0', recv: '#6a5cc2', done: '#1f8f5c', late: '#c4404f', warn: '#a5780e', p50: '#8c860c', p75: '#c0621a', order: '#9e7a18' },
  { id: 'vanilla', dark: false, ru: 'Ваниль', uk: "Ваніль", bg: '#f7f2e3', text: '#312b16', base: '254,253,250', ink: '49,43,22', shade: '102,90,51', top: '#fcfaf5', bottom: '#f3ecd5',
    blobs: ['rgba(176,83,44,.18)', 'rgba(214,133,92,.14)', 'rgba(209,183,97,.18)', 'rgba(140,158,217,.10)'],
    accent: '#b0532c', sent: '#2f6fc0', recv: '#6a5cc2', done: '#1f8f5c', late: '#c4404f', warn: '#a5780e', p50: '#8c860c', p75: '#c0621a', order: '#9e7a18' },
];
const themeById = id => THEMES.find(x => x.id === id);
const hexRgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)).join(', ');
const STATUS_KEYS = ['accent', 'sent', 'recv', 'done', 'late', 'warn', 'p50', 'p75', 'order'];

/** CSS всех палитр, кроме базовых: одни переменные, правила интерфейса общие. */
function themeCss() {
  return THEMES.filter(x => x.id !== 'dark' && x.id !== 'light').map(x => {
    const v = [`--bg:${x.bg}`, `--text:${x.text}`, `--base-rgb:${x.base}`, `--ink-rgb:${x.ink}`, `--bg-top:${x.top}`, `--bg-bottom:${x.bottom}`,
      ...x.blobs.map((b, i) => `--blob${i + 1}:${b}`), ...STATUS_KEYS.flatMap(k => [`--${k}:${x[k]}`, `--${k}-rgb:${hexRgb(x[k])}`])];
    if (x.shade) v.push(`--shade-rgb:${x.shade}`);
    return `body${x.dark ? '' : '.light'}[data-theme="${x.id}"]{${v.join(';')}}`;
  }).join('\n');
}
(function injectThemes() {
  const st = document.createElement('style');
  st.id = 'themeVars';
  st.textContent = themeCss();
  document.head.appendChild(st);
})();

/* Щелчок по затемнению закрывает окно, только если кнопку мыши и нажали, и отпустили на затемнении.
   Иначе выделение текста мышью (например, в поле «Метки») с отпусканием за краем формы
   считалось щелчком по фону и закрывало редактор без сохранения. */
(function guardOverlayClicks() {
  let down = null;
  document.addEventListener('mousedown', e => { down = e.target; }, true);
  document.addEventListener('click', e => {
    const el = e.target;
    const isBackdrop = el && el.classList && (el.classList.contains('overlay') || el.id === 'dashOverlay');
    if (isBackdrop && down !== el) e.stopImmediatePropagation();
  }, true);
})();

/* ================= Переключатели: капсула с шариком, в шарике — значок действия ================= */
const SW_ICONS = {
  setThemeAuto: '<circle cx="12" cy="12" r="7.5"/><path d="M12 4.5v15a7.5 7.5 0 0 0 0-15z" class="f"/>',
  setCloudAuto: '<path d="M7.5 18.5h9.5a4 4 0 0 0 .6-7.95A5.5 5.5 0 0 0 7 11.2a3.7 3.7 0 0 0 .5 7.3z"/>',
  setOcr: '<path d="M4 8V5.5A1.5 1.5 0 0 1 5.5 4H8M16 4h2.5A1.5 1.5 0 0 1 20 5.5V8M20 16v2.5a1.5 1.5 0 0 1-1.5 1.5H16M8 20H5.5A1.5 1.5 0 0 1 4 18.5V16M8 10h8M8 14h5"/>',
  setWeekly: '<rect x="4" y="5.5" width="16" height="14" rx="2.5"/><path d="M4 10h16M8.5 3.5v4M15.5 3.5v4"/>',
  impSkipDup: '<rect x="8" y="8" width="11" height="11" rx="2"/><path d="M16 5.5V5a1.5 1.5 0 0 0-1.5-1.5h-9A1.5 1.5 0 0 0 4 5v9a1.5 1.5 0 0 0 1.5 1.5H6"/>',
  setNotify: '<path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 1.5h-15zM10 20.5a2 2 0 0 0 4 0"/>',
  setTray: '<path d="M4 14.5h4.5l1.5 2h4l1.5-2H20M4 14.5 6.5 6h11l2.5 8.5V19a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1z"/>',
  setAutostart: '<path d="M12 3.5v8M7.2 6.6a7 7 0 1 0 9.6 0"/>',
  pinDesk: '<path d="M9 3.5h6l-1 6 3.5 3.5h-11L10 9.5zM12 13v7.5"/>',
  setAuto: '<path d="M4 7.5 12 3.5l8 4v9l-8 4-8-4zM4 7.5l8 4 8-4M12 11.5v9"/>',
  trFiles: '<path d="M14 3.5H7.5A1.5 1.5 0 0 0 6 5v14a1.5 1.5 0 0 0 1.5 1.5h9A1.5 1.5 0 0 0 18 19V7.5zM14 3.5v4h4"/>',
  _: '<path d="M5.5 12.5 10 17l8.5-9.5"/>',
};
function decorateSwitches(root) {
  (root.querySelectorAll ? root : document).querySelectorAll('.check .switch:not(.sw-on)').forEach(sw => {
    const inp = sw.previousElementSibling;
    const key = inp && (inp.id || (inp.hasAttribute('data-imp-skip') ? 'impSkipDup' : ''));
    sw.classList.add('sw-on');
    sw.innerHTML = `<span class="sw-orb"><svg viewBox="0 0 24 24" aria-hidden="true">${SW_ICONS[key] || SW_ICONS._}</svg></span>`;
  });
}
new MutationObserver(ms => { for (const m of ms) for (const n of m.addedNodes) if (n.nodeType === 1) decorateSwitches(n); })
  .observe(document.documentElement, { childList: true, subtree: true });

/* ================= Узкое окно: панель дня выезжает поверх календаря по кнопке ================= */
function bindDayPanelToggle() {
  const wrap = $('.cal-wrap'), btn = $('#dpToggle'); if (!wrap || !btn) return;
  btn.title = t('dpToggle');
  btn.addEventListener('click', e => { e.stopPropagation(); wrap.classList.toggle('dp-open'); btn.classList.toggle('active', wrap.classList.contains('dp-open')); });
  // щелчок мимо выехавшей панели закрывает её
  document.addEventListener('pointerdown', e => {
    if (!wrap.classList.contains('dp-open') || e.target.closest('#dayPanel, #dpToggle, .overlay, .drawer')) return;
    wrap.classList.remove('dp-open'); btn.classList.remove('active');
  });
  matchMedia('(min-width: 1181px)').addEventListener('change', () => { wrap.classList.remove('dp-open'); btn.classList.remove('active'); });
}

/* ================= Доска рапортов: четыре колонки по состоянию ================= */
function reportsBoard(list) {
  const cols = [
    { id: 'open', title: t('bdOpen'), c: 'sent', f: r => !r.complete && !r.overdue },
    { id: 'late', title: t('bdLate'), c: 'late', f: r => !r.complete && r.overdue },
    { id: 'noord', title: t('bdNoOrd'), c: 'order', f: r => r.complete && !r.has_order },
    { id: 'closed', title: t('bdClosed'), c: 'done', f: r => r.complete && r.has_order },
  ];
  let i = 0;
  return cols.map(col => {
    const items = list.filter(col.f);
    return `<div class="bd-col" style="--c:var(--${col.c}-rgb)">
      <div class="bd-head"><i></i><b>${col.title}</b><span>${items.length}</span></div>
      <div class="bd-list">${items.length ? items.map(r => {
        const n = r.services.length, p = n ? Math.round(r.done_count / n * 100) : 0;
        const late = r.services.filter(s => !s.done && s.overdue).length;
        return `<div class="bd-card" data-open="${r.id}" style="--i:${i++}">
          <div class="bd-top">${ordMark(r.has_order)}<span class="bd-name">${dupBadge(r)}${hl(reportName(r, false))}</span></div>
          <div class="bd-meta"><span>${ru(r.sent_date)}</span>${r.title ? `<span class="bd-title">${hl(r.title)}</span>` : ''}</div>
          <div class="bd-prog"><i style="width:${Math.max(p, 3)}%"></i></div>
          <div class="bd-foot"><span>${t('recvCount', r.done_count, n)}</span>${late ? `<b class="late-t">⚠ ${late}</b>` : ''}${tagChips(r)}</div></div>`;
      }).join('') : `<div class="bd-empty">${t('bdEmpty')}</div>`}</div></div>`;
  }).join('');
}

/* ================= Быстрое создание из Ctrl+K: «12.12 списання РЕЧОВА, ЗББ» ================= */
function quickParse(text) {
  let rest = ' ' + text + ' ', date = null;
  const m = /(^|\s)(\d{1,2})[.\/](\d{1,2})(?:[.\/](\d{2,4}))?(?=\s)/.exec(rest);
  if (m) {
    const y = m[4] ? (m[4].length === 2 ? '20' + m[4] : m[4]) : S.today.slice(0, 4);
    const d = `${y}-${m[3].padStart(2, '0')}-${m[2].padStart(2, '0')}`;
    if (!isNaN(parse(d))) { date = d; rest = rest.replace(m[0], ' '); }
  }
  const services = [];
  for (const name of [...(S.service_names || [])].sort((a, b) => b.length - a.length)) {
    const re = new RegExp('(^|[\\s,;])' + name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?=[\\s,;]|$)', 'i');
    if (re.test(rest)) { services.push(name); rest = rest.replace(re, ' '); }
  }
  return { date, services, title: rest.replace(/[\s,;]+/g, ' ').trim() };
}
function quickCreate(text) {
  const x = quickParse(text);
  openEditor(null, x.date || S.today);
  const f = $('#editForm');
  f.title.value = x.title;
  editServices = x.services.map(name => ({ name }));
  renderChips();
}

/* ================= Нижняя полоса: панель разделов и переключатель языка на одной линии ================= */
// Левая панель заканчивается там же, где правая (над нижней полосой); переключатель языка вынесен
// в нижнюю полосу слева и стоит по центру той же линии, что и панель разделов.
function alignBottomBar() {
  const dock = $('#dock'), foot = $('.side-foot'), side = $('.sidebar');
  if (!dock || !foot || !side) return;
  foot.classList.add('floating');
  const s = side.getBoundingClientRect(), h = innerHeight;
  const center = (s.bottom + h) / 2;
  dock.style.bottom = Math.max(4, h - center - dock.offsetHeight / 2) + 'px';
  foot.style.left = (s.left + 6) + 'px';
  foot.style.width = (s.width - 12) + 'px';
  foot.style.bottom = Math.max(4, h - center - foot.offsetHeight / 2) + 'px';
}

/* ================= Нижняя панель: подсказки с клавишей и счётчик просроченных ================= */
function paintDock() {
  const dock = $('#dock'); if (!dock) return;
  $$('.nav-btn', dock).forEach((b, i) => { b.title = `${b.querySelector('.lbl')?.textContent || ''} · ${i + 1}`; });
  const late = (S.reports || []).filter(r => !r.complete && r.overdue).length;
  const today = (S.reports || []).filter(r => (r.created_at || '').startsWith(S.today)).length;
  dockBadge('reports', late, 'dockLate', '');
  dockBadge('calendar', today, 'dockToday', 'today');
}
function dockBadge(view, n, label, cls) {
  const ico = $(`#dock .nav-btn[data-view="${view}"] .ico`); if (!ico) return;
  let badge = $('.dock-badge', ico);
  if (!n) { if (badge) badge.hidden = true; return; }
  if (!badge) { badge = document.createElement('b'); badge.className = 'dock-badge ' + cls; ico.appendChild(badge); }
  badge.hidden = false;
  badge.textContent = n > 99 ? '99+' : (cls === 'today' ? '+' + n : n); badge.title = `${n} ${t(label)}`;
}

/** Какая палитра сейчас: выбранная или (в режиме «как в Windows») пара тёмная/светлая. */
function currentThemeId() {
  const s = S.settings || {}, th = s.theme || 'dark';
  if (th === 'auto') {
    const light = matchMedia('(prefers-color-scheme: light)').matches;
    const id = light ? (s.theme_light || 'light') : (s.theme_dark || 'dark');
    return themeById(id) ? id : (light ? 'light' : 'dark');
  }
  return themeById(th) ? th : 'dark';
}
function applyTheme() {
  const th = themeById(currentThemeId());
  const b = document.body;
  if (b.dataset.theme !== th.id) {
    b.classList.add('theme-fade');
    clearTimeout(applyTheme.tm);
    applyTheme.tm = setTimeout(() => b.classList.remove('theme-fade'), 450);
  }
  b.dataset.theme = th.id;
  b.classList.toggle('light', !th.dark);
  syncModeSw();
}
/** Карточка-превью палитры: фон, кусочек стекла, акцентная полоса и точки статусов. */
function themeCard(x, active) {
  const bg = `radial-gradient(90% 80% at 10% 0%, ${x.blobs[0]}, transparent 70%), radial-gradient(80% 80% at 100% 100%, ${x.blobs[2]}, transparent 70%), linear-gradient(180deg, ${x.top}, ${x.bottom})`;
  const glass = x.dark ? 'rgba(255,255,255,.07)' : 'rgba(255,255,255,.7)';
  return `<button class="theme-card${active ? ' active' : ''}" data-pick-theme="${x.id}" title="${esc(x[LANG] || x.ru)}" style="--tc-accent:${x.accent}">
    <span class="tc-prev" style="background:${bg}">
      <span class="tc-glass" style="background:${glass};border-color:rgba(${x.ink},.16)">
        <i class="tc-line" style="background:rgba(${x.ink},.75)"></i><i class="tc-line short" style="background:rgba(${x.ink},.35)"></i>
        <i class="tc-bar" style="background:${x.accent}"></i>
        <span class="tc-dots">${['done', 'sent', 'order', 'late'].map(k => `<b style="background:${x[k]}"></b>`).join('')}</span>
      </span>
    </span>
    <span class="tc-name">${esc(x[LANG] || x.ru)}</span>
  </button>`;
}
function themePicker() {
  const s = S.settings, auto = s.theme === 'auto', cur = currentThemeId();
  const isOn = x => auto ? x.id === (x.dark ? (s.theme_dark || 'dark') : (s.theme_light || 'light')) : x.id === cur;
  const row = dark => `<div class="theme-row-t">${t(dark ? 'themesDark' : 'themesLight')}</div>
    <div class="theme-grid">${THEMES.filter(x => x.dark === dark).map(x => themeCard(x, isOn(x))).join('')}</div>`;
  return `<div class="theme-pick" id="themePick">${row(true)}${row(false)}
    <label class="check" style="margin-top:10px"><input type="checkbox" id="setThemeAuto" ${auto ? 'checked' : ''}><span class="switch"></span>${t('themeAuto')}</label>
    <small class="muted" style="display:block;margin:-4px 0 12px">${t('themeAutoHint')}</small></div>`;
}
/* ---------- Переключатель светлая/тёмная (линза едет на другую сторону) ---------- */
function syncModeSw() {
  const sw = document.getElementById('modeSw'); if (!sw) return;
  const light = document.body.classList.contains('light');
  sw.classList.toggle('is-light', light);
  sw.title = t('modeTitle');
  sw.setAttribute('aria-pressed', String(!light));
}
async function toggleMode() {
  const s = S.settings || {}, cur = themeById(currentThemeId());
  let id = cur.dark ? (s.theme_light || 'light') : (s.theme_dark || 'dark');
  if (!themeById(id) || themeById(id).dark === cur.dark) id = cur.dark ? 'light' : 'dark';
  const sw = document.getElementById('modeSw');
  sw?.classList.add('moving'); setTimeout(() => sw?.classList.remove('moving'), 650);
  S.settings = { ...s, theme: id };                 // сразу, не дожидаясь сохранения
  applyTheme();
  setState(await call('save_settings', { theme: id }));
}
/* ---------- Нижняя плавающая панель: стеклянная линза под активной кнопкой ---------- */
function moveDockLens(instant) {
  const dock = document.getElementById('dock'); if (!dock) return;
  const lens = dock.querySelector('.dock-lens'), b = dock.querySelector('.nav-btn.active');
  if (!lens || !b) return;
  const x = b.offsetLeft, w = b.offsetWidth, prev = +lens.dataset.x;
  if (instant || isNaN(prev)) lens.style.transition = 'none';
  else {
    lens.style.transition = '';
    if (Math.abs(prev - x) > 4) { lens.classList.remove('stretch'); void lens.offsetWidth; lens.classList.add('stretch'); }
  }
  lens.style.width = (w + 12) + 'px'; lens.style.transform = `translateX(${x - 6}px)`;
  lens.dataset.x = x;
  if (instant || isNaN(prev)) requestAnimationFrame(() => { lens.style.transition = ''; });
}
async function pickTheme(id) {
  const x = themeById(id); if (!x) return;
  const key = x.dark ? 'theme_dark' : 'theme_light';
  const data = S.settings.theme === 'auto' ? { [key]: id } : { theme: id, [key]: id };
  setState(await call('save_settings', data));
}

/* ================= Метки ================= */
function tagsOf(r) { return r.tags || []; }
function tagOk(r) { return !ui.tag || tagsOf(r).some(x => x.toLowerCase() === ui.tag.toLowerCase()); }
function allTags() {
  const m = new Map();
  for (const r of S.reports) for (const x of tagsOf(r)) { const k = x.toLowerCase(); const e = m.get(k) || m.set(k, { name: x, n: 0 }).get(k); e.n++; }
  return [...m.values()].sort((a, b) => b.n - a.n || a.name.localeCompare(b.name));
}
function tagChips(r) { return tagsOf(r).map(x => `<span class="tag-chip ${ui.tag && ui.tag.toLowerCase() === x.toLowerCase() ? 'on' : ''}" data-tag="${esc(x)}">#${hl(x)}</span>`).join(''); }
function renderTagBar() {
  let bar = $('#tagBar');
  if (!bar) { bar = document.createElement('div'); bar.id = 'tagBar'; bar.className = 'tag-bar'; $('.topbar').appendChild(bar); }
  const tags = allTags();
  const show = tags.length && ['calendar', 'doccal', 'reports', 'analytics', 'home'].includes(ui.view);
  if (ui.tag && !tags.some(x => x.name.toLowerCase() === ui.tag.toLowerCase())) ui.tag = null;
  bar.classList.toggle('hidden', !show);
  if (!show) return;
  const html = `<span class="muted small">${t('tagsTitle')}:</span><button class="tag-chip ${ui.tag ? '' : 'on'}" data-tag="">${t('tagsAll')}</button>`
    + tags.slice(0, 14).map(x => `<button class="tag-chip ${ui.tag && ui.tag.toLowerCase() === x.name.toLowerCase() ? 'on' : ''}" data-tag="${esc(x.name)}">#${esc(x.name)}<small>${x.n}</small></button>`).join('');
  if (bar.dataset.sig !== html) { bar.dataset.sig = html; bar.innerHTML = html; }
}
function setTag(x) { ui.tag = x && (!ui.tag || ui.tag.toLowerCase() !== x.toLowerCase()) ? x : null; ui.animate = true; renderAll(); }
function editorTags(r) {
  const f = $('#editForm');
  f.tags.value = tagsOf(r || {}).join(', ');
  renderTagSugg();
}
function renderTagSugg() {
  const tags = formTags(), cur = tags.map(x => x.toLowerCase());
  // метки этого рапорта — отдельно и с крестиком, чтобы их было видно и легко убрать
  $('#tagCur').innerHTML = tags.map((x, i) => `<button type="button" class="tag-chip on" data-del-tag="${i}" title="${esc(t('tagDel'))}">#${esc(x)}<i>×</i></button>`).join('');
  $('.tag-in').classList.toggle('has', tags.length > 0);
  $('#tagClear').title = t('tagClear');
  const sugg = allTags().filter(x => !cur.includes(x.name.toLowerCase())).slice(0, 12);
  $('#tagSugg').innerHTML = sugg.length ? `<span class="tag-sugg-lbl">${t('tagAdd')}</span>` + sugg
    .map(x => `<button type="button" class="tag-chip add" data-add-tag="${esc(x.name)}">+ #${esc(x.name)}</button>`).join('') : '';
}
function formTags() { return $('#editForm').tags.value.split(/[,;\n]+/).map(x => x.trim().replace(/^#/, '')).filter(Boolean); }

/* ================= Напоминание службе ================= */
function remindInfo(r, s) {
  const n = svcNorm(s), days = s.open_days ?? 0, due = dueDate(r, s);
  return { svc: s.name, rep: reportName(r), sent: ru(r.sent_date), title: r.title, days, norm: n, due: due && ru(due), late: !!n && days > n };
}
function reminderText(r, s) { return t('remindText', remindInfo(r, s)); }
/** Текст для службы по нескольким рапортам сразу. */
function reminderForService(items) {
  if (items.length === 1) return reminderText(items[0].r, items[0].s);
  return [t('remindMany', items[0].s.name, items.length), ...items.map(x => t('remindLine', remindInfo(x.r, x.s))), t('remindEnd')].join('\n');
}
function pendingBy(name, reports = S.reports) {
  const k = name.trim().toUpperCase(), out = [];
  for (const r of reports) for (const s of r.services) if (pending(s) && s.name.trim().toUpperCase() === k) out.push({ r, s });
  return out.sort((a, b) => (b.s.open_days ?? 0) - (a.s.open_days ?? 0));
}

/** Скопировать текст напоминания и записать его в журнал (с «Отменить»). */
async function remindAndLog(items) {
  copyText(items.length === 1 ? reminderText(items[0].r, items[0].s) : reminderForService(items));
  const res = await call('log_reminders', items.map(x => x.s.id), '');
  setState(res.state);
  toast(`📋 ${t('copied')}<br>🔔 ${t('remindLogged')} <button class="toast-btn" data-unremind="${res.ids.join(',')}">${t('undo')}</button>`, 'good');
}
const shortDate = at => at ? ru(at.slice(0, 10)).slice(0, 5) : '';
/** Значки у строки службы: сколько раз напоминали, продлён ли срок. */
function svcMarks(s, rem = true) {
  let h = '';
  if (s.due_date) h += `<span class="mk mk-due" title="${esc(t('dueTo', ru(s.due_date)) + (s.due_reason ? ' — ' + s.due_reason : ''))}">⏱ ${ru(s.due_date).slice(0, 5)}</span>`;
  if (rem && s.reminders) h += `<span class="mk mk-rem" title="${esc(t('remindN', s.reminders) + ', ' + t('remindLast', ru(s.last_reminder.slice(0, 10))))}">🔔 ${s.reminders}</span>`;
  return h;
}
/** Итог по службе на главной: последнее напоминание по любому из её рапортов. */
function remSummary(list) {
  const last = list.map(x => x.s.last_reminder).filter(Boolean).sort().pop();
  return last ? `<span class="mk mk-rem" title="${esc(t('remHist'))}">🔔 ${t('remindLast', shortDate(last))}</span>` : '';
}
/** Строка контроля службы в карточке рапорта: срок, продление, журнал напоминаний. */
function svcCtlHtml(r, s) {
  const due = dueDate(r, s);
  const info = s.due_date ? t('dueTo', ru(s.due_date)) : due ? t('dueNormal', ru(due)) : '';
  return `<div class="svc-ctl" data-ctl="${s.id}">
    ${info ? `<span class="due-info${s.due_date ? ' ext' : ''}">⏱ ${info}${s.due_reason ? ` — <i>${esc(s.due_reason)}</i>` : ''}</span>` : ''}
    ${pending(s) ? `<button class="link-btn" data-due-edit="${s.id}">${t('dueExtend')}</button>` : ''}
    ${s.due_date ? `<button class="link-btn" data-due-reset="${s.id}">↺ ${t('dueReset')}</button>` : ''}
    <span class="grow"></span>
    <button class="link-btn rem-open" data-rem-open="${s.id}" title="${esc(t('remTip'))}">🔔 ${s.reminders ? `${t('remindN', s.reminders)} · ${t('remindLast', shortDate(s.last_reminder))}` : t('remHist')}</button>
    <div class="svc-pop hidden"></div></div>`;
}
async function openSvcPop(id, kind) {
  const box = $(`.svc-ctl[data-ctl="${id}"] .svc-pop`, $('#detail'));
  const x = findService(id);
  if (!box || !x) { ui.svcPop = null; return; }
  ui.svcPop = { id, kind };
  if (kind === 'due') {
    const due = x.s.due_date || dueDate(x.r, x.s) || S.today;
    box.innerHTML = `<div class="pop-row"><input type="date" class="due-in" value="${due}" min="${x.r.sent_date}">
      <input class="due-reason grow" placeholder="${esc(t('dueReasonPh'))}" value="${esc(x.s.due_reason || '')}">
      <button class="btn sm primary" data-due-save="${id}">${t('dueSave')}</button></div>`;
  } else {
    const list = await call('get_reminders', id);
    box.innerHTML = `<div class="rem-list">${list.length ? list.map(m => `<div class="rem-row"><span class="rem-at">${ru(m.at.slice(0, 10))} ${m.at.slice(11, 16)}</span>
        <span class="rem-note">${esc(m.note) || '<span class="muted">—</span>'}</span><span class="muted small">${esc(m.user || '')}</span>
        <button class="icon-btn" data-rem-del="${m.id}" title="${esc(t('remDel'))}">✕</button></div>`).join('') : `<div class="muted small">${t('remNone')}</div>`}</div>
      <div class="pop-row"><input class="rem-note-in grow" placeholder="${esc(t('remNotePh'))}"><button class="btn sm" data-rem-add="${id}">🔔 ${t('remAdd')}</button></div>`;
  }
  box.classList.remove('hidden');
  box.querySelector('input')?.focus();
}
async function svcCtlClick(el, d) {
  const ctl = el.closest('.svc-ctl'), id = +(ctl?.dataset.ctl || 0);
  if (d.dueEdit || d.remOpen) {
    const kind = d.dueEdit ? 'due' : 'rem';
    if (ui.svcPop && ui.svcPop.id === id && ui.svcPop.kind === kind) { ui.svcPop = null; return $('.svc-pop', ctl).classList.add('hidden'); }
    $$('.svc-pop', $('#detail')).forEach(p => p.classList.add('hidden'));
    return openSvcPop(id, kind);
  }
  if (d.dueReset) { ui.svcPop = null; setState(await call('set_service_due', +d.dueReset, null, '')); return toast(t('dueSaved'), 'good'); }
  if (d.dueSave) {
    const date = $('.due-in', ctl).value;
    if (!date) return;
    ui.svcPop = null;
    setState(await call('set_service_due', id, date, $('.due-reason', ctl).value));
    return toast(t('dueSaved'), 'good');
  }
  if (d.remAdd) { setState((await call('log_reminders', [id], $('.rem-note-in', ctl).value)).state); return; }
  if (d.remDel) { setState(await call('delete_reminder', [+d.remDel])); return; }
}

/* ================= Быстрые команды (Ctrl+K) ================= */
const cmd = { items: [], sel: 0 };
function cmdItems(q) {
  q = q.trim().toLowerCase();
  // команды ищем по началу слова («іс» найдёт службу ІС, но не «місяць»)
  const re = q && new RegExp('(^|[\\s:·(«/№_.-])' + q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
  const has = txt => !q || re.test(txt);
  const out = [];
  const add = (kind, icon, label, run, hint = '') => { if (has(label + ' ' + hint)) out.push({ kind, icon, label, run, hint }); };
  const icons = { home: '⌂', calendar: '▦', doccal: '▤', reports: '☰', analytics: '◔', settings: '⚙' };
  for (const v of Object.keys(icons)) add('cmdGo', icons[v], t(TITLES[v]), () => go(v));
  add('cmdAct', '＋', t('editNew'), () => $('#btnNew').click());
  add('cmdAct', '◎', t('cmdToday'), () => { if (ui.view !== 'calendar' && ui.view !== 'doccal') go('calendar'); $('#calToday').click(); });
  add('cmdAct', '⇄', t('cmdWeek'), () => { if (ui.view !== 'calendar' && ui.view !== 'doccal') go('calendar'); setCalRange(ui.calRange === 'week' ? 'month' : 'week'); });
  add('cmdAct', '🖨', t('cmdPrintWeek'), () => { const d = weekDoc(thisWeek()); printDoc(d.title, d.body); });
  add('cmdAct', '⇪', t('setImport'), () => startImport());
  add('cmdAct', '⌨', t('keysTitle'), () => showKeys());
  // напоминания службам, у которых есть просроченные ведомости
  const lateBy = new Map();
  for (const r of S.reports) for (const s of r.services) if (pending(s) && s.overdue) { const k = s.name.trim().toUpperCase(); lateBy.set(k, (lateBy.get(k) || { name: s.name.trim(), n: 0 })); lateBy.get(k).n++; }
  for (const { name, n } of [...lateBy.values()].sort((a, b) => b.n - a.n)) add('cmdAct', '📋', t('cmdRemind', name), () => remindAndLog(pendingBy(name)), `${n} · ${t('fLate')}`);
  for (const x of THEMES) add('cmdTheme', '◐', `${t('cmdTheme')}: ${x[LANG] || x.ru}`, () => pickTheme(x.id), t(x.dark ? 'themesDark' : 'themesLight'));
  if (q) {
    const x = quickParse(q);
    out.unshift({ kind: 'cmdNew', icon: '＋', label: `${t('cmdQuick')}: ${[x.date && ru(x.date), x.title, x.services.join(', ')].filter(Boolean).join(' · ')}`,
      hint: t('cmdQuickHint'), run: () => quickCreate(q) });
    const reps = S.reports.filter(r => [r.number, r.title, reportName(r), ...(r.tags || [])].some(v => String(v || '').toLowerCase().includes(q))).slice(0, 8);
    for (const r of reps) out.push({ kind: 'cmdRep', icon: '📄', label: reportName(r), hint: ru(r.sent_date), run: () => openDetail(r.id) });
  }
  return out.slice(0, 40);
}
function openPalette() {
  let o = $('#cmdOverlay');
  if (!o) {
    o = document.createElement('div'); o.id = 'cmdOverlay'; o.className = 'overlay cmd-overlay hidden';
    // как Spotlight: отдельная стеклянная капсула поиска и под ней стеклянная панель результатов
    o.innerHTML = `<div class="cmd-box">
      <label class="cmd-field"><svg class="cmd-search" viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 5 5"/></svg>
        <input class="cmd-in" autocomplete="off" spellcheck="false"><kbd class="cmd-kbd">Esc</kbd></label>
      <div class="cmd-panel"><div class="cmd-list"></div><div class="cmd-hint"></div></div></div>`;
    document.body.appendChild(o);
    o.addEventListener('mousedown', e => { if (e.target === o) closePalette(); });
    o.addEventListener('click', e => { const it = e.target.closest('[data-cmd]'); if (it) runCmd(+it.dataset.cmd); });
    o.addEventListener('mousemove', e => { const it = e.target.closest('[data-cmd]'); if (it && +it.dataset.cmd !== cmd.sel) { cmd.sel = +it.dataset.cmd; paintCmd(); } });
    const inp = $('.cmd-in', o);
    inp.addEventListener('input', () => { cmd.sel = 0; renderCmd(); });
    inp.addEventListener('keydown', e => {
      if (e.key === 'ArrowDown') { e.preventDefault(); cmd.sel = Math.min(cmd.items.length - 1, cmd.sel + 1); paintCmd(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); cmd.sel = Math.max(0, cmd.sel - 1); paintCmd(); }
      else if (e.key === 'Enter') { e.preventDefault(); runCmd(cmd.sel); }
      else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closePalette(); }
    });
  }
  const inp = $('.cmd-in', o);
  inp.placeholder = t('cmdPh'); inp.value = '';
  $('.cmd-hint', o).textContent = t('cmdHint');
  cmd.sel = 0; renderCmd();
  o.classList.remove('hidden');
  inp.focus();
}
function closePalette() { $('#cmdOverlay')?.classList.add('hidden'); }
function renderCmd() {
  const o = $('#cmdOverlay');
  cmd.items = cmdItems($('.cmd-in', o).value);
  let last = '';
  $('.cmd-list', o).innerHTML = cmd.items.length ? cmd.items.map((it, i) => {
    const head = it.kind !== last ? `<div class="cmd-group">${t(it.kind)}</div>` : '';
    last = it.kind;
    return `${head}<div class="cmd-item" data-cmd="${i}"><span class="cmd-ic">${it.icon}</span><span class="cmd-label">${esc(it.label)}</span><span class="cmd-sub">${esc(it.hint || '')}</span></div>`;
  }).join('') : `<div class="muted cmd-none">${t('cmdNone')}</div>`;
  paintCmd();
}
function paintCmd() {
  $$('#cmdOverlay .cmd-item').forEach(el => el.classList.toggle('sel', +el.dataset.cmd === cmd.sel));
  $(`#cmdOverlay .cmd-item[data-cmd="${cmd.sel}"]`)?.scrollIntoView({ block: 'nearest' });
}
function runCmd(i) {
  const it = cmd.items[i]; if (!it) return;
  closePalette();
  it.run();
}

/* ================= Печать и Word ================= */
const DOC_CSS = `body{font-family:"Times New Roman",serif;font-size:12pt;color:#000;margin:0}
  h1{font-size:14pt;text-align:center;margin:0 0 4pt}h2{font-size:12.5pt;margin:14pt 0 6pt}.unit{text-align:center;margin-bottom:10pt}
  .meta{margin:2pt 0}table{border-collapse:collapse;width:100%;margin-top:6pt}th,td{border:1px solid #000;padding:3pt 5pt;vertical-align:top;font-size:11pt}
  th{background:#eee;color:#000;text-transform:none;letter-spacing:0;font-weight:bold;white-space:normal}.num{text-align:center;white-space:nowrap}.sign{margin-top:28pt}.small{font-size:10pt;color:#333}.late{color:#a00}`;
function docShell(title, body) {
  return `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word"><head><meta charset="utf-8"><title>${esc(title)}</title>
    <style>@page{size:A4;margin:2cm 1.5cm 2cm 2.5cm}${DOC_CSS}</style></head><body>${body}</body></html>`;
}
function docHeader(title) {
  return `${S.settings.unit_name ? `<div class="unit">${esc(S.settings.unit_name)}</div>` : ''}<h1>${esc(title)}</h1>`;
}
function printDoc(title, body) {
  let area = $('#printArea');
  if (!area) { area = document.createElement('div'); area.id = 'printArea'; document.body.appendChild(area); }
  area.innerHTML = `<style>${DOC_CSS.replace(/(^|})\s*([^{}@]+){/g, (m, a, sel) => `${a} ${sel.split(',').map(x => x.trim() === 'body' ? '#printArea' : '#printArea ' + x.trim()).join(', ')}{`)}</style>${body}`;
  document.body.classList.add('printing');
  const done = () => { document.body.classList.remove('printing'); window.removeEventListener('afterprint', done); };
  window.addEventListener('afterprint', done);
  setTimeout(() => { window.print(); setTimeout(done, 500); }, 50);
}
async function saveWord(title, body) {
  const p = await call('save_doc', title, docShell(title, body));
  if (p) toast(t('docSaved', esc(p)), 'good');
}
let pendingDoc = null;
/** Меню «Печать / Word» у кнопки. builder() → { title, body }. */
function docMenu(anchor, builder) {
  pendingDoc = builder;
  const pv = $('#popover');
  pv.innerHTML = `<div class="pv-row"><button class="pv-open" data-doc-act="print">🖨<span>${t('docPrint')}</span></button></div>
    <div class="pv-row"><button class="pv-open" data-doc-act="word">📝<span>${t('docWord')}</span></button></div>`;
  pv.classList.remove('hidden');
  const r = anchor.getBoundingClientRect(), w = pv.offsetWidth, h = pv.offsetHeight;
  pv.style.left = Math.max(8, Math.min(r.left, innerWidth - w - 8)) + 'px';
  pv.style.top = (r.bottom + 6 + h > innerHeight ? Math.max(8, r.top - h - 6) : r.bottom + 6) + 'px';
}

function inventoryDoc(r) {
  const rows = [];
  const fileRows = (doc, files, date) => files.length
    ? files.forEach(f => rows.push([doc, f.name, date])) : rows.push([doc, `<i>${t('invNoFile')}</i>`, date]);
  fileRows(t('invReportDoc'), r.files.map(f => ({ name: esc(f.name) })), ru(r.sent_date));
  for (const s of r.services) fileRows(esc(t('invSheet', s.name)), s.files.map(f => ({ name: esc(f.name) })), s.received_date ? ru(s.received_date) : '—');
  fileRows(t('invOrder'), r.order_files.map(f => ({ name: esc(f.name) })), r.order_date ? ru(r.order_date) : '—');
  const title = t('invTitle');
  const body = `${docHeader(title)}
    <div class="meta"><b>${esc(reportName(r))}</b>${r.title ? ' — ' + esc(r.title) : ''}</div>
    <div class="meta">${t('kSent')}: ${ru(r.sent_date)}${docDate(r) ? ` · ${t('docDate')}: ${ru(docDate(r))}` : ''}</div>
    ${r.packed_at ? `<div class="meta">${t('xPackedAt')}: ${packedAt(r)}</div>` : ''}${r.archive_path ? `<div class="meta small">${esc(r.archive_path)}</div>` : ''}
    <table><tr><th class="num">${t('invNo')}</th><th>${t('invDoc')}</th><th>${t('invFile')}</th><th class="num">${t('invDate')}</th></tr>
    ${rows.map((x, i) => `<tr><td class="num">${i + 1}</td><td>${x[0]}</td><td>${x[1]}</td><td class="num">${x[2]}</td></tr>`).join('')}</table>
    <p>${t('invTotal', rows.filter(x => !String(x[1]).startsWith('<i>')).length)}</p>
    <p class="sign">${t('invMade')}: ____________________ &nbsp; ____________ &nbsp; «___» __________ 20__</p>
    <p class="small">${t('printedAt', nowStamp())}</p>`;
  return { title: `${t('docInventory')} ${reportName(r)}`, body };
}

function reportsListDoc(list) {
  const title = t('selListTitle');
  const body = `${docHeader(title)}<p class="small">${t('printedAt', nowStamp())}</p>
    <table><tr><th class="num">${t('invNo')}</th><th>${t('thReport')}</th><th>${t('thTopic')}</th><th class="num">${t('thSent')}</th><th>${t('dgServices')}</th><th class="num">${t('thSvcDone')}</th><th class="num">${t('thOrderShort')}</th><th>${t('thStatus')}</th></tr>
    ${list.map((r, i) => `<tr><td class="num">${i + 1}</td><td>${esc(reportName(r))}</td><td>${esc(r.title)}</td><td class="num">${ru(r.sent_date)}</td>
      <td>${r.services.map(s => esc(s.name) + (s.received_date ? ' ✓' : '')).join(', ')}</td><td class="num">${r.done_count}/${r.services.length}</td>
      <td class="num">${r.has_order ? (r.order_date ? ru(r.order_date) : '✓') : '—'}</td><td class="${r.overdue && !r.complete ? 'late' : ''}">${r.complete ? t('stBadgeDone') : r.overdue ? t('stBadgeLate') : t('stBadgeOpen')}</td></tr>`).join('')}</table>`;
  return { title: `${title} ${ru(S.today)}`, body };
}

/* ================= Недельная сводка ================= */
function weekStats(from, to) {
  const inR = d => d && d >= from && d <= to;
  const sent = S.reports.filter(r => inR(r.sent_date));
  const recv = [], late = [], newLate = [];
  for (const r of S.reports) for (const s of r.services) {
    if (inR(s.received_date)) recv.push({ r, s });
    if (pending(s) && s.overdue) { late.push({ r, s }); if (inR(dueDate(r, s))) newLate.push({ r, s }); }
  }
  const done = S.reports.filter(r => r.complete && r.services.length && inR(r.services.map(s => s.received_date || '').sort().pop()));
  return { from, to, sent, recv, late, newLate, done };
}
function weekDoc(w) {
  const title = t('wsTitle');
  const svcRows = list => list.map((x, i) => `<tr><td class="num">${i + 1}</td><td>${esc(x.s.name)}</td><td>${esc(reportName(x.r))}</td><td class="num">${ru(x.r.sent_date)}</td>
    <td class="num">${x.s.received_date ? ru(x.s.received_date) : t('days', x.s.open_days ?? 0)}</td></tr>`).join('');
  const head = `<tr><th class="num">${t('invNo')}</th><th>${t('thService')}</th><th>${t('thReport')}</th><th class="num">${t('thSent')}</th><th class="num">${t('xRecvDate')}</th></tr>`;
  const body = `${docHeader(title)}<div class="meta" style="text-align:center">${ru(w.from)} – ${ru(w.to)}</div>
    <table><tr><td>${t('wSent')}</td><td class="num">${w.sent.length}</td><td>${t('wRecv')}</td><td class="num">${w.recv.length}</td></tr>
      <tr><td>${t('wDone')}</td><td class="num">${w.done.length}</td><td>${t('kOverdueSvc')}</td><td class="num late">${w.late.length}</td></tr></table>
    <h2>${t('wsRecv')} (${w.recv.length})</h2>${w.recv.length ? `<table>${head}${svcRows(w.recv)}</table>` : '<p>—</p>'}
    <h2>${t('wsLate')} (${w.late.length})</h2>${w.late.length ? `<table>${head}${svcRows(w.late.sort((a, b) => (b.s.open_days ?? 0) - (a.s.open_days ?? 0)))}</table>` : '<p>—</p>'}
    <h2>${t('wsSent')} (${w.sent.length})</h2>${w.sent.length ? `<table><tr><th class="num">${t('invNo')}</th><th>${t('thReport')}</th><th>${t('thTopic')}</th><th class="num">${t('thSent')}</th><th>${t('dgServices')}</th></tr>
      ${w.sent.map((r, i) => `<tr><td class="num">${i + 1}</td><td>${esc(reportName(r))}</td><td>${esc(r.title)}</td><td class="num">${ru(r.sent_date)}</td><td>${r.services.map(s => esc(s.name)).join(', ')}</td></tr>`).join('')}</table>` : '<p>—</p>'}
    <p class="small">${t('printedAt', nowStamp())}</p>`;
  return { title: `${t('printSummary')} ${ru(w.from)}-${ru(w.to)}`, body };
}
function lastWeek() { const mon = mondayOf(S.today); return weekStats(addDays(mon, -7), addDays(mon, -1)); }
function thisWeek() { return weekStats(addDays(S.today, -6), S.today); }
/** Раз в неделю (первая проверка с понедельника) — уведомление со сводкой за прошлую неделю. */
async function checkWeekly() {
  if (S.settings.weekly === '0' || S.settings.notify !== '1') return;
  const key = mondayOf(S.today);
  if (S.settings.weekly_last === key) return;
  const w = lastWeek();
  await pushNotify(t('weeklyTitle', w.recv.length, w.late.length), t('weeklyBody', { sent: w.sent.length, recv: w.recv.length, done: w.done.length, late: w.late.length }));
  try { const st = await api.save_settings({ weekly_last: key }); S.settings = st.settings; } catch { }
}

/* ================= Главный экран ================= */
function renderHome() {
  const box = $('#homeBody');
  const reports = S.reports.filter(matches);
  const late = [], soon = [], recent = [], rows = [];
  let waiting = 0;
  const weekAgo = addDays(S.today, -7);
  for (const r of reports) for (const s of visibleServices(r)) {
    rows.push({ r, s });
    if (pending(s)) {
      waiting++;
      if (s.overdue) late.push({ r, s });
      else { const due = dueDate(r, s); if (due && due <= addDays(S.today, 5)) soon.push({ r, s, due }); }
    } else if (s.received_date && s.received_date >= weekAgo) recent.push({ r, s });
  }
  const toPack = reports.filter(r => r.needs_pack && S.settings.archive_dir);
  const noOrder = reports.filter(r => r.complete && !r.has_order);
  // просроченные — по службам
  const bySvc = new Map();
  for (const x of late) { const k = x.s.name.trim().toUpperCase(); (bySvc.get(k) || bySvc.set(k, []).get(k)).push(x); }
  const groups = [...bySvc.values()].map(list => list.sort((a, b) => (b.s.open_days ?? 0) - (a.s.open_days ?? 0))).sort((a, b) => b.length - a.length || (b[0].s.open_days ?? 0) - (a[0].s.open_days ?? 0));
  const d = parse(S.today), w = thisWeek();
  const lateHtml = groups.length ? groups.map(list => `<div class="h-svc">
      <div class="h-svc-head"><b>${hl(list[0].s.name)}</b><span class="badge late">${list.length}</span>${escBadge(list)}${contactHtml(list[0].s.name)}${remSummary(list)}<span class="grow"></span>
        <button class="btn sm" data-remind-svc="${esc(list[0].s.name)}" title="${esc(t('remindOne'))}">📋 ${t('remindAll')}</button></div>
      ${list.map(({ r, s }) => `<div class="h-row" data-open="${r.id}">${ordMark(r.has_order)}<span class="h-name">${dupBadge(r)}${hl(reportName(r, false))}</span>
        <span class="muted small nowrap">${t('sentOn', ru(r.sent_date))}</span>${svcMarks(s, false)}<span class="grow"></span><span class="h-late">${t('lateBy', (s.open_days ?? 0) - svcNorm(s))}</span></div>`).join('')}
    </div>`).join('') : `<div class="h-ok">✓ ${t('hAllGood')}</div>`;
  const soonHtml = soon.length ? soon.sort((a, b) => a.due.localeCompare(b.due)).map(({ r, s, due }) => `<div class="h-row" data-open="${r.id}">
      <span class="h-when">${ru(due).slice(0, 5)}</span><span class="h-name"><b>${hl(s.name)}</b> · ${hl(reportName(r))}</span>${svcMarks(s)}<span class="grow"></span>
      <span class="muted small">${t('inDays', CH.diff(S.today, due))}</span>
      <button class="icon-btn" data-remind="${s.id}" title="${esc(t('remindOne'))}">📋</button></div>`).join('') : `<div class="muted small h-empty">${t('hNothingSoon')}</div>`;
  const recentHtml = recent.length ? recent.sort((a, b) => b.s.received_date.localeCompare(a.s.received_date)).slice(0, 10).map(({ r, s }) => `<div class="h-row" data-open="${r.id}">
      <span class="h-when">${ru(s.received_date).slice(0, 5)}</span><span class="h-name"><b>${hl(s.name)}</b> · ${hl(reportName(r))}</span><span class="grow"></span>
      <span class="muted small ${s.overdue ? 'late-t' : ''}">${t('days', s.days ?? 0)}</span></div>`).join('') : `<div class="muted small h-empty">${t('hNoRecent')}</div>`;
  const listCard = (id, title, list, btn) => list.length ? `<div class="glass h-card${foldCls(id)}" data-sec="${id}">${foldHead(title, `<span class="muted">${list.length}</span>`)}
      ${list.slice(0, 8).map(r => `<div class="h-row" data-open="${r.id}">${ordMark(r.has_order)}<span class="h-name">${hl(reportName(r))}</span><span class="grow"></span>${btn(r)}</div>`).join('')}
      ${list.length > 8 ? `<div class="muted small">${t('impMore', list.length - 8)}</div>` : ''}</div>` : '';
  box.classList.toggle('stagger', ui.animate);
  box.innerHTML = `
    <div class="h-top" style="--i:0"><div><div class="h-date">${d.getDate()} ${t('monthsGen')[d.getMonth()]} ${d.getFullYear()}, ${t('weekdays')[d.getDay()].toLowerCase()}</div>
      <div class="muted">${t('homeHello')}</div></div><span class="grow"></span>
      <button class="btn ghost" data-fold-all>${homeFolded().size ? t('unfoldAll') : t('foldAll')}</button>
      <button class="btn" data-week-doc>🖨 ${t('printSummary')}</button></div>
    <div class="summary h-kpis" style="--i:1">
      <button class="kpi glass kpi-link ${late.length ? 'k-late' : ''}" data-scroll="#hAttention" title="${esc(t('showList'))}"><span>${t('kOverdueSvc')}</span><b style="color:var(--late)" data-count="${late.length}">0</b></button>
      <button class="kpi glass kpi-link" data-scroll="#hSoon" title="${esc(t('showList'))}"><span>${t('kSoon')}</span><b style="color:var(--p75)" data-count="${soon.length}">0</b></button>
      <button class="kpi glass kpi-link" data-rfilter="open" title="${esc(t('showList'))}"><span>${t('kWaiting')}</span><b style="color:var(--recv)" data-count="${waiting}">0</b></button>
      <button class="kpi glass kpi-link" data-scroll="#hRecent" title="${esc(t('showList'))}"><span>${t('wRecv')} · 7 ${t('dShort')}</span><b style="color:var(--done)" data-count="${w.recv.length}">0</b></button>
      <button class="kpi glass kpi-link" data-rfilter="noorder" title="${esc(t('showList'))}"><span>${t('kNoOrderDone')}</span><b style="color:var(--order)" data-count="${noOrder.length}">0</b></button>
    </div>
    ${homeTodo({ late, soon, groups, toPack, noOrder, reports })}
    ${rows.length ? `<div class="glass h-card h-charts-card${foldCls('charts')}" data-sec="charts" style="--i:3">${foldHead('📊 ' + t('hCharts'))}
      ${homeCharts(reports, rows)}
      <div class="dash-card h-tile h-monthly"><div class="dash-card-t">📈 ${t('hMonthly')}</div>${monthlyChart(rows, norm())}</div></div>` : ''}
    <div class="h-grid">
      <div class="glass h-card h-main${foldCls('att')}" data-sec="att" id="hAttention" style="--i:4">${foldHead('⚠ ' + t('hAttention'), `<span class="muted small">${t('hAttentionHint')}</span>`)}${lateHtml}</div>
      <div class="h-side">
        <div class="glass h-card${foldCls('soon')}" data-sec="soon" id="hSoon" style="--i:5">${foldHead('⏳ ' + t('hSoon'), `<span class="muted small">${t('hSoonHint')}</span>`)}${soonHtml}</div>
        <div class="glass h-card${foldCls('rem')}" data-sec="rem" id="hRem" style="--i:6">${foldHead('🔔 ' + t('hRem'), `<span class="muted small">${t('hRemHint')}</span>`)}${homeReminders()}</div>
        <div class="glass h-card${foldCls('recent')}" data-sec="recent" id="hRecent" style="--i:7">${foldHead('↙ ' + t('hRecent'), `<span class="muted small">${t('hRecentHint')}</span>`)}${recentHtml}</div>
        <div style="--i:8">${listCard('pack', '🗀 ' + t('hToPack'), toPack, r => `<button class="btn sm primary" data-pack="${r.id}">${t('packNow')}</button>`)}</div>
        <div style="--i:9">${listCard('noorder', '⚖ ' + t('hNoOrder'), noOrder, r => `<button class="btn sm" data-pick="order:${r.id}">＋ ${t('attachOrder')}</button>`)}</div>
      </div>
    </div>`;
  if (ui.animate) countUp(box); else $$('[data-count]', box).forEach(el => { el.textContent = el.dataset.count; });
}

/* ---------- Google Календарь ---------- */
function gcalPanel(st) {
  const on = st.gcal_connected === '1';
  const sw = (key, label) => `<label class="check"><input type="checkbox" data-gcal-key="${key}" ${st[key] !== '0' ? 'checked' : ''}><span class="switch"></span>${t(label)}</label>`;
  return `<div class="glass panel wide-panel gcal-panel" style="--i:3">
    <h2>📅 ${t('gcalTitle')}</h2>
    <p class="muted small" style="margin-top:0">${esc(t('gcalHint'))}</p>
    ${on ? `<div class="gcal-acc"><span class="gcal-dot"></span><b>${esc(t('gcalAs', st.gcal_email || 'Google'))}</b>
        <span class="grow"></span><button class="btn" id="btnGcalSync">⟳ ${t('gcalSync')}</button><button class="btn ghost" id="btnGcalOff">${t('gcalOff')}</button></div>
      <div class="gcal-status" id="gcalStatus"></div>
      <div class="gcal-sw">${sw('gcal_rep', 'gcalRep')}${sw('gcal_svc', 'gcalSvc')}${sw('gcal_pack', 'gcalPack')}${sw('gcal_ord', 'gcalOrd')}</div>
      <label class="field">${t('gcalCal')}<input data-gcal-key="gcal_calendar" value="${esc(st.gcal_calendar || '')}" placeholder="primary"></label>
      <button class="btn ghost" id="btnGcalHistory">${t('gcalHistory')}</button>`
    : `<button class="btn primary gcal-big" id="btnGcalConnect">📅 ${t('gcalConnect')}</button>
      ${st.gcal_builtin === '1' || (st.gcal_client_id && st.gcal_client_secret) ? `<p class="muted small">${esc(t('gcalOneClick'))}</p>` : ''}
      <div class="gcal-need ${ui.gcalNeedKey ? '' : 'hidden'}" id="gcalNeed">
        <p class="small">${esc(t('gcalNeedKey'))}</p>
        <div class="transfer-btns"><button class="btn" id="btnGcalConsole">↗ ${t('gcalConsole')}</button><button class="btn ghost" id="btnGcalKey">${t('gcalKey')}</button></div>
        <details class="gcal-how"><summary>${t('gcalSetup')}</summary><ol class="pin-steps small">${t('gcalSteps').map(x => `<li>${esc(x)}</li>`).join('')}</ol>
          <label class="field">${t('gcalId')}<input data-gcal-key="gcal_client_id" value="${esc(st.gcal_client_id || '')}" placeholder="…apps.googleusercontent.com" spellcheck="false"></label>
          <label class="field">${t('gcalSecret')}<input type="password" data-gcal-key="gcal_client_secret" value="${esc(st.gcal_client_secret || '')}" spellcheck="false"></label></details>
      </div>`}
  </div>`;
}
/** Одна кнопка: ключ берётся встроенный, свой или из «Загрузок»; если его нет — показываем, как получить. */
async function gcalConnect(b) {
  if (b) { b.disabled = true; b.textContent = t('gcalWaiting'); }
  try {
    ui.gcalNeedKey = false;
    setState(await api.gcal_connect());
    toast(t('gcalConnected'), 'good');
  } catch (err) {
    if (String(err).includes('NEED_KEY')) ui.gcalNeedKey = true;
    else toast(t('error') + ': ' + esc(err), 'bad');
    renderSettings();
  }
}
function gcalStatus(text) {
  const el = $('#gcalStatus'); if (!el) return;
  const v = text ?? S.settings.gcal_status ?? '';
  const [kind, msg] = v.includes('|') ? v.split(/\|(.*)/s) : ['', v];
  el.className = 'gcal-status ' + (kind === 'err' ? 'bad' : kind === 'ok' ? 'good' : '');
  el.textContent = kind === 'err' ? t('gcalErr', msg) : kind === 'ok' ? t('gcalLast', msg) : (msg || t('gcalNever'));
}
/** После любых изменений — тихая синхронизация (сервер сам сравнит и отправит только разницу). */
function gcalAutoSync() {
  if (S.settings.gcal_connected !== '1') return;
  clearTimeout(gcalAutoSync._t);
  gcalAutoSync._t = setTimeout(() => api.gcal_sync().catch(() => { }), 1500);
}

/* ---------- Уровень эскалации по дням просрочки (как ступени напоминаний в системах контроля исполнения) ---------- */
function escLevel(lateDays) { return lateDays >= 14 ? 3 : lateDays >= 7 ? 2 : 1; }
function escBadge(list) {
  const worst = Math.max(...list.map(x => (x.s.open_days ?? 0) - svcNorm(x.s)));
  const lv = escLevel(worst);
  return `<span class="esc esc-${lv}" title="${esc(t('escHint'))}">${['', '①', '②', '③'][lv]} ${t('escT' + lv)}</span>`;
}

/* ---------- Сворачиваемые карточки главной (состояние помнится) ---------- */
function homeFolded() { try { return new Set(JSON.parse(localStorage.getItem('home_fold') || '[]')); } catch { return new Set(); } }
function foldCls(id) { return homeFolded().has(id) ? ' folded' : ''; }
function foldHead(title, extra = '') {
  return `<div class="h-title" data-fold title="${esc(t('foldHint'))}"><span class="h-title-t">${title}</span>${extra}
    <span class="fold-ch" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="m7 10 5 5 5-5"/></svg></span></div>`;
}
function bindHomeFold() {
  const box = $('#homeBody');
  box.addEventListener('click', e => {
    const all = e.target.closest('[data-fold-all]');
    if (all) {
      const ids = $$('[data-sec]', box).map(x => x.dataset.sec), f = homeFolded();
      const fold = !f.size;
      $$('[data-sec]', box).forEach(x => x.classList.toggle('folded', fold));
      localStorage.setItem('home_fold', JSON.stringify(fold ? ids : []));
      all.textContent = fold ? t('unfoldAll') : t('foldAll');
      return;
    }
    const h = e.target.closest('[data-fold]'); if (!h || e.target.closest('a, button:not([data-fold])')) return;
    const card = h.closest('[data-sec]'); if (!card) return;
    const f = homeFolded(), id = card.dataset.sec;
    if (card.classList.toggle('folded')) f.add(id); else f.delete(id);
    localStorage.setItem('home_fold', JSON.stringify([...f]));
    const btn = $('[data-fold-all]', box); if (btn) btn.textContent = f.size ? t('unfoldAll') : t('foldAll');
  });
}

/* ---------- Нижнюю панель можно свернуть в маленький значок ---------- */
function bindDockMin() {
  const dock = $('#dock'); if (!dock) return;
  const btn = document.createElement('button');
  btn.type = 'button'; btn.className = 'dock-min-btn';
  btn.innerHTML = '<svg viewBox="0 0 24 24"><path d="m7 10 5 5 5-5"/></svg>';
  dock.appendChild(btn);
  const set = min => {
    dock.classList.toggle('min', min); document.body.classList.toggle('dock-min', min);
    localStorage.setItem('dock_min', min ? '1' : '0');
    btn.title = t('dockHide'); dock.title = min ? t('dockShow') : '';
    dock.classList.remove('pop'); void dock.offsetWidth; dock.classList.add('pop');
    requestAnimationFrame(() => { moveDockLens(true); alignBottomBar(); });
  };
  btn.addEventListener('click', e => { e.stopPropagation(); set(true); });
  // свёрнутая панель: любой щелчок по значку разворачивает её
  dock.addEventListener('click', e => { if (dock.classList.contains('min')) { e.stopPropagation(); e.preventDefault(); set(false); } }, true);
  set(localStorage.getItem('dock_min') === '1');
}

/** Подсказки «что сделать»: короткий список дел с кнопкой прямо в строке. */
function homeTodo({ late, soon, groups, toPack, noOrder, reports }) {
  const items = [];
  for (const list of groups) {
    const last = list.map(x => x.s.last_reminder).filter(Boolean).sort().pop();
    // напоминали недавно (2 дня) — не дёргаем
    if (last && CH.diff(last.slice(0, 10), S.today) < 2) continue;
    items.push({ ic: '📋', kind: 'late', text: t('tdRemind', list[0].s.name, list.length, last && shortDate(last)),
      btn: `<button class="btn sm" data-remind-svc="${esc(list[0].s.name)}">${t('tdRemindBtn')}</button>` });
  }
  const dueSoon = late.length + soon.length ? soon.filter(x => x.s.due_date && x.due <= addDays(S.today, 3)) : [];
  if (dueSoon.length) items.push({ ic: '⏱', kind: 'warn', text: t('tdDueSoon', dueSoon.length), btn: `<button class="btn sm ghost" data-scroll="#hSoon">${t('tdShow')}</button>` });
  else if (soon.length) items.push({ ic: '⏳', kind: 'warn', text: t('tdSoon', soon.length), btn: `<button class="btn sm ghost" data-scroll="#hSoon">${t('tdShow')}</button>` });
  if (toPack.length) items.push({ ic: '🗀', kind: 'ok', text: t('tdPack', toPack.length), btn: `<button class="btn sm primary" data-pack-all>${t('tdPackAll')}</button>` });
  if (S.settings.cloud_dir) {
    const stale = reports.filter(r => r.packed && (!r.cloud_at || (r.packed_at && r.cloud_at < r.packed_at)));
    if (stale.length) items.push({ ic: '☁', kind: 'ok', text: t('tdCloud', stale.length), btn: `<button class="btn sm" data-cloud-all>${t('tdCopyAll')}</button>` });
  }
  if (noOrder.length) items.push({ ic: '⚖', kind: 'order', text: t('tdNoOrder', noOrder.length), btn: `<button class="btn sm ghost" data-rfilter="noorder">${t('tdShow')}</button>` });
  const noFile = reports.filter(r => !r.files.length);
  if (noFile.length) items.push({ ic: '📄', kind: 'order', text: t('tdNoFile', noFile.length), btn: `<button class="btn sm ghost" data-missing="#mNoFile">${t('tdShow')}</button>` });
  return `<div class="glass h-card h-todo${foldCls('todo')}" data-sec="todo" style="--i:2">${foldHead('💡 ' + t('hTodo'), items.length ? `<span class="muted">${items.length}</span>` : '')}
    ${items.length ? items.map(x => `<div class="td-row td-${x.kind}"><span class="td-ic">${x.ic}</span><span class="td-text">${esc(x.text)}</span>${x.btn}</div>`).join('')
      : `<div class="h-ok">✓ ${t('hTodoNone')}</div>`}</div>`;
}

/** Графики главной: ведомости, рапорты/приказы, загрузка служб. */
function homeCharts(reports, rows) {
  if (!rows.length) return '';
  const c = { ok: 0, lateRecv: 0, wait: 0, over: 0 };
  for (const { s } of rows) {
    if (s.done || s.received_date) (s.days != null && svcNorm(s) && s.days > svcNorm(s) ? c.lateRecv++ : c.ok++);
    else (s.overdue ? c.over++ : c.wait++);
  }
  const r = { doneOrd: 0, doneNo: 0, open: 0, late: 0 };
  for (const x of reports) {
    if (x.complete) (x.has_order ? r.doneOrd++ : r.doneNo++);
    else (x.overdue ? r.late++ : r.open++);
  }
  const svc = serviceSummary(reports).slice(0, 8);
  const max = Math.max(1, ...svc.map(g => g.total));
  const bars = svc.map(g => `<button class="hs-row" data-svc-search="${esc(g.name)}" title="${esc(t('hBySvcHint'))}">
      <span class="hs-name">${esc(g.name)}</span>
      <span class="hs-bar" style="--w:${(g.total / max * 100).toFixed(1)}%"><i class="ok" style="flex:${g.got}"></i><i class="wait" style="flex:${g.wait - g.late}"></i><i class="late" style="flex:${g.late}"></i></span>
      <span class="hs-num">${g.got}/${g.total}${g.late ? ` <b class="late-t">${g.late}</b>` : ''}</span></button>`).join('');
  return `<div class="h-charts">
    <div class="dash-card h-tile"><div class="dash-card-t">${t('hSheets')}</div>${donutChart([
      { value: c.ok, color: 'var(--done)', label: t('chInTerm') },
      { value: c.lateRecv, color: 'var(--p75)', label: t('chLateRecv') },
      { value: c.wait, color: 'rgba(var(--ink-rgb),.28)', label: t('chWaiting') },
      { value: c.over, color: 'var(--late)', label: t('chOverdue') },
    ], Math.round((c.ok + c.lateRecv) / rows.length * 100), t('hSheetsGot'))}</div>
    <div class="dash-card h-tile"><div class="dash-card-t">${t('hReports')}</div>${donutChart([
      { value: r.doneOrd, color: 'var(--done)', label: t('rDoneOrd') },
      { value: r.doneNo, color: 'var(--order)', label: t('rDoneNoOrd') },
      { value: r.open, color: 'var(--sent)', label: t('rOpen') },
      { value: r.late, color: 'var(--late)', label: t('rLate') },
    ], Math.round(r.doneOrd / Math.max(1, reports.length) * 100), t('hReportsClosed'))}</div>
    <div class="dash-card h-tile"><div class="dash-card-t">${t('hBySvc')}<span class="muted small"> · ${t('hBySvcHint')}</span></div><div class="hs-list">${bars}</div>
      <div class="hs-legend muted small"><span><i class="ok"></i>${t('chInTerm').split(' ')[0]}</span><span><i class="wait"></i>${t('chWaiting')}</span><span><i class="late"></i>${t('chOverdue')}</span></div></div>
  </div>`;
}

/** Последние напоминания: когда, какой службе, по какому рапорту. */
function homeReminders() {
  const list = (S.recent_reminders || []).slice(0, 8);
  if (!list.length) return `<div class="muted small h-empty">${t('hRemNone')}</div>`;
  return list.map(m => {
    const r = findReport(m.report_id);
    return `<div class="h-row" data-open="${m.report_id}"><span class="h-when">${ru(m.at.slice(0, 10)).slice(0, 5)}</span>
      <span class="h-name"><b>${hl(m.service)}</b> · ${r ? hl(reportName(r)) : '—'}${m.note ? ` <span class="muted">— ${esc(m.note)}</span>` : ''}</span>
      <span class="grow"></span><span class="muted small nowrap">${m.at.slice(11, 16)}</span></div>`;
  }).join('');
}

/* ---------- Отсутствующие файлы: кнопки прикрепить ---------- */
function missBtns(r) {
  return (r.files.length ? '' : `<button class="btn sm" data-pick="report:${r.id}">＋ ${t('addReport')}</button>`)
    + (r.has_order ? '' : `<button class="btn sm" data-pick="order:${r.id}">＋ ${t('addOrder')}</button>`);
}

/* ---------- Копии пакетов в OneDrive ---------- */
function cloudRow(r) {
  const has = !!r.cloud_at, stale = has && r.packed_at && r.cloud_at < r.packed_at;
  return `<div class="arch-row cloud ${has && !stale ? 'ok' : ''}"><span class="arch-ic">☁</span>
    <div class="grow">${has ? `<b>${t('cloudAt', ru(r.cloud_at.slice(0, 10)) + ' ' + r.cloud_at.slice(11, 16))}</b>${stale ? ` <span class="late-t small">· ${t('cloudStale')}</span>` : ''}
      <div class="muted small path">${esc(r.cloud_path || '')}</div>` : `<span class="muted">${t('cloudNone')}</span>`}</div>
    ${has && r.cloud_path ? `<button class="btn sm" data-open-folder="${esc(r.cloud_path)}">📂</button>` : ''}
    <button class="btn sm ${has && !stale ? '' : 'primary'}" data-cloud="${r.id}">☁ ${t(has ? 'cloudRefresh' : 'cloudBtn')}</button></div>`;
}
function cloudSettings(st) {
  const od = S.onedrive, sugg = od && `${od}\\Рапорт-Контроль`;
  return `<div class="cloud-set"><div class="h3">☁ ${t('cloudTitle')}</div>
    <label class="field">${t('cloudDir')}
      <div class="path-row"><code class="grow">${st.cloud_dir ? esc(st.cloud_dir) : `<span class="muted">${t('notSet')}</span>`}</code>
        <button class="btn" id="btnCloudDir">${t('cloudPick')}</button>
        ${st.cloud_dir ? `<button class="btn ghost" data-open-folder="${esc(st.cloud_dir)}">📂</button>` : ''}</div>
      ${sugg && st.cloud_dir !== sugg ? `<button class="btn sm ghost cloud-use" data-cloud-use="${esc(sugg)}">${esc(t('cloudUse', sugg))}</button>` : ''}
      ${od ? '' : `<small>${t('cloudNoOd')}</small>`}
      <small>${t('cloudHint')}</small></label>
    <label class="check"><input type="checkbox" id="setCloudAuto" ${st.cloud_auto === '1' ? 'checked' : ''}><span class="switch"></span>${t('cloudAuto')}</label>
    ${st.cloud_dir ? `<button class="btn" data-cloud-all>☁ ${t('cloudAll')}</button>` : ''}</div>`;
}
async function cloudOne(id) {
  if (!S.settings.cloud_dir) { toast(t('cloudNeedDir'), 'bad'); return go('settings'); }
  const res = await call('backup_package', id);
  setState(res.state);
  toast('☁ ' + t('cloudDone', res.files) + `<br><span class="small">${esc(res.path)}</span>`, 'good');
}
async function cloudAll() {
  if (!S.settings.cloud_dir) { toast(t('cloudNeedDir'), 'bad'); return go('settings'); }
  const res = await call('backup_all_packages', false);
  setState(res.state);
  toast('☁ ' + t('cloudAllDone', res.done, res.failed.length) + res.failed.map(f => `<br><span class="small">${esc(f.label)}: ${esc(f.error)}</span>`).join(''), res.failed.length ? 'bad' : 'good');
}
/** Перейти к списку рапортов с фильтром (из боковой сводки, плашек и подсказок). */
function gotoReports(f) {
  go('reports');
  ui.filter = f;
  $$('#reportFilter button').forEach(b => b.classList.toggle('active', b.dataset.f === f));
  ui.animate = true; renderReports(); ui.animate = false;
}
function scrollToEl(sel) {
  const el = $(sel); if (!el) return;
  el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash');
}

/* ================= Календарь: неделя ================= */
function weekStart() { if (!ui.week) ui.week = mondayOf(ui.selected || S.today); return ui.week; }
function shiftWeek(dir) {
  ui.week = addDays(weekStart(), dir * 7);
  ui.month = firstOfMonth(parse(addDays(ui.week, 3)));
  ui.calDir = dir > 0 ? 'left' : 'right';
  renderCalendar();
}
function setCalRange(range) {
  ui.calRange = range; localStorage.setItem('calRange', range);
  if (range === 'week') { ui.week = mondayOf(daySelected() ? ui.selected : (ui.month.getMonth() === parse(S.today).getMonth() && ui.month.getFullYear() === parse(S.today).getFullYear() ? S.today : iso(ui.month))); ui.month = firstOfMonth(parse(addDays(ui.week, 3))); }
  ui.animate = true; renderCalendar(); ui.animate = false;
}
function renderRangeSwitch() {
  let seg = $('#calRange');
  if (!seg) {
    seg = document.createElement('div'); seg.id = 'calRange'; seg.className = 'seg cal-range';
    $('#calToday').after(seg);
    seg.onclick = e => { const b = e.target.closest('[data-range]'); if (b) setCalRange(b.dataset.range); };
  }
  seg.innerHTML = `<button data-range="month" class="${ui.calRange !== 'week' ? 'active' : ''}">${t('calMonthMode')}</button><button data-range="week" class="${ui.calRange === 'week' ? 'active' : ''}">${t('calWeekMode')}</button>`;
}
function weekCard(r, ev, date) {
  const n = r.services.length, p = n ? Math.round(r.done_count / n * 100) : 0, lvl = reportLevel(r) || 'g0';
  const second = docMode() ? r.sent_date : docDate(r);
  const jump = second ? `<button class="ddate ${docMode() ? 'sent' : ''}" data-jump="${docMode() ? 'sent' : 'doc'}:${second}" title="${esc(docMode() ? t('jumpSent') : t('jumpDoc'))}">${docMode() ? '↗ ' : ''}${ru(second)}</button>` : '';
  const got = ev.filter(e => e.type === 'recv' && e.r.id === r.id).length;
  return `<div class="wcard lv-${lvl}${q() && reportHit(r) ? ' hit' : ''}" data-rb="${r.id}" style="--p:${p}%" title="${esc(docMode() ? '' : t('dragHint'))}">
    <div class="wc-top">${ordMark(r.has_order)}<span class="wc-name">${dupBadge(r)}${hl(reportName(r, false)).replace(/_/g, '_<wbr>')}</span><span class="wc-pct">${p}%</span></div>
    ${r.title ? `<div class="wc-title">${hl(r.title)}</div>` : ''}
    <div class="wc-meta">${jump}${got ? `<span class="muted small">↙ ${got}</span>` : ''}${tagChips(r)}</div>
    <div class="wc-svcs">${visibleServices(r).map(s => `<span class="wc-svc ${s.done ? 'ok' : s.overdue ? 'late' : ''}" title="${esc(s.received_date ? ru(s.received_date) : t('waitingN', s.open_days ?? 0))}">${s.done ? '✓ ' : ''}${hl(s.name)}</span>`).join('')}</div>
    <div class="rb-bar"><i style="width:${Math.max(p, 3)}%"></i></div></div>`;
}
function renderWeek() {
  const ws = weekStart(), map = eventsByDay();
  const a = parse(ws), b = parse(addDays(ws, 6));
  $('#calMonth').textContent = a.getMonth() === b.getMonth()
    ? `${a.getDate()} – ${b.getDate()} ${t('monthsGen')[b.getMonth()]} ${b.getFullYear()}`
    : `${a.getDate()} ${t('monthsGen')[a.getMonth()].slice(0, 3)}. – ${b.getDate()} ${t('monthsGen')[b.getMonth()].slice(0, 3)}. ${b.getFullYear()}`;
  $('#calDow').innerHTML = t('dow').map(d => `<span>${d}</span>`).join('');
  let html = '';
  for (let i = 0; i < 7; i++) {
    const key = addDays(ws, i), d = parse(key), ev = map[key] || [];
    const sent = ev.filter(e => e.type === (docMode() ? 'doc' : 'sent')).map(e => e.r);
    const ids = new Set(sent.map(r => r.id));
    const rest = ev.filter(e => !ids.has(e.r.id));
    const cls = ['day', 'wday'];
    if (d.getDay() === 0 || d.getDay() === 6) cls.push('weekend');
    if (key === S.today) cls.push('today');
    if (key === ui.selected) cls.push('selected');
    html += `<div class="${cls.join(' ')}" data-date="${key}" style="--i:${i}">
      <div class="dhead"><div class="num">${d.getDate()}</div><span class="muted small">${t('monthsGen')[d.getMonth()]}</span>${sent.length ? `<span class="rb-count"><b>${sent.length}</b> ${t('nRepShort')}</span>` : ''}</div>
      ${sent.map(r => weekCard(r, ev, key)).join('')}
      ${rest.map(e => `<div class="chip ${chipClass(e)}" title="${esc(chipText(e))}">${hl(chipText(e))}</div>`).join('')}</div>`;
  }
  const grid = $('#calGrid');
  grid.innerHTML = html;
  grid.classList.add('week');
  grid.classList.remove('anim', 'slide-left', 'slide-right');
  if (ui.animate || ui.calDir) { void grid.offsetWidth; grid.classList.add(ui.calDir ? 'slide-' + ui.calDir : 'anim'); ui.calDir = ''; }
  renderDayPanel();
}

/* ================= Перетаскивание рапорта на другой день ================= */
function bindCalendarDrag() {
  const grid = $('#calGrid');
  let drag = null, suppressClick = false;
  grid.addEventListener('pointerdown', e => {
    if (docMode() || e.button !== 0 || e.target.closest('button, [data-jump], [data-files]')) return;
    const el = e.target.closest('[data-rb], [data-drag]');
    if (!el) return;
    const r = findReport(+(el.dataset.rb || el.dataset.drag));
    if (!r) return;
    drag = { r, x: e.clientX, y: e.clientY, el, ghost: null, target: null };
  });
  window.addEventListener('pointermove', e => {
    if (!drag) return;
    if (!drag.ghost) {
      if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 7) return;
      drag.ghost = document.createElement('div');
      drag.ghost.className = 'drag-ghost';
      drag.ghost.innerHTML = `↗ ${esc(reportName(drag.r))}`;
      document.body.appendChild(drag.ghost);
      document.body.classList.add('dragging-report');
      drag.el.classList.add('drag-src');
    }
    drag.ghost.style.left = e.clientX + 12 + 'px';
    drag.ghost.style.top = e.clientY + 10 + 'px';
    const day = document.elementFromPoint(e.clientX, e.clientY)?.closest('#calGrid .day');
    if (drag.target !== day) { drag.target?.classList.remove('drop-target'); drag.target = day; day?.classList.add('drop-target'); }
  });
  const end = async () => {
    if (!drag) return;
    const { r, ghost, target, el } = drag;
    drag = null;
    if (!ghost) return;
    ghost.remove(); el.classList.remove('drag-src'); target?.classList.remove('drop-target');
    document.body.classList.remove('dragging-report');
    suppressClick = true; setTimeout(() => { suppressClick = false; }, 50);
    const to = target?.dataset.date;
    if (!to || to === r.sent_date) return;
    if (!(await ask(t('moveAsk', reportName(r), ru(r.sent_date), ru(to)), t('moveBtn')))) return;
    setState(await call('set_sent_date', r.id, to));
    ui.selected = to;
    renderCalendar();
    toast(t('moved', ru(to)), 'good');
  };
  window.addEventListener('pointerup', end);
  window.addEventListener('pointercancel', () => { if (drag?.ghost) { drag.ghost.remove(); drag.el.classList.remove('drag-src'); drag.target?.classList.remove('drop-target'); document.body.classList.remove('dragging-report'); } drag = null; });
  grid.addEventListener('click', e => { if (suppressClick) { e.stopPropagation(); e.preventDefault(); } }, true);
}

/* ================= Массовые действия (список рапортов) ================= */
function enhanceReportList() {
  const box = $('#reportList');
  // в группировке «по службам» выбор не показываем
  if (ui.reportGroup === 'list') {
    for (const card of $$('.rcard[data-open]', box)) {
      const id = +card.dataset.open;
      card.classList.toggle('picked', ui.sel.has(id));
      card.insertAdjacentHTML('afterbegin', `<label class="rsel" data-sel="${id}" title="${esc(t('selAll'))}"><input type="checkbox" ${ui.sel.has(id) ? 'checked' : ''}><i></i></label>`);
      const sub = card.querySelector('.sub');
      if (sub && tagsOf(findReport(id) || {}).length) sub.insertAdjacentHTML('beforeend', ' ' + tagChips(findReport(id)));
    }
  }
  renderBulkBar();
}
function visibleReportIds() { return S.reports.filter(matches).filter(REPORT_FILTERS[ui.filter] || REPORT_FILTERS.all).map(r => r.id); }
function renderBulkBar() {
  let bar = $('#bulkBar');
  if (!bar) { bar = document.createElement('div'); bar.id = 'bulkBar'; bar.className = 'bulk-bar glass'; $('#view-reports').appendChild(bar); }
  // выбранные, которых больше нет, убираем
  for (const id of [...ui.sel]) if (!findReport(id)) ui.sel.delete(id);
  const n = ui.sel.size;
  bar.classList.toggle('show', n > 0 && ui.view === 'reports' && ui.reportGroup === 'list');
  if (!n) return;
  bar.innerHTML = `<b>${t('selected', n)}</b>
    <button class="btn sm ghost" data-bulk="all">${t('selAll')}</button><button class="btn sm ghost" data-bulk="none">${t('selNone')}</button>
    <span class="bb-sep"></span>
    <input type="date" id="bulkDate" value="${S.today}"><button class="btn sm" data-bulk="recv" title="${esc(t('bulkRecvTip'))}">✓ ${t('bulkRecv')}</button>
    <button class="btn sm" data-bulk="remind">📋 ${t('bulkRemind')}</button>
    <button class="btn sm" data-bulk="pack">🗀 ${t('bulkPack')}</button>
    <button class="btn sm" data-bulk="excel">⇩ ${t('bulkExcel')}</button>
    <button class="btn sm" data-bulk="print">🖨 ${t('bulkPrint')}</button>
    <button class="btn sm danger" data-bulk="del">🗑 ${t('bulkDel')}</button>`;
}
async function bulkAction(act, btn) {
  const ids = [...ui.sel].filter(findReport), list = ids.map(findReport);
  if (act === 'all') { visibleReportIds().forEach(id => ui.sel.add(id)); return renderReports(); }
  if (act === 'none') { ui.sel.clear(); return renderReports(); }
  if (act === 'recv') {
    const d = $('#bulkDate').value || S.today;
    if (!list.some(r => r.services.some(s => !s.received_date))) return toast(t('bulkNoPending'));
    if (!(await ask(t('bulkRecvAsk', ids.length, ru(d)), t('bulkRecv')))) return;
    const res = await call('bulk_received', ids, d);
    setState(res.state); return toast(t('bulkRecvDone', res.changed), 'good');
  }
  if (act === 'remind') {
    const by = new Map();
    for (const r of list) for (const s of r.services) if (pending(s)) { const k = s.name.trim().toUpperCase(); (by.get(k) || by.set(k, []).get(k)).push({ r, s }); }
    if (!by.size) return toast(t('bulkNoPending'));
    return copyText([...by.values()].map(reminderForService).join('\n\n'));
  }
  if (act === 'pack') {
    let n = 0;
    for (const id of ids) { try { await packReport(id, true); n++; } catch { } }
    return toast(t('bulkPacked', n), 'good');
  }
  if (act === 'excel') {
    const rows = [];
    for (const r of list) for (const s of r.services.length ? r.services : [null]) rows.push({
      [t('thReport')]: reportName(r), [t('thTopic')]: r.title, [t('xSentDate')]: ru(r.sent_date), [t('fTags')]: tagsOf(r).join(', '),
      [t('thService')]: s ? s.name : '', [t('xRecvDate')]: s?.received_date ? ru(s.received_date) : '', [t('thTerm')]: s ? (s.days ?? '') : '',
      [t('xWait')]: s && s.days == null ? s.open_days : '', [t('thStatus')]: s ? (s.done ? t('sHasFile') : s.overdue ? t('sLate') : t('sExpected')) : '',
      [t('order')]: r.has_order ? (r.order_date ? ru(r.order_date) : t('sOrderOk')) : t('sOrderNo') });
    const path = await call('export_report', t('selListTitle'), [{ name: t('selListTitle'), rows }]);
    if (path) toast(t('savedTo', esc(path)), 'good');
    return;
  }
  if (act === 'print') return docMenu(btn, () => reportsListDoc(list.sort((a, b) => a.sent_date.localeCompare(b.sent_date))));
  if (act === 'del') {
    if (!(await ask(t('bulkDelAsk', ids.length), t('bulkDel'), true))) return;
    setState(await call('bulk_delete', ids));
    ui.sel.clear(); renderReports();
    return undoToast(ids);
  }
}

/* ================= Корзина ================= */
function undoToast(reportIds) {
  toast(`🗑 ${t('movedToTrash')} <button class="toast-btn" data-undo="${reportIds.join(',')}">${t('undo')}</button>`);
}
async function undoDelete(ids) {
  const set = new Set(ids.split(',').map(Number));
  const items = (S.trash || []).filter(x => x.kind === 'report' && set.has(x.report_id));
  let st = null;
  for (const x of items) st = await call('restore_trash', x.id);
  if (st) { setState(st); toast(t('restored'), 'good'); }
}
function trashHtml() {
  const list = S.trash || [];
  if (!list.length) return `<div class="muted small">${t('trashEmpty')}</div>`;
  return `<div class="trash-list">${list.map(x => {
    const info = x.kind === 'report'
      ? `${x.sent_date ? t('sentOn', ru(x.sent_date)) : ''}${x.info.title ? ' · ' + esc(x.info.title) : ''}${x.info.services?.length ? ' · ' + esc(x.info.services.join(', ')) : ''}`
      : `${esc(x.info.what || '')} · <span title="${esc(x.info.path || '')}">${esc(x.info.path || '')}</span>`;
    return `<div class="trash-row"><span class="tr-ic">${x.kind === 'report' ? '📋' : '📄'}</span>
      <div class="grow"><b>${x.kind === 'report' ? t('trashReport') : t('trashFile')}: ${esc(x.label)}</b><div class="muted small">${info}</div>
        <div class="muted small">🗑 ${ru(x.deleted_at.slice(0, 10))} ${x.deleted_at.slice(11, 16)} · ${t('trashLeft', x.days_left)}</div></div>
      <button class="btn sm" data-trash-restore="${x.id}">↶ ${t('trashRestore')}</button>
      <button class="btn sm ghost" data-trash-purge="${x.id}" title="${esc(t('trashPurge'))}">✕</button></div>`;
  }).join('')}</div>`;
}

/* ================= Журнал изменений ================= */
function histAction(a) { return (t('hist') || {})[a] || a; }
function histRow(h, withReport) {
  const exists = h.report_id && findReport(h.report_id);
  return `<div class="hist-row"><span class="hist-at">${ru(h.at.slice(0, 10))} ${h.at.slice(11, 16)}</span>
    ${withReport ? `<span class="hist-rep ${exists ? 'link' : ''}" ${exists ? `data-open="${h.report_id}"` : ''}>${esc(h.label || '—')}</span>` : ''}
    <span class="hist-act a-${esc(h.action)}">${esc(histAction(h.action))}</span><span class="hist-det">${esc(h.detail)}</span>
    ${h.user ? `<span class="hist-user muted">${esc(h.user)}</span>` : ''}</div>`;
}
async function fillHistory(el, reportId, filter = '') {
  let list;
  try { list = await api.get_history(reportId ?? null, reportId ? 200 : 500); } catch { list = []; }
  const f = filter.trim().toLowerCase();
  if (f) list = list.filter(h => [h.label, h.detail, histAction(h.action), h.user, ru(h.at.slice(0, 10))].some(x => String(x).toLowerCase().includes(f)));
  el.innerHTML = list.length ? list.map(h => histRow(h, !reportId)).join('') : `<div class="muted small">${t('histEmpty')}</div>`;
}

/* ================= Карточка рапорта: дополнения ================= */
function enhanceDetail(r) {
  const det = $('#detail');
  const sub = $('.d-head .sub', det);
  if (sub && tagsOf(r).length) sub.insertAdjacentHTML('afterend', `<div class="d-tags">${tagChips(r)}</div>`);
  // у каждой службы: свой норматив, кому звонить, текст напоминания
  $$('.svc', det).forEach((el, i) => {
    const s = r.services[i]; if (!s) return;
    const extra = [];
    const bn = s.base_norm ?? s.norm;   // свой норматив из справочника (без учёта продления)
    if (bn != null && bn !== norm()) extra.push(`<span class="muted small">${t('svcNormOwn', bn)}</span>`);
    const c = contactHtml(s.name); if (c) extra.push(c);
    if (pending(s)) extra.push(`<button class="btn sm ghost remind-btn" data-remind="${s.id}" title="${esc(t('remindOne'))}">📋 ${t('remindAll')}</button>`);
    if (extra.length) el.querySelector('.name')?.insertAdjacentHTML('afterend', `<div class="svc-extra">${extra.join('')}</div>`);
    if (pending(s) || s.reminders || s.due_date) el.insertAdjacentHTML('beforeend', svcCtlHtml(r, s));
  });
  // опись пакета: печать или Word
  const arch = $('.arch-wrap', det);
  if (arch) arch.insertAdjacentHTML('beforeend', `<div class="doc-row"><button class="btn sm" data-doc-inv="${r.id}">🖨 ${t('docInventory')} — ${t('docPrint').toLowerCase()} / Word</button></div>`);
  // история изменений (подгружается при раскрытии)
  det.insertAdjacentHTML('beforeend', `<details class="hist-box" ${ui.histOpen ? 'open' : ''}><summary class="section-title">🕓 ${t('histCard')}</summary><div class="hist-list" id="histList"></div></details>`);
  if (ui.svcPop && r.services.some(s => s.id === ui.svcPop.id)) openSvcPop(ui.svcPop.id, ui.svcPop.kind);
  const hb = $('.hist-box', det);
  if (ui.histOpen) fillHistory($('#histList'), r.id);
  hb.addEventListener('toggle', () => { ui.histOpen = hb.open; if (hb.open) fillHistory($('#histList'), r.id); });
}

/* ================= Настройки: дополнительные разделы ================= */
function settingsExtra(box) {
  const st = S.settings;
  const names = [...new Set([...S.service_names, ...(S.service_dir || []).map(d => d.name)].map(n => n.trim()))]
    .filter(Boolean).sort((a, b) => a.localeCompare(b, LANG));
  const seen = new Set();
  const rows = names.filter(n => { const k = n.toUpperCase(); if (seen.has(k)) return false; seen.add(k); return true; }).map(n => {
    const d = dirOf(n) || {};
    return `<tr data-dir="${esc(n)}"><td><b>${esc(n)}</b></td>
      <td><input type="number" min="0" data-df="norm_days" value="${d.norm_days ?? ''}" placeholder="${norm()}"></td>
      <td><input data-df="person" value="${esc(d.person || '')}"></td><td><input data-df="phone" value="${esc(d.phone || '')}"></td>
      <td><input data-df="note" value="${esc(d.note || '')}"></td></tr>`;
  }).join('');
  box.insertAdjacentHTML('beforeend', `
    <div class="glass panel" style="--i:4">
      <h2>🎨 ${t('setLook')}</h2>
      <div class="field"><span>${t('setTheme')}</span>${themePicker()}</div>
      <label class="check"><input type="checkbox" id="setOcr" ${st.ocr !== '0' ? 'checked' : ''}><span class="switch"></span>${t('setOcr')}</label>
      <small class="muted" style="display:block;margin:-4px 0 12px">${t('setOcrHint')}</small>
      <label class="check"><input type="checkbox" id="setWeekly" ${st.weekly !== '0' ? 'checked' : ''}><span class="switch"></span>${t('setWeekly')}</label>
      <button class="btn ghost" id="btnKeys" style="margin-top:8px">⌨ ${t('keysBtn')}</button>
    </div>
    <div class="glass panel" style="--i:4">
      <h2>⇪ ${t('setImport')}</h2>
      <p class="muted small" style="margin-top:0">${t('setImportHint')}</p>
      <button class="btn primary" id="btnImportExcel">📊 ${t('importBtnX')}</button>
    </div>
    <div class="glass panel wide-panel" style="--i:5">
      <h2>☎ ${t('setDir')}</h2>
      <p class="muted small" style="margin-top:0">${t('setDirHint')}</p>
      <div class="table-wrap dir-wrap"><table class="dir-table"><tr><th>${t('dirName')}</th><th>${t('dirNorm')}</th><th>${t('dirPerson')}</th><th>${t('dirPhone')}</th><th>${t('dirNote')}</th></tr>
        ${rows || `<tr><td colspan="5" class="empty">${t('noData')}</td></tr>`}</table></div>
    </div>
    <div class="glass panel wide-panel" style="--i:6">
      <h2>🗑 ${t('setTrash')} <span class="muted small">${(S.trash || []).length || ''}</span>${(S.trash || []).length ? `<span class="grow"></span><button class="btn sm danger" id="btnTrashClear">${t('trashClear')}</button>` : ''}</h2>
      <p class="muted small" style="margin-top:0">${t('setTrashHint')}</p>
      ${trashHtml()}
    </div>
    <div class="glass panel wide-panel" style="--i:7">
      <h2>🕓 ${t('setHistory')}</h2>
      <input class="hist-filter" id="histFilter" placeholder="${esc(t('histFilter'))}" value="${esc(ui.histFilter || '')}">
      <div class="hist-list" id="histAll"><div class="muted small">…</div></div>
    </div>`);
  fillHistory($('#histAll'), null, ui.histFilter || '');
}
const dirTimers = {};
function saveDirRow(tr) {
  const name = tr.dataset.dir;
  clearTimeout(dirTimers[name]);
  dirTimers[name] = setTimeout(async () => {
    const v = k => tr.querySelector(`[data-df="${k}"]`).value;
    const nd = v('norm_days').trim();
    const st = await call('save_service_dir', { name, norm_days: nd === '' ? null : Math.max(0, +nd || 0), person: v('person'), phone: v('phone'), note: v('note') });
    S = st; markDuplicates(); renderStats(); updateTray();
    toast(t('dirSaved'), 'good');
  }, 600);
}

/* ================= Импорт из Excel ================= */
const IMP_FIELDS = ['number', 'sent', 'title', 'services', 'received', 'order', 'note', 'tags'];
const IMP_RE = {
  number: /^(№|n|no|номер|рапорт|№\s*рапорт|номер\s*рапорт)/i, title: /тема|зміст|содерж|назв|опис|предмет|короткий/i,
  sent: /(дата.*(відправ|отправ|подан|направ|надісл))|(відправ|отправ|надісл)|^дата$|^дата\s*рапорт/i, services: /служб|адресат|кому|виконав/i,
  received: /отрим|получ|надійш|поступ|відомост|ведомост/i, order: /наказ|приказ/i, note: /приміт|примеч|комент|прим\./i, tags: /мітк|метк|тег|категор|вид/i,
};
function impDate(v) {
  v = String(v || '').trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(v)) return v;
  if (/^\d{5}$/.test(v)) { const d = new Date(Date.UTC(1899, 11, 30) + +v * 864e5); return iso(new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate())); }
  return parseDate(v);
}
function impGuess(rows) {
  // строка заголовков — первая из первых 10, где узнаётся хотя бы 2 столбца
  let head = 0, best = -1;
  for (let i = 0; i < Math.min(10, rows.length); i++) {
    const n = IMP_FIELDS.filter(f => rows[i].some(c => IMP_RE[f].test(String(c).trim()))).length;
    if (n > best) { best = n; head = i; }
  }
  const map = {}, used = new Set();
  for (const f of ['sent', 'received', 'order', 'services', 'title', 'note', 'tags', 'number']) {
    const i = rows[head].findIndex((c, k) => !used.has(k) && IMP_RE[f].test(String(c).trim()));
    map[f] = i; if (i >= 0) used.add(i);
  }
  return { head: best > 0 ? head : -1, map };
}
function impItems(rows, head, map) {
  const by = new Map(); let noDate = 0;
  const cell = (row, f) => map[f] >= 0 ? String(row[map[f]] ?? '').trim() : '';
  for (const row of rows.slice(head + 1)) {
    const sent = impDate(cell(row, 'sent'));
    if (!sent) { if (row.some(c => String(c).trim())) noDate++; continue; }
    const number = cell(row, 'number'), key = number.toLowerCase() + '|' + sent;
    let it = by.get(key);
    if (!it) by.set(key, it = { number, sent_date: sent, title: cell(row, 'title'), note: cell(row, 'note'), tags: cell(row, 'tags').split(/[,;]+/).map(x => x.trim()).filter(Boolean), order_date: impDate(cell(row, 'order')) || null, services: [] });
    if (!it.title) it.title = cell(row, 'title');
    if (!it.order_date) it.order_date = impDate(cell(row, 'order')) || null;
    const rec = impDate(cell(row, 'received')) || null;
    for (const name of cell(row, 'services').split(/[,;\n]+/).map(x => x.trim()).filter(Boolean)) {
      const ex = it.services.find(s => s.name.toUpperCase() === name.toUpperCase());
      if (ex) { if (!ex.received_date) ex.received_date = rec; } else it.services.push({ name, received_date: rec });
    }
  }
  const exists = new Set(S.reports.map(r => (r.number || '').trim().toLowerCase() + '|' + r.sent_date));
  const items = [...by.values()];
  items.forEach(it => { it._dup = exists.has(it.number.trim().toLowerCase() + '|' + it.sent_date); });
  return { items, noDate };
}
let imp = null;
async function startImport() {
  const res = await call('import_excel_read');
  if (!res) return;
  if (!res.sheets.length) return toast(t('noData'), 'bad');
  const si = res.sheets.reduce((b, s, i) => s.rows.length > res.sheets[b].rows.length ? i : b, 0);
  imp = { res, si, skipDup: true, ...impGuess(res.sheets[si].rows) };
  renderImport();
}
function renderImport() {
  let o = $('#importOverlay');
  if (!o) {
    o = document.createElement('div'); o.id = 'importOverlay'; o.className = 'overlay';
    o.innerHTML = '<div class="sheet glass imp-sheet" id="impSheet"></div>';
    document.body.appendChild(o);
    o.addEventListener('click', e => { if (e.target === o) closeImport(); });
    o.addEventListener('change', onImportChange);
    o.addEventListener('click', onImportClick);
  }
  o.classList.remove('hidden');
  const sheet = imp.res.sheets[imp.si], rows = sheet.rows;
  const head = imp.head, cols = (head >= 0 ? rows[head] : rows[0]).map((c, i) => head >= 0 && String(c).trim() ? String(c).trim() : `${t('impCols')} ${String.fromCharCode(65 + (i % 26))}`);
  const { items, noDate } = impItems(rows, head, imp.map);
  const take = items.filter(it => !(imp.skipDup && it._dup));
  imp.take = take;
  const sel = f => `<label class="field imp-f">${t('impField')[f]}<select data-imp-map="${f}"><option value="-1">${t('impNone')}</option>
    ${cols.map((c, i) => `<option value="${i}" ${imp.map[f] === i ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select></label>`;
  const prev = items.slice(0, 12).map(it => `<tr class="${imp.skipDup && it._dup ? 'skip' : ''}"><td>${esc(it.number) || '—'}</td><td class="num">${ru(it.sent_date)}</td><td>${esc(it.title)}</td>
    <td>${it.services.map(s => esc(s.name) + (s.received_date ? ` <span class="ok-t">✓${ru(s.received_date).slice(0, 5)}</span>` : '')).join(', ')}</td><td class="num">${it.order_date ? ru(it.order_date) : ''}</td>
    <td>${it._dup ? `<span class="badge warn">${t('impDup')}</span>` : ''}</td></tr>`).join('');
  $('#impSheet').innerHTML = `<div class="d-head"><div><h2>📊 ${t('impTitle')}</h2><div class="sub muted small">${esc(imp.res.path)}</div></div><div class="tools"><button class="btn sm ghost" data-imp="close">✕</button></div></div>
    <div class="imp-top">
      ${imp.res.sheets.length > 1 ? `<label class="field imp-f">${t('impSheet')}<select data-imp-sheet>${imp.res.sheets.map((s, i) => `<option value="${i}" ${i === imp.si ? 'selected' : ''}>${esc(s.name)} (${s.rows.length})</option>`).join('')}</select></label>` : ''}
      <label class="field imp-f">${t('impHead')}<select data-imp-head><option value="-1" ${head < 0 ? 'selected' : ''}>${t('impNone')}</option>${rows.slice(0, 10).map((r, i) => `<option value="${i}" ${i === head ? 'selected' : ''}>${i + 1}: ${esc(r.filter(Boolean).slice(0, 4).join(' · ').slice(0, 60))}</option>`).join('')}</select></label>
    </div>
    <div class="imp-map">${IMP_FIELDS.map(sel).join('')}</div>
    <label class="check"><input type="checkbox" data-imp-skip ${imp.skipDup ? 'checked' : ''}><span class="switch"></span>${t('impSkipDup')}</label>
    <div class="imp-sum"><b>${t('impPreview', take.length)}</b>${noDate ? ` · <span class="muted">${t('impNoDate', noDate)}</span>` : ''}${imp.map.sent < 0 ? ` · <span style="color:var(--late)">${t('impNeedDate')}</span>` : ''}</div>
    <div class="table-wrap"><table class="imp-table"><tr><th>${t('fNumber')}</th><th>${t('thSent')}</th><th>${t('thTopic')}</th><th>${t('dgServices')}</th><th>${t('thOrderDate')}</th><th></th></tr>${prev || `<tr><td colspan="6" class="empty">${t('noData')}</td></tr>`}</table></div>
    ${items.length > 12 ? `<div class="muted small">${t('impMore', items.length - 12)}</div>` : ''}
    <div class="actions"><button class="btn ghost" data-imp="close">${t('cancel')}</button><button class="btn primary" data-imp="go" ${take.length ? '' : 'disabled'}>${t('impGo', take.length)}</button></div>`;
}
function onImportChange(e) {
  const el = e.target;
  if (el.dataset.impSheet !== undefined) { imp.si = +el.value; Object.assign(imp, impGuess(imp.res.sheets[imp.si].rows)); }
  else if (el.dataset.impHead !== undefined) { imp.head = +el.value; }
  else if (el.dataset.impMap) imp.map[el.dataset.impMap] = +el.value;
  else if (el.dataset.impSkip !== undefined) imp.skipDup = el.checked;
  renderImport();
}
async function onImportClick(e) {
  const b = e.target.closest('[data-imp]'); if (!b) return;
  if (b.dataset.imp === 'close') return closeImport();
  if (b.dataset.imp === 'go') {
    const items = imp.take.map(({ _dup, ...it }) => it);
    const res = await call('import_reports', items, imp.res.path.split(/[\\/]/).pop());
    closeImport(); setState(res.state);
    toast(t('impDone', res.added), 'good');
  }
}
function closeImport() { $('#importOverlay')?.classList.add('hidden'); imp = null; }

/* ================= Горячие клавиши ================= */
function showKeys() {
  let o = $('#keysOverlay');
  if (!o) {
    o = document.createElement('div'); o.id = 'keysOverlay'; o.className = 'overlay';
    document.body.appendChild(o);
    o.addEventListener('click', e => { if (e.target === o || e.target.closest('[data-keys-close]')) o.classList.add('hidden'); });
  }
  o.innerHTML = `<div class="sheet glass keys-box"><h2>⌨ ${t('keysTitle')}</h2>
    <table class="keys">${t('keys').map(([k, v]) => `<tr><td>${k.split(' ').map(x => /^[…/]$/.test(x) ? x : `<kbd>${x}</kbd>`).join(' ')}</td><td>${esc(v)}</td></tr>`).join('')}</table>
    <div class="actions"><button class="btn primary" data-keys-close>OK</button></div></div>`;
  o.classList.remove('hidden');
}
function bindHotkeys() {
  const VIEWS = ['home', 'calendar', 'doccal', 'reports', 'analytics', 'settings'];
  document.addEventListener('keydown', e => {
    if (e.ctrlKey || e.altKey || e.metaKey || e.defaultPrevented) return;
    if (e.target.closest?.('input, textarea, select, [contenteditable]')) return;
    if (e.key === 'Escape') { const k = $('#keysOverlay'); if (k && !k.classList.contains('hidden')) k.classList.add('hidden'); if (imp) closeImport(); return; }
    if ($$('.overlay').some(o => !o.classList.contains('hidden'))) return;
    const cal = ui.view === 'calendar' || ui.view === 'doccal';
    if (e.key === '?' || e.key === 'F1' || (e.shiftKey && e.code === 'Slash')) { e.preventDefault(); return showKeys(); }
    if (cal && e.code === 'ArrowLeft') { e.preventDefault(); return $('#calPrev').click(); }
    if (cal && e.code === 'ArrowRight') { e.preventDefault(); return $('#calNext').click(); }
    if (e.code === 'KeyT') { if (!cal) go('calendar'); return $('#calToday').click(); }
    if (e.code === 'KeyW') { if (!cal) go('calendar'); return setCalRange(ui.calRange === 'week' ? 'month' : 'week'); }
    if (e.code === 'KeyN') { e.preventDefault(); return $('#btnNew').click(); }
    const m = /^Digit([1-6])$/.exec(e.code) || /^Numpad([1-6])$/.exec(e.code);
    if (m) return go(VIEWS[+m[1] - 1]);
  });
}

/* ================= Подключение ================= */
function bindFeatures() {
  requestAnimationFrame(alignBottomBar);
  new ResizeObserver(() => alignBottomBar()).observe(document.body);
  addEventListener('resize', alignBottomBar);
  bindDayPanelToggle();
  bindHomeFold();
  bindDockMin();
  ui.calRange = localStorage.getItem('calRange') || 'month';
  ui.week = null;          // понедельник показанной недели
  ui.sel = new Set();      // выбранные рапорты в списке
  bindCalendarDrag();
  bindHotkeys();
  document.getElementById('modeSw')?.addEventListener('click', toggleMode);
  syncModeSw();
  new ResizeObserver(() => moveDockLens(true)).observe(document.getElementById('dock'));
  document.fonts?.ready.then(() => moveDockLens(true));
  setTimeout(() => moveDockLens(true), 60);
  document.addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) && e.code === 'KeyK') { e.preventDefault(); e.stopPropagation(); openPalette(); }
  }, true);
  matchMedia('(prefers-color-scheme: light)').addEventListener('change', applyTheme);
  // метки в редакторе
  $('#editForm').addEventListener('input', e => { if (e.target.name === 'tags') renderTagSugg(); });
  $('#tagSugg').addEventListener('click', e => {
    const b = e.target.closest('[data-add-tag]'); if (!b) return;
    const f = $('#editForm'), cur = formTags(); cur.push(b.dataset.addTag);
    f.tags.value = cur.join(', '); renderTagSugg();
  });
  $('#tagCur').addEventListener('click', e => {
    const b = e.target.closest('[data-del-tag]'); if (!b) return;
    const cur = formTags(); cur.splice(+b.dataset.delTag, 1);
    $('#editForm').tags.value = cur.join(', '); renderTagSugg();
  });
  $('#tagClear').addEventListener('click', () => { const f = $('#editForm'); f.tags.value = ''; renderTagSugg(); f.tags.focus(); });
  // выбор рапортов: щелчок по галочке не открывает карточку
  $('#reportList').addEventListener('click', e => {
    const s = e.target.closest('[data-sel]'); if (!s) return;
    e.stopPropagation(); e.preventDefault();
    const id = +s.dataset.sel;
    ui.sel.has(id) ? ui.sel.delete(id) : ui.sel.add(id);
    s.querySelector('input').checked = ui.sel.has(id);
    s.closest('.rcard').classList.toggle('picked', ui.sel.has(id));
    renderBulkBar();
  });
  $('#view-reports').addEventListener('click', e => { const b = e.target.closest('[data-bulk]'); if (b) bulkAction(b.dataset.bulk, b); });
  // общие кнопки новых разделов (до общего обработчика app.js — тот на document)
  document.body.addEventListener('click', async e => {
    const el = e.target.closest('[data-tag],[data-remind],[data-remind-svc],[data-doc-inv],[data-week-doc],[data-undo],[data-doc-act],[data-trash-restore],[data-trash-purge],[data-unremind],[data-rfilter],[data-scroll],[data-missing],[data-cloud],[data-cloud-all],[data-cloud-use],[data-pack-all],#btnCloudDir,[data-due-edit],[data-due-reset],[data-due-save],[data-rem-open],[data-rem-add],[data-rem-del],#btnTrashClear,#btnImportExcel,#btnKeys,[data-pick-theme],#btnKeysSide');
    if (!el) return;
    const d = el.dataset;
    if (d.tag !== undefined) { e.stopPropagation(); return setTag(d.tag); }
    if (d.remind) { e.stopPropagation(); const x = findService(+d.remind); if (x) remindAndLog([x]); return; }
    if (d.remindSvc) { e.stopPropagation(); const list = pendingBy(d.remindSvc); if (list.length) remindAndLog(list); return; }
    if (d.docInv) { e.stopPropagation(); const r = findReport(+d.docInv); if (r) docMenu(el, () => inventoryDoc(r)); return; }
    if (d.weekDoc !== undefined) { e.stopPropagation(); return docMenu(el, () => weekDoc(thisWeek())); }
    if (d.rfilter) { e.stopPropagation(); return gotoReports(d.rfilter); }
    if (d.scroll) { e.stopPropagation(); return scrollToEl(d.scroll); }
    if (d.missing) {
      e.stopPropagation(); go('analytics'); ui.anTab = 'missing';
      $$('#anTabs button').forEach(b => b.classList.toggle('active', b.dataset.t === 'missing')); renderAnalytics();
      return setTimeout(() => scrollToEl(d.missing), 80);
    }
    if (d.cloud) { e.stopPropagation(); return cloudOne(+d.cloud); }
    if (d.cloudAll !== undefined) { e.stopPropagation(); return cloudAll(); }
    if (d.cloudUse) { e.stopPropagation(); setState(await call('save_settings', { cloud_dir: d.cloudUse })); return toast(t('settingsSaved'), 'good'); }
    if (el.id === 'btnCloudDir') return setState(await call('pick_cloud_dir'));
    if (d.packAll !== undefined) {
      e.stopPropagation();
      for (const r of S.reports.filter(x => x.needs_pack)) await packReport(r.id, true);
      return;
    }
    if (d.unremind) { e.stopPropagation(); $('#toast').classList.remove('show'); return setState(await call('delete_reminder', d.unremind.split(',').map(Number))); }
    if (d.dueEdit || d.dueReset || d.dueSave || d.remOpen || d.remAdd || d.remDel) { e.stopPropagation(); return svcCtlClick(el, d); }
    if (d.undo) { e.stopPropagation(); $('#toast').classList.remove('show'); return undoDelete(d.undo); }
    if (d.docAct) { e.stopPropagation(); hidePopover(); const doc = pendingDoc?.(); if (!doc) return; return d.docAct === 'print' ? printDoc(doc.title, doc.body) : saveWord(doc.title, doc.body); }
    if (d.trashRestore) { e.stopPropagation(); setState(await call('restore_trash', +d.trashRestore)); return toast(t('restored'), 'good'); }
    if (d.trashPurge) {
      e.stopPropagation();
      const x = (S.trash || []).find(y => y.id === +d.trashPurge);
      if (x && await ask(t('trashPurgeAsk', x.label), t('trashPurge'), true)) setState(await call('purge_trash', x.id));
      return;
    }
    if (el.id === 'btnTrashClear') { if (await ask(t('trashClearAsk', (S.trash || []).length), t('trashPurge'), true)) setState(await call('purge_trash', null)); return; }
    if (el.id === 'btnImportExcel') return startImport();
    if (el.id === 'btnKeys' || el.id === 'btnKeysSide') return showKeys();
    if (d.pickTheme) return pickTheme(d.pickTheme);
  });
  $('#settingsBody').addEventListener('change', async e => {
    const id = e.target.id;
    if (id === 'setThemeAuto') {
      const cur = themeById(currentThemeId());
      const data = e.target.checked ? { theme: 'auto', [cur.dark ? 'theme_dark' : 'theme_light']: cur.id } : { theme: cur.id };
      return setState(await call('save_settings', data));
    }
    if (id === 'setCloudAuto') { setState(await call('save_settings', { cloud_auto: e.target.checked ? '1' : '0' })); return toast(t('settingsSaved'), 'good'); }
    if (id === 'setOcr') { setState(await call('save_settings', { ocr: e.target.checked ? '1' : '0' })); if (e.target.checked) api.index_files().catch(() => { }); return toast(t('settingsSaved'), 'good'); }
    if (id === 'setWeekly') { setState(await call('save_settings', { weekly: e.target.checked ? '1' : '0' })); return toast(t('settingsSaved'), 'good'); }
  });
  $('#settingsBody').addEventListener('input', e => {
    if (e.target.dataset.df) saveDirRow(e.target.closest('tr'));
    if (e.target.id === 'histFilter') { ui.histFilter = e.target.value; clearTimeout(fillHistory._t); fillHistory._t = setTimeout(() => fillHistory($('#histAll'), null, ui.histFilter), 200); }
  });
}
