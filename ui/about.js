/* ================= Настройки → «О программе» =================
   Версия, что умеет программа, как с ней работать (со схемами) и что нового.
   Схемы — SVG в цветах темы; подписи на них берутся из переводов. */

/* ---------- что нового: последние выпуски (новые сверху) ---------- */
const AB_LOG = [
  { v: '1.36.0', d: '2026-12-21', ru: ['Папки по типам в Проводнике — цветные, как в FileOS: у каждой свой цвет и знак, те же, что у меток на файлах (рапорты синие, ведомости зелёные, приказы золотые, пакеты фиолетовые, службы бирюзовые, месяцы оранжевые). Превью — в настройках. Крупные значки тоже цветные, а у ярлыков в этих папках — метки, как у самих файлов.', 'Обновления с GitHub: Настройки → «Обновления» показывают новую версию и ставят её одним щелчком; программа сама проверяет обновления при запуске и раз в 6 часов, а если свёрнута в трей — сама и устанавливает. Скачанный файл сверяется с контрольной суммой GitHub.'],
    uk: ['Папки за типами в Провіднику — кольорові, як у FileOS: у кожної свій колір і знак, ті самі, що в міток на файлах (рапорти сині, відомості зелені, накази золоті, пакети фіолетові, служби бірюзові, місяці помаранчеві). Превʼю — у налаштуваннях. Великі значки теж кольорові, а ярлики в цих папках мають мітки, як і самі файли.', 'Оновлення з GitHub: Налаштування → «Оновлення» показують нову версію і встановлюють її одним клацанням; програма сама перевіряє оновлення під час запуску й раз на 6 годин, а якщо згорнута в трей — сама й встановлює. Завантажений файл звіряється з контрольною сумою GitHub.'],
    en: ['Folders by type in File Explorer are now coloured, FileOS-style: each has its own colour and sign, matching the file marks (reports blue, sheets green, orders gold, packages purple, services teal, months orange). Preview in the settings. Large icons are coloured too, and the shortcuts in these folders get marks like the files themselves.', 'Updates from GitHub: Settings → Updates shows a new version and installs it with one click; the app checks at start and every 6 hours, and installs by itself while it is in the tray. The download is checked against GitHub’s checksum.'] },
  { v: '1.35.0', d: '2026-12-21', ru: ['В меню правого щелчка Проводника — «Открыть в Рапорт-Контроле»: у файла или папки пакета из программы сразу открывается карточка его рапорта (в Windows 11 — в «Показать дополнительные параметры»).', 'Колонки в Проводнике «Рапорт-Контроль» (тип документа) и «Рапорт-Контроль: рапорт» (дата, номер, служба): по ним сортируют, группируют и отбирают файлы. Всё, что Проводник показывал раньше (автор, страницы, размеры фото), остаётся.', 'Папки по типам: в левой панели Проводника папка «Рапорт-Контроль» — Рапорты, Ведомости, Приказы, Пакеты, По службам, По месяцам. Внутри ярлыки, файлы остаются на месте, всё обновляется само.'],
    uk: ['У меню правого клацання Провідника — «Відкрити в Рапорт-Контролі»: для файлу чи папки пакета з програми одразу відкривається картка його рапорту (у Windows 11 — у «Показати додаткові параметри»).', 'Колонки в Провіднику «Рапорт-Контроль» (тип документа) і «Рапорт-Контроль: рапорт» (дата, номер, служба): за ними сортують, групують і відбирають файли. Усе, що Провідник показував раніше (автор, сторінки, розміри фото), залишається.', 'Папки за типами: у лівій панелі Провідника папка «Рапорт-Контроль» — Рапорти, Відомості, Накази, Пакети, За службами, За місяцями. Усередині ярлики, файли залишаються на місці, усе оновлюється само.'],
    en: ['“Open in Raport-Kontrol” in the File Explorer right-click menu: for a file or package folder that is in the app, its report card opens at once (in Windows 11 under “Show more options”).', 'File Explorer columns “Raport-Kontrol” (document type) and “Raport-Kontrol: report” (date, number, service) to sort, group and filter files. Everything File Explorer showed before (author, pages, photo size) stays.', 'Folders by type: a “Raport-Kontrol” folder in the File Explorer navigation pane — Reports, Sheets, Orders, Packages, By service, By month. It holds shortcuts, the files stay where they are, and it updates itself.'] },
  { v: '1.34.0', d: '2026-12-21', ru: ['Метки в Проводнике Windows: на значках файлов, которые есть в программе, — цветной кружок, как у OneDrive. Рапорт синий, ведомость зелёная, приказ золотой, папка пакета фиолетовая. Включаются в Настройках → «Метки в Проводнике».'],
    uk: ['Мітки в Провіднику Windows: на значках файлів, які є в програмі, — кольоровий кружок, як в OneDrive. Рапорт синій, відомість зелена, наказ золотий, папка пакета фіолетова. Вмикаються в Налаштуваннях → «Мітки в Провіднику».'],
    en: ['File Explorer marks: files that are in the app get a coloured circle on their icons, like OneDrive. Report blue, sheet green, order gold, package folder purple. Turn them on in Settings → "File Explorer marks".'] },
  { v: '1.33.0', d: '2026-12-15', ru: ['Любую дату можно напечатать: 15.12, 151226 или 15.12.2026. Календарь по-прежнему открывается щелчком; несуществующая дата подсвечивается и не сохраняется.', 'В отчётах появился выбор периода: неделя, месяц, квартал, полгода, год или свой; стрелки листают соседние периоды.', 'Длинные списки открываются и обновляются заметно быстрее. Начатый текст не пропадает, если окно обновилось во время ввода.', 'Надёжность: импорт сначала проверяет базу из архива; распознавание сканов не останавливает окно; ежедневная копия делается и без перезапуска, пароль календаря в неё не попадает; копия пакета в облаке не заменяет папку другого рапорта.'],
    uk: ['Будь-яку дату можна надрукувати: 15.12, 151226 або 15.12.2026. Календар, як і раніше, відкривається клацанням; неіснуюча дата підсвічується і не зберігається.', 'У звітах з’явився вибір періоду: тиждень, місяць, квартал, пів року, рік або свій; стрілки гортають сусідні періоди.', 'Довгі списки відкриваються й оновлюються помітно швидше. Розпочатий текст не зникає, якщо вікно оновилося під час введення.', 'Надійність: імпорт спершу перевіряє базу з архіву; розпізнавання сканів не зупиняє вікно; щоденна копія робиться й без перезапуску, пароль календаря до неї не потрапляє; копія пакета у хмарі не замінює папку іншого рапорту.'],
    en: ['Any date can be typed: 15.12, 151226 or 15.12.2026. The calendar still opens with a click; a date that does not exist is highlighted and not saved.', 'Reports have a period choice: week, month, quarter, half-year, year or custom; arrows move to the neighbouring periods.', 'Long lists open and refresh noticeably faster. Text you have started typing stays when the window refreshes.', 'Reliability: import checks the database in the archive first; scan recognition does not freeze the window; the daily copy is made without a restart and leaves out the calendar password; a cloud package copy does not replace another report\'s folder.'] },
  { v: '1.32.3', d: '2026-12-14', ru: ['Надёжность: сбой в одной операции больше не блокирует базу до перезапуска; документ со знаком «&» перед кириллицей больше не ломает распознавание текста; испорченные настройки окна не оставляют его пустым; повреждённая резервная копия не роняет восстановление.'],
    uk: ['Надійність: збій в одній операції більше не блокує базу до перезапуску; документ зі знаком «&» перед кирилицею більше не ламає розпізнавання тексту; зіпсовані налаштування вікна не залишають його порожнім; пошкоджена резервна копія не валить відновлення.'],
    en: ['Reliability: a failure in one operation no longer locks the database until restart; a document with "&" before Cyrillic no longer breaks text reading; damaged window settings no longer leave it blank; a damaged backup no longer crashes restore.'] },
  { v: '1.32.2', d: '2026-12-14', ru: ['Длинные списки (рапорты «По службам») больше не «рассыпаются» при прокрутке: строки и боковая панель не пропадают.'],
    uk: ['Довгі списки (рапорти «За службами») більше не «розсипаються» під час прокручування: рядки й бічна панель не зникають.'],
    en: ['Long lists (reports "By service") no longer fall apart while scrolling: rows and the sidebar stay drawn.'] },
  { v: '1.32.1', d: '2026-12-14', ru: ['Кнопки «Сохранить» и «Отмена» в окне рапорта всегда видны, нижнее меню их больше не закрывает. Окно рапорта можно растянуть за правый нижний угол, размер запоминается (двойной щелчок по заголовку — обычный размер).', 'Из папки: дата отправки берётся из имени рапорта или папки, даты получения ведомостей — не позже чем через 90 дней от отправки.'],
    uk: ['Кнопки «Зберегти» і «Скасувати» у вікні рапорту завжди видно, нижнє меню їх більше не закриває. Вікно рапорту можна розтягнути за правий нижній кут, розмір запам’ятовується (подвійне клацання по заголовку — звичайний розмір).', 'З папки: дата відправлення береться з імені рапорту або папки, дати отримання відомостей — не пізніше ніж через 90 днів від відправлення.'],
    en: ['Save and Cancel in the report window are always visible; the bottom menu no longer covers them. The report window can be resized by its bottom-right corner and keeps its size (double-click the title for the normal size).', 'From folder: the sending date comes from the report or folder name; sheet receipt dates stay within 90 days of sending.'] },
  { v: '1.32.0', d: '2026-12-14', ru: ['Новый рапорт из папки: номер, дата, тема и службы заполняются сами, рапорт, приказ и ведомости раскладываются по службам с датами.', 'Значок в разделе «О программе» стоит по центру.'],
    uk: ['Новий рапорт із папки: номер, дата, тема і служби заповнюються самі, рапорт, наказ і відомості розкладаються за службами з датами.', 'Значок у розділі «Про програму» стоїть по центру.'],
    en: ['New report from a folder: number, date, subject and services fill in, and the report, order and sheets are sorted by service with dates.', 'The icon in the About section is centered.'] },
  { v: '1.31.0', d: '2026-12-13', ru: ['Раздел «О программе» в настройках: версия, возможности, инструкция со схемами и история изменений.'],
    uk: ['Розділ «Про програму» в налаштуваннях: версія, можливості, інструкція зі схемами та історія змін.'],
    en: ['"About" section in Settings: version, features, a guide with diagrams and the change history.'] },
  { v: '1.30.4', d: '2026-12-13', ru: ['Программа больше не подвисает после сохранения рапорта: поиск номеров оружия идёт в фоне за доли секунды.'],
    uk: ['Програма більше не підвисає після збереження рапорту: пошук номерів зброї йде у фоні за частки секунди.'],
    en: ['The app no longer freezes after saving a report: the weapon-number search runs in the background in a fraction of a second.'] },
  { v: '1.30.3', d: '2026-12-13', ru: ['Виджет на iPhone снова обновляется, копии сводки в папке Scriptable больше не копятся.'],
    uk: ['Віджет на iPhone знову оновлюється, копії зведення в папці Scriptable більше не накопичуються.'],
    en: ['The iPhone widget updates again; summary copies no longer pile up in the Scriptable folder.'] },
  { v: '1.30.2', d: '2026-12-13', ru: ['Служба в окне нового рапорта больше не удаляется щелчком по названию поля или наведением мыши.'],
    uk: ['Служба у вікні нового рапорту більше не видаляється клацанням по назві поля чи наведенням миші.'],
    en: ['A service in the new report window is no longer removed by clicking the field caption or hovering.'] },
  { v: '1.30.1', d: '2026-12-13', ru: ['Enter больше не удаляет уже добавленную службу.'],
    uk: ['Enter більше не видаляє вже додану службу.'],
    en: ['Enter no longer removes a service that is already added.'] },
  { v: '1.30.0', d: '2026-12-12', ru: ['Переключатель темы «Затмение», новая тема расходится волной от кнопки.'],
    uk: ['Перемикач теми «Затемнення», нова тема розходиться хвилею від кнопки.'],
    en: ['"Eclipse" theme switch; the new theme spreads in a wave from the button.'] },
  { v: '1.29.0', d: '2026-12-12', ru: ['Нижнее меню ожило: у каждого раздела своя анимация вокруг стеклянной линзы.'],
    uk: ['Нижнє меню ожило: у кожного розділу своя анімація навколо скляної лінзи.'],
    en: ['The bottom menu comes alive: each section has its own animation around the glass lens.'] },
  { v: '1.28.0', d: '2026-12-12', ru: ['Стопка уведомлений, календарь выбора дат, путь рапорта в карточке, кольцевые диаграммы со списками.'],
    uk: ['Стос сповіщень, календар вибору дат, шлях рапорту в картці, кільцеві діаграми зі списками.'],
    en: ['Notification stack, date picker calendar, report path in the card, donut charts with lists.'] },
  { v: '1.27.0', d: '2026-12-12', ru: ['«Главная» разбита на разделы: Сегодня, Сроки, Завершить, Статистика.'],
    uk: ['«Головна» поділена на розділи: Сьогодні, Строки, Завершити, Статистика.'],
    en: ['Home is split into sections: Today, Deadlines, Finish, Statistics.'] },
  { v: '1.26.0', d: '2026-12-12', ru: ['«Отчёты» с меню слева: сроки, чего не хватает, карта движения.'],
    uk: ['«Звіти» з меню ліворуч: строки, чого бракує, карта руху.'],
    en: ['Analytics with a menu on the left: deadlines, what is missing, flow map.'] },
  { v: '1.25.0', d: '2026-12-12', ru: ['Новые настройки: меню разделов с поиском, каждая настройка — одна строка.'],
    uk: ['Нові налаштування: меню розділів із пошуком, кожне налаштування — один рядок.'],
    en: ['New Settings: section menu with search, one row per setting.'] },
  { v: '1.24.0', d: '2026-12-12', ru: ['ИИ-помощник на этом компьютере может читать и заполнять данные (доступ включается в настройках).'],
    uk: ['ШІ-помічник на цьому комп’ютері може читати й заповнювати дані (доступ вмикається в налаштуваннях).'],
    en: ['An AI assistant on this computer can read and fill in data (access is turned on in Settings).'] },
  { v: '1.23.0', d: '2026-12-11', ru: ['Сканы с номерами оружия: программа находит номер из рапорта и копирует скан в папку рапорта.'],
    uk: ['Скани з номерами зброї: програма знаходить номер із рапорту й копіює скан у папку рапорту.'],
    en: ['Weapon number scans: the app finds the number from a report and copies the scan into its folder.'] },
  { v: '1.21.0', d: '2026-12-10', ru: ['Утренняя сводка, ступени напоминаний, отчёты по расписанию, рапорт из документа, приказы из папки сканов.'],
    uk: ['Ранкове зведення, щаблі нагадувань, звіти за розкладом, рапорт із документа, накази з папки сканів.'],
    en: ['Morning summary, reminder steps, scheduled reports, a report from a document, orders from the scans folder.'] },
  { v: '1.20.0', d: '2026-12-10', ru: ['Закладки «Приоритетные» и карта движения рапортов.'],
    uk: ['Закладки «Пріоритетні» та карта руху рапортів.'],
    en: ['"Priority" bookmarks and the report flow map.'] },
];

