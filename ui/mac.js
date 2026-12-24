/* ================= macOS =================
   В macOS у окна родные кнопки («светофор» слева) — свои кнопки Windows скрываются, слева в заголовке
   остаётся место под родные. Сочетания показываются с ⌘ (сами обработчики понимают и Ctrl, и ⌘),
   тексты про Windows, трей, панель задач и Проводник заменяются на понятные в macOS.
   Подключается последним: к этому времени все строки интерфейса уже на месте. */
const IS_MAC = /Macintosh|Mac OS X/.test(navigator.userAgent);
if (IS_MAC) {
  document.documentElement.classList.add('mac');
  document.body.classList.add('mac');

  // Ctrl+K → ⌘K и т. п. во всех строках интерфейса (и в списках, например в справке по клавишам)
  const macKeys = v => typeof v === 'string' ? v.replace(/Ctrl\+/g, '⌘').replace(/Alt\+/g, '⌥')
    : Array.isArray(v) ? v.map(macKeys) : v;
  for (const lang of Object.keys(I18N)) {
    const d = I18N[lang];
    for (const k of Object.keys(d)) d[k] = macKeys(d[k]);
  }

  Object.assign(I18N.ru, {
    stGeneralSub: 'Язык, подразделение и работа программы в macOS.', stWin: 'macOS', setBadges: 'Показывать число на значке в Dock',
    wgNoScr: 'Папка Scriptable в iCloud Drive не найдена. Установите Scriptable на iPhone, откройте его один раз, подождите пару минут и нажмите ещё раз.',
    wgNoIcloud: 'iCloud Drive на этом Mac не включён — «Системные настройки» → ваше имя → iCloud → iCloud Drive.',
    setTransferHint: 'Экспорт создаёт один .zip: база, эмблема и (по желанию) все прикреплённые файлы и пакеты. На другом компьютере (Mac или Windows) установите программу и нажмите «Импорт» — пути к файлам пропишутся заново. Текущая база перед импортом сохраняется резервной копией.',
    setTray: 'Строка меню и автозапуск',
    setTrayOn: 'Кнопка закрытия убирает окно в строку меню (напоминания приходят и дальше)',
    setAutostart: 'Запускать при входе в macOS (сразу в строку меню)',
    setTrayHint: 'Значок программы — в строке меню справа вверху: правый щелчок — «Проверить сроки» и «Выйти». Окно снова открывается щелчком по значку в Dock. Напоминания приходят, только пока программа работает.',
    autostartOn: 'Программа будет запускаться при входе в macOS',
    setPin: 'Dock', setPinHint: 'Чтобы программа всегда была в Dock: при открытой программе правый щелчок по её значку в Dock → «Параметры» → «Оставить в Dock». Кнопка ниже кладёт ссылку на программу на рабочий стол.',
    pinDesktop: 'Ссылка на рабочем столе', pinBtn: 'Создать ссылку', pinDone: 'Готово.',
    pinSteps: ['Правый щелчок по значку программы в Dock.', '«Параметры» → «Оставить в Dock».'],
    setNotifyHint: 'Уведомления macOS приходят при запуске и каждые 15 минут; не чаще раза в день по каждой службе. Если их не видно — «Системные настройки» → «Уведомления».',
    setBadgesHint: 'Число на значке программы в Dock: сначала просроченные рапорты, затем ждущие приказ, затем срок скоро, затем созданные сегодня.',
    themeAuto: 'Как в macOS', themeAutoHint: 'Тёмная или светлая — как в настройках оформления macOS. Выберите по одной теме в каждой строке.',
    setOcrHint: 'Распознавание текста macOS (Vision), без интернета. Нужны Command Line Tools (xcode-select --install); PDF-сканы не распознаются.',
    updInstall: 'Скачать новую версию', updAutoInst: 'В macOS новая версия ставится из .dmg — программа только сообщит о ней',
    updHint: 'Откроется страница выпуска на GitHub: скачайте RaportKontrol-macOS.dmg и перетащите программу в «Программы». Ваша база и файлы не меняются.',
    updNoApp: 'Доступно только в программе Рапорт-Контроль',
  });
  Object.assign(I18N.uk, {
    stGeneralSub: 'Мова, підрозділ і робота програми в macOS.', stWin: 'macOS', setBadges: 'Показувати число на значку в Dock',
    wgNoScr: 'Папку Scriptable в iCloud Drive не знайдено. Встановіть Scriptable на iPhone, відкрийте його один раз, зачекайте кілька хвилин і натисніть ще раз.',
    wgNoIcloud: 'iCloud Drive на цьому Mac не ввімкнено — «Системні параметри» → ваше ім’я → iCloud → iCloud Drive.',
    setTransferHint: 'Експорт створює один .zip: база, емблема та (за бажанням) усі прикріплені файли й пакети. На іншому компʼютері (Mac чи Windows) встановіть програму й натисніть «Імпорт» — шляхи до файлів пропишуться заново. Поточна база перед імпортом зберігається резервною копією.',
    setTray: 'Рядок меню й автозапуск',
    setTrayOn: 'Кнопка закриття ховає вікно в рядок меню (нагадування приходять і далі)',
    setAutostart: 'Запускати під час входу в macOS (одразу в рядок меню)',
    setTrayHint: 'Значок програми — у рядку меню праворуч угорі: правий клік — «Перевірити строки» та «Вийти». Вікно знову відкривається клацанням по значку в Dock. Нагадування приходять, лише поки програма працює.',
    autostartOn: 'Програма запускатиметься під час входу в macOS',
    setPin: 'Dock', setPinHint: 'Щоб програма завжди була в Dock: коли програма відкрита, правий клік по її значку в Dock → «Параметри» → «Залишити в Dock». Кнопка нижче кладе посилання на програму на робочий стіл.',
    pinDesktop: 'Посилання на робочому столі', pinBtn: 'Створити посилання', pinDone: 'Готово.',
    pinSteps: ['Правий клік по значку програми в Dock.', '«Параметри» → «Залишити в Dock».'],
    setNotifyHint: 'Сповіщення macOS приходять під час запуску й кожні 15 хвилин; не частіше разу на день для кожної служби. Якщо їх не видно — «Системні параметри» → «Сповіщення».',
    setBadgesHint: 'Число на значку програми в Dock: спершу прострочені рапорти, потім ті, що чекають наказ, потім строк скоро, потім створені сьогодні.',
    themeAuto: 'Як у macOS', themeAutoHint: 'Темна чи світла — як у налаштуваннях вигляду macOS. Оберіть по одній темі в кожному рядку.',
    setOcrHint: 'Розпізнавання тексту macOS (Vision), без інтернету. Потрібні Command Line Tools (xcode-select --install); PDF-скани не розпізнаються.',
    updInstall: 'Завантажити нову версію', updAutoInst: 'У macOS нова версія ставиться з .dmg — програма лише повідомить про неї',
    updHint: 'Відкриється сторінка випуску на GitHub: завантажте RaportKontrol-macOS.dmg і перетягніть програму в «Програми». Ваша база й файли не змінюються.',
    updNoApp: 'Доступно лише в програмі Рапорт-Контроль',
  });
  Object.assign(I18N.en, {
    stGeneralSub: 'Language, unit, and how the app works in macOS.', stWin: 'macOS', setBadges: 'Show a number on the Dock icon',
    wgNoScr: 'The Scriptable folder was not found in iCloud Drive. Install Scriptable on the iPhone, open it once, wait a couple of minutes and try again.',
    wgNoIcloud: 'iCloud Drive is off on this Mac — System Settings → your name → iCloud → iCloud Drive.',
    setTransferHint: 'Export creates a single .zip: the database, the emblem and (optionally) every attached file and package. On the other computer (Mac or Windows) install the app and press “Import” — file paths are set up again. The current database is backed up before importing.',
    setTray: 'Menu bar and autostart',
    setTrayOn: 'The close button hides the window to the menu bar (reminders keep coming)',
    setAutostart: 'Start at macOS login (straight to the menu bar)',
    setTrayHint: 'The app icon sits in the menu bar at the top right: right-click offers “Check deadlines” and “Quit”. Click the Dock icon to open the window again. Deadline reminders only arrive while the app is running.',
    autostartOn: 'The app will start at macOS login',
    setPin: 'Dock', setPinHint: 'To keep the app in the Dock: while it is open, right-click its Dock icon → Options → Keep in Dock. The button below puts a link to the app on the desktop.',
    pinDesktop: 'Link on the desktop', pinBtn: 'Create link', pinDone: 'Done.',
    pinSteps: ['Right-click the app icon in the Dock.', 'Options → Keep in Dock.'],
    setNotifyHint: 'macOS notifications arrive at startup and every 15 minutes; at most once a day per service. If you do not see them, check System Settings → Notifications.',
    setBadgesHint: 'A number on the app icon in the Dock: overdue reports first, then reports awaiting an order, then due soon, then created today.',
    themeAuto: 'Follow macOS', themeAutoHint: 'Dark or light, following the macOS appearance. Pick one theme in each row.',
    setOcrHint: 'macOS text recognition (Vision), works offline. Needs the Command Line Tools (xcode-select --install); PDF scans are not recognised.',
    updInstall: 'Download the new version', updAutoInst: 'On macOS a new version is installed from the .dmg — the app only tells you about it',
    updHint: 'The release page on GitHub opens: download RaportKontrol-macOS.dmg and drag the app into Applications. Your database and files are not touched.',
    updNoApp: 'Available only in the Report Control app',
  });

  I18N.ru.wgSteps = I18N.ru.wgSteps.map((x, i) => i === 1 ? 'На Mac войдите в тот же Apple ID и включите iCloud Drive («Системные настройки» → ваше имя → iCloud).' : x);
  I18N.uk.wgSteps = I18N.uk.wgSteps.map((x, i) => i === 1 ? 'На Mac увійдіть у той самий Apple ID і ввімкніть iCloud Drive («Системні параметри» → ваше ім’я → iCloud).' : x);
  I18N.en.wgSteps = I18N.en.wgSteps.map((x, i) => i === 1 ? 'On the Mac sign in with the same Apple ID and turn on iCloud Drive (System Settings → your name → iCloud).' : x);

  // подсказки клавиш, записанные прямо в разметке
  document.querySelectorAll('kbd').forEach(k => { k.textContent = macKeys(k.textContent); });

  // метки, колонки и папки по типам бывают только в Проводнике Windows
  if (typeof ST_SECTIONS !== 'undefined') {
    const i = ST_SECTIONS.findIndex(s => s.id === 'explorer');
    if (i >= 0) ST_SECTIONS.splice(i, 1);
  }

  // «Скачать новую версию» открывает страницу выпуска — кнопку сразу возвращаем в обычное состояние
  document.addEventListener('click', e => {
    if (!e.target.closest('[data-upd="install"]')) return;
    setTimeout(() => { if (ui.upd) { ui.upd.installing = false; updFill(); } }, 1500);
  });
}