Object.assign(I18N.ru, {
  abInstalled: 'установлена', stgApp: 'Программа', stAbout: 'О программе', stAboutSub: 'Версия, возможности, инструкция и что нового.',
  abTag: 'Учёт рапортов, ведомостей служб и приказов', abVer: v => `Версия ${v}`, abPage: 'Страница проекта', abNews: 'Что нового',
  abCan: 'Что умеет программа', abHow: 'Как работать', abWin: 'Окно программы', abColors: 'Цвета состояний', abAuto: 'Что программа делает сама',
  abLog: 'История изменений', abLogMore: 'Все выпуски — на странице проекта.',
  abFeat: [
    ['doc', 'Рапорты', 'Номер, дата, тема, службы, файлы и метки. Можно заполнить из PDF, Word или скана.'],
    ['clock', 'Сроки', 'Норматив по каждой службе, рабочие дни и праздники, просрочки видны сразу.'],
    ['bell', 'Напоминания', 'Уведомления Windows, утренняя сводка и список «кому напомнить».'],
    ['folder', 'Папки сканов', 'Ведомости и приказы из папки распознаются и прикрепляются сами.'],
    ['box', 'Пакеты документов', 'Готовый рапорт собирается в архив одной папкой, копия — в OneDrive.'],
    ['chart', 'Отчёты', 'Сроки по службам, чего не хватает, карта движения; Excel, PDF, Word.'],
    ['cal', 'Календарь', 'Календарь отправки и календарь рапортов, события в Apple Календаре.'],
    ['mobile', 'iPhone', 'Виджет со сводкой на экране iPhone.'],
  ],
  abStepsTitle: 'Порядок работы',
  abSteps: [
    'Нажмите «Новый рапорт» (слева вверху). Укажите номер, дату отправки и службы — или нажмите «Из папки» (можно перетащить папку): программа заполнит рапорт и разложит файлы сама.',
    'Пока служба не прислала ведомость, она в статусе «ждём». Срок считается от даты отправки по нормативу (раздел «Сроки и службы»).',
    'Пришла ведомость — отметьте её в карточке рапорта или положите скан в папку сканов: программа найдёт и прикрепит его сама.',
    'Следите за «Главной»: «Требует внимания», «Ближайшие сроки» и «Кому напомнить» показывают, что делать сегодня.',
    'Когда все ведомости получены и пришёл приказ, соберите пакет — файлы рапорта переедут в архив одной папкой.',
    'Итоги — во вкладке «Отчёты»: выгрузка в Excel, отчёты за неделю и месяц можно получать по расписанию.',
  ],
  abFlow: ['Рапорт', 'отправлен', 'Ведомости', 'от служб', 'Приказ', 'получен', 'Пакет', 'в архиве'],
  abNorm: 'норматив, дней', abInTerm: 'в срок', abSoon: 'срок подходит', abLate: 'просрочено',
  abParts: ['Поиск · Ctrl+F', 'Команды · Ctrl+K', 'Службы и показатели', 'Выбранный раздел', 'Карточка рапорта открывается щелчком'],
  abDock: ['Главная — что сделать сегодня, сроки и статистика', 'Календарь — по датам отправки и получения', 'Календарь рапортов — по датам в номерах рапортов',
    'Рапорты — список, по службам или доской', 'Отчёты — сроки, недостающие файлы, карта движения', 'Настройки — папки, уведомления, подключения'],
  abSt: [['done', 'Получено в срок'], ['warn', 'Получено с опозданием'], ['sent', 'Ждём ведомость'], ['late', 'Просрочено'], ['order', 'Приказ']],
  abAutoA: ['Папка сканов', 'Распознавание', 'Ведомость или приказ', 'прикреплены к рапорту'],
  abAutoB: ['Сканы оружия', 'Номер из рапорта', 'Копия скана', 'в папке рапорта'],
  abAutoNote: 'Текст сканов читает встроенное распознавание Windows, на этом компьютере. Исходные файлы не меняются.',
});
Object.assign(I18N.uk, {
  abInstalled: 'встановлена', stgApp: 'Програма', stAbout: 'Про програму', stAboutSub: 'Версія, можливості, інструкція і що нового.',
  abTag: 'Облік рапортів, відомостей служб і наказів', abVer: v => `Версія ${v}`, abPage: 'Сторінка проєкту', abNews: 'Що нового',
  abCan: 'Що вміє програма', abHow: 'Як працювати', abWin: 'Вікно програми', abColors: 'Кольори станів', abAuto: 'Що програма робить сама',
  abLog: 'Історія змін', abLogMore: 'Усі випуски — на сторінці проєкту.',
  abFeat: [
    ['doc', 'Рапорти', 'Номер, дата, тема, служби, файли та мітки. Можна заповнити з PDF, Word або скану.'],
    ['clock', 'Строки', 'Норматив для кожної служби, робочі дні та свята, прострочення видно одразу.'],
    ['bell', 'Нагадування', 'Сповіщення Windows, ранкове зведення і список «кому нагадати».'],
    ['folder', 'Папки сканів', 'Відомості й накази з папки розпізнаються і прикріплюються самі.'],
    ['box', 'Пакети документів', 'Готовий рапорт збирається в архів однією папкою, копія — в OneDrive.'],
    ['chart', 'Звіти', 'Строки за службами, чого бракує, карта руху; Excel, PDF, Word.'],
    ['cal', 'Календар', 'Календар відправлення і календар рапортів, події в Apple Календарі.'],
    ['mobile', 'iPhone', 'Віджет зі зведенням на екрані iPhone.'],
  ],
  abStepsTitle: 'Порядок роботи',
  abSteps: [
    'Натисніть «Новий рапорт» (ліворуч угорі). Вкажіть номер, дату відправлення і служби — або натисніть «З папки» (можна перетягнути папку): програма заповнить рапорт і розкладе файли сама.',
    'Поки служба не надіслала відомість, вона в стані «чекаємо». Строк рахується від дати відправлення за нормативом (розділ «Строки і служби»).',
    'Надійшла відомість — позначте її в картці рапорту або покладіть скан у папку сканів: програма знайде і прикріпить його сама.',
    'Стежте за «Головною»: «Потребує уваги», «Найближчі строки» і «Кому нагадати» показують, що робити сьогодні.',
    'Коли всі відомості отримано і надійшов наказ, зберіть пакет — файли рапорту переїдуть в архів однією папкою.',
    'Підсумки — у вкладці «Звіти»: вивантаження в Excel, звіти за тиждень і місяць можна отримувати за розкладом.',
  ],
  abFlow: ['Рапорт', 'відправлено', 'Відомості', 'від служб', 'Наказ', 'отримано', 'Пакет', 'в архіві'],
  abNorm: 'норматив, днів', abInTerm: 'вчасно', abSoon: 'строк минає', abLate: 'прострочено',
  abParts: ['Пошук · Ctrl+F', 'Команди · Ctrl+K', 'Служби та показники', 'Вибраний розділ', 'Картка рапорту відкривається клацанням'],
  abDock: ['Головна — що зробити сьогодні, строки і статистика', 'Календар — за датами відправлення й отримання', 'Календар рапортів — за датами в номерах рапортів',
    'Рапорти — списком, за службами або дошкою', 'Звіти — строки, файли, яких бракує, карта руху', 'Налаштування — папки, сповіщення, підключення'],
  abSt: [['done', 'Отримано вчасно'], ['warn', 'Отримано із запізненням'], ['sent', 'Чекаємо відомість'], ['late', 'Прострочено'], ['order', 'Наказ']],
  abAutoA: ['Папка сканів', 'Розпізнавання', 'Відомість або наказ', 'прикріплено до рапорту'],
  abAutoB: ['Скани зброї', 'Номер із рапорту', 'Копія скану', 'у папці рапорту'],
  abAutoNote: 'Текст сканів читає вбудоване розпізнавання Windows, на цьому комп’ютері. Початкові файли не змінюються.',
});
Object.assign(I18N.en, {
  abInstalled: 'installed', stgApp: 'App', stAbout: 'About', stAboutSub: 'Version, features, a guide and what is new.',
  abTag: 'Tracking reports, service sheets and orders', abVer: v => `Version ${v}`, abPage: 'Project page', abNews: 'What’s new',
  abCan: 'What the app does', abHow: 'How to work', abWin: 'The app window', abColors: 'Status colors', abAuto: 'What the app does by itself',
  abLog: 'Change history', abLogMore: 'All releases are on the project page.',
  abFeat: [
    ['doc', 'Reports', 'Number, date, subject, services, files and tags. Can be filled from a PDF, Word file or scan.'],
    ['clock', 'Deadlines', 'A standard term per service, working days and holidays; overdue items show at once.'],
    ['bell', 'Reminders', 'Windows notifications, a morning summary and a "who to remind" list.'],
    ['folder', 'Scan folders', 'Sheets and orders from a folder are recognized and attached automatically.'],
    ['box', 'Document packages', 'A finished report is collected into the archive as one folder, with a copy in OneDrive.'],
    ['chart', 'Analytics', 'Deadlines by service, what is missing, flow map; Excel, PDF, Word.'],
    ['cal', 'Calendar', 'Sending calendar and report calendar, events in Apple Calendar.'],
    ['mobile', 'iPhone', 'A summary widget on the iPhone screen.'],
  ],
  abStepsTitle: 'Workflow',
  abSteps: [
    'Click "New report" (top left). Enter the number, sending date and services, or click "From folder" (or drop the folder): the app fills in the report and sorts the files itself.',
    'Until a service sends its sheet, it is "waiting". The deadline counts from the sending date by the standard term (Deadlines and services).',
    'A sheet arrived: mark it in the report card, or put the scan into the scans folder and the app will find and attach it.',
    'Watch Home: "Needs attention", "Upcoming deadlines" and "Who to remind" show what to do today.',
    'When all sheets are in and the order has arrived, collect the package: the report files move into the archive as one folder.',
    'Results are in Analytics: export to Excel; weekly and monthly reports can be produced on a schedule.',
  ],
  abFlow: ['Report', 'sent', 'Sheets', 'from services', 'Order', 'received', 'Package', 'archived'],
  abNorm: 'standard term, days', abInTerm: 'on time', abSoon: 'due soon', abLate: 'overdue',
  abParts: ['Search · Ctrl+F', 'Commands · Ctrl+K', 'Services and figures', 'Selected section', 'Click a report to open its card'],
  abDock: ['Home: what to do today, deadlines and statistics', 'Calendar: by sending and receiving dates', 'Report calendar: by dates in report numbers',
    'Reports: as a list, by service or as a board', 'Analytics: deadlines, missing files, flow map', 'Settings: folders, notifications, connections'],
  abSt: [['done', 'Received on time'], ['warn', 'Received late'], ['sent', 'Waiting for sheet'], ['late', 'Overdue'], ['order', 'Order']],
  abAutoA: ['Scans folder', 'Recognition', 'Sheet or order', 'attached to the report'],
  abAutoB: ['Weapon scans', 'Number from report', 'Scan copy', 'in the report folder'],
  abAutoNote: 'Scan text is read by the built-in Windows recognition, on this computer. Original files are not changed.',
});
Object.assign(ICONS, {
  info: '<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5.5M12 7.8v.01"/>',
});

/* ---------- версия: из Tauri, в демо — из последней записи ---------- */
let abVersion = '';
async function abLoadVersion() {
  try { abVersion = await window.__TAURI__.app.getVersion(); } catch { abVersion = ''; }
  if (!abVersion) abVersion = AB_LOG[0].v;
  const el = $('#abVer'); if (el) el.textContent = t('abVer', abVersion);
  document.querySelectorAll('#abLog .ab-rel').forEach(d => d.classList.toggle('cur', d.dataset.v === abVersion));
}

/* ---------- схемы ---------- */
const abTxt = (x, y, s, cls = '', anchor = 'middle') => `<text x="${x}" y="${y}" text-anchor="${anchor}" class="${cls}">${esc(s)}</text>`;

/** Путь рапорта: четыре шага и полоса срока под первыми двумя. */
function abFlowSvg() {
  const f = t('abFlow'), xs = [12, 172, 332, 492], cls = ['sent', 'done', 'order', 'acc'];
  let s = '';
  xs.forEach((x, i) => {
    s += `<rect x="${x}" y="14" width="136" height="62" rx="14" class="ab-box ab-${cls[i]}"/>
      <circle cx="${x + 24}" cy="45" r="12" class="ab-dot ab-${cls[i]}"/>${abTxt(x + 24, 49.5, String(i + 1), 'ab-num')}
      ${abTxt(x + 44, 41, f[i * 2], 'ab-t1', 'start')}${abTxt(x + 44, 60, f[i * 2 + 1], 'ab-t2', 'start')}`;
    if (i < 3) s += `<path d="M${x + 142} 45h16m-6-6 6 6-6 6" class="ab-arrow"/>`;
  });
  // полоса срока: от отправки рапорта до ведомости — сначала «в срок», потом «срок подходит», потом «просрочено»
  s += `${abTxt(12, 101, t('abNorm'), 'ab-t3', 'start')}
    <rect x="12" y="108" width="326" height="10" rx="5" class="ab-bar ab-done"/>
    <rect x="342" y="108" width="136" height="10" rx="5" class="ab-bar ab-warn"/>
    <rect x="482" y="108" width="146" height="10" rx="5" class="ab-bar ab-late"/>
    ${abTxt(175, 137, t('abInTerm'), 'ab-t2')}${abTxt(410, 137, t('abSoon'), 'ab-t2')}${abTxt(555, 137, t('abLate'), 'ab-t2')}`;
  return `<svg class="ab-svg" viewBox="0 0 640 146" role="img" aria-label="${esc(f.join(' '))}">${s}</svg>`;
}

/** Окно программы: шапка с поиском, слева службы, справа раздел, внизу меню с номерами. */
function abWinSvg() {
  const p = t('abParts');
  let dock = '';
  for (let i = 0; i < 6; i++) {
    const cx = 236 + i * 34;
    dock += `<circle cx="${cx}" cy="262" r="11" class="ab-dot ab-acc"/>${abTxt(cx, 266.5, String(i + 1), 'ab-num')}`;
  }
  const rows = [0, 1, 2, 3].map(i => `<rect x="196" y="${108 + i * 30}" width="410" height="22" rx="6" class="ab-line${i === 1 ? ' ab-late' : i === 2 ? ' ab-done' : ''}"/>`).join('');
  return `<svg class="ab-svg" viewBox="0 0 640 290" role="img" aria-label="${esc(p.join(', '))}">
    <rect x="12" y="8" width="616" height="276" rx="16" class="ab-frame"/>
    <path d="M12 42h616" class="ab-tick"/>
    <rect x="150" y="16" width="230" height="18" rx="9" class="ab-pill"/>${abTxt(265, 29, p[0], 'ab-t3')}
    <rect x="392" y="16" width="130" height="18" rx="9" class="ab-pill"/>${abTxt(457, 29, p[1], 'ab-t3')}
    <rect x="24" y="54" width="152" height="182" rx="12" class="ab-box ab-sent"/>${abTxt(100, 74, p[2], 'ab-t3')}
    ${[0, 1, 2, 3, 4].map(i => `<rect x="36" y="${88 + i * 26}" width="${118 - i * 14}" height="14" rx="7" class="ab-bar ab-acc" opacity="${1 - i * .15}"/>`).join('')}
    <rect x="188" y="54" width="428" height="182" rx="12" class="ab-box"/>${abTxt(402, 80, p[3], 'ab-t1')}
    ${rows}${abTxt(402, 228, p[4], 'ab-t3')}
    <rect x="214" y="246" width="212" height="32" rx="16" class="ab-pill"/>${dock}
  </svg>`;
}

/** Что программа делает сама: два потока по три шага. */
function abAutoSvg() {
  const row = (y, a, c) => {
    const xs = [12, 226, 440];
    return xs.map((x, i) => `<rect x="${x}" y="${y}" width="188" height="${i === 2 ? 56 : 44}" rx="12" class="ab-box ab-${c[i]}"/>
      ${i === 2 ? abTxt(x + 94, y + 24, a[2], 'ab-t1') + abTxt(x + 94, y + 43, a[3], 'ab-t2') : abTxt(x + 94, y + 27, a[i], 'ab-t1')}
      ${i < 2 ? `<path d="M${x + 194} ${y + 22}h20m-6-6 6 6-6 6" class="ab-arrow"/>` : ''}`).join('');
  };
  return `<svg class="ab-svg" viewBox="0 0 640 150" role="img" aria-label="${esc([...t('abAutoA'), ...t('abAutoB')].join(' '))}">
    ${row(8, t('abAutoA'), ['sent', 'acc', 'done'])}${row(86, t('abAutoB'), ['order', 'acc', 'done'])}</svg>`;
}

/* ---------- раздел ---------- */
function abBuild() {
  const L = ['uk', 'en'].includes(LANG) ? LANG : 'ru';
  const hero = stEl(`<div class="st-row st-full ab-hero">
      <div class="ab-logo">${svgIc('shield')}</div>
      <div class="st-txt"><span class="ab-name">${esc(t('appShort'))}</span><small>${esc(t('abTag'))}</small><b id="abVer" class="ab-ver">${esc(t('abVer', abVersion || AB_LOG[0].v))}</b></div>
      <div class="st-ctl"><button type="button" class="btn ghost" data-ab="news">${esc(t('abNews'))}</button>
        <button type="button" class="btn ghost" data-ab="page">${esc(t('abPage'))}</button>
        <button type="button" class="btn ghost" data-ab="keys">${esc(t('keysTitle'))}</button></div></div>`);
  const feats = stEl(`<div class="st-row st-full"><div class="ab-feats">${t('abFeat').map(([ic, h, p]) =>
    `<div class="ab-feat">${svgIc(ic)}<div class="st-txt"><span>${esc(h)}</span><small>${esc(p)}</small></div></div>`).join('')}</div></div>`);
  const steps = stEl(`<div class="st-row st-full"><ol class="ab-steps">${t('abSteps').map(x => `<li class="st-txt"><span>${esc(x)}</span></li>`).join('')}</ol></div>`);
  const dock = stEl(`<div class="st-row st-full"><ol class="ab-dock">${t('abDock').map(x => `<li class="st-txt"><span>${esc(x)}</span></li>`).join('')}</ol></div>`);
  const colors = stEl(`<div class="st-row st-full"><div class="ab-chips">${t('abSt').map(([c, x]) => `<span class="ab-chip ab-${c}"><i></i>${esc(x)}</span>`).join('')}</div></div>`);
  const log = stEl(`<div class="st-row st-full" id="abLog"><div class="ab-log">${AB_LOG.map((e, i) => `<details class="ab-rel" data-v="${esc(e.v)}"${i < 3 ? ' open' : ''}>
      <summary><b>${esc(e.v)}</b><em class="ab-cur">${esc(t('abInstalled'))}</em><span class="muted small">${esc(ru(e.d))}</span></summary>
      <ul>${(e[L] || e.ru).map(x => `<li>${esc(x)}</li>`).join('')}</ul></details>`).join('')}
      <p class="muted small">${esc(t('abLogMore'))}</p></div></div>`);
  setTimeout(abLoadVersion, 0);
  return [
    stCard('', hero),
    stCard(t('abCan'), feats),
    stCard(t('abHow'), stFull(stEl(`<div class="ab-fig">${abFlowSvg()}</div>`)), steps),
    stCard(t('abWin'), stFull(stEl(`<div class="ab-fig">${abWinSvg()}</div>`)), dock),
    stCard(t('abColors'), colors),
    stCard(t('abAuto'), stFull(stEl(`<div class="ab-fig">${abAutoSvg()}</div>`)), stFull(stEl(`<p class="st-note">${esc(t('abAutoNote'))}</p>`))),
    stCard(t('abLog'), log),
  ];
}
ST_SECTIONS.push({ id: 'about', ic: 'info', name: 'stAbout', sub: 'stAboutSub', group: 'stgApp', build: abBuild });

document.addEventListener('click', e => {
  const b = e.target.closest('[data-ab]'); if (!b) return;
  const a = b.dataset.ab;
  if (a === 'news') $('#abLog')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  else if (a === 'keys') showKeys();
  else if (a === 'page') window.__TAURI__?.core?.invoke('open_project_page').catch(() => { });
});
