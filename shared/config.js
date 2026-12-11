/**
 * Единый файл конфигурации (TBD / Placeholder параметры).
 * Владелец может менять все бизнес-параметры, реквизиты, пороги лояльности,
 * ставки ПВЗ, вебхуки n8n и пути к фотографиям в одном месте.
 */
window.APP_CONFIG = {
  brand: {
    name: 'просто зоомагазин.рф',
    customerDomain: 'зоомагазин.рф',
    staffDomain: 'petstore.ru',
    // Укажите путь к точному SVG из PDF-логотипа (например, '../assets/logo-final.svg')
    logoSvgPath: '../assets/logo-placeholder.svg',
    useInlinePlaceholderFallback: true,
    supportTelegramUrl: 'https://t.me/prosto_zoomagazin_bot', // TBD
    supportMaxUrl: 'https://max.ru/prosto_zoomagazin_bot', // TBD
  },

  // 12 фотографий (пути относительно папки страницы; замените на свои 12 файлов при выкладке)
  photos: {
    heroDesktop: '../assets/photos/hero-desktop.jpg',
    heroMobile: '../assets/photos/hero-mobile.jpg',
    pvzInterior: '../assets/photos/pvz-interior.jpg',
    catStudio: '../assets/photos/cat-studio.jpg',
    dogStudio: '../assets/photos/dog-studio.jpg',
    bowlKibble: '../assets/photos/bowl-kibble.jpg',
    unbrandedBags: '../assets/photos/bowl-kibble.jpg', // TBD: замените на фото обезличенных упаковок
    handsPhoneChat: '../assets/photos/hands-phone-chat.jpg',
    painEmptyBowl: '../assets/photos/pain-empty-bowl.jpg',
    painHeavyBags: '../assets/photos/pain-heavy-bags.jpg',
    painReadingLabel: '../assets/photos/hands-phone-chat.jpg', // TBD: замените на фото чтения состава на пакете
    happyCorgi: '../assets/photos/dog-studio.jpg', // TBD: замените на фото корги
  },

  // Пул онлайн-консультантов (08:00–22:00 по Иркутску, без привязки к одному каналу)
  consultants: [
    { id: 'ruslina', name: 'Руслина Анисимова', role: 'Первый контакт и консультации ПВЗ' },
    { id: 'olga_k', name: 'Оля Качкова', role: 'Онлайн-консультант (сменщик)' },
    { id: 'darya_ch', name: 'Дарья (Чита)', role: 'Онлайн-консультант (Чита)' },
    { id: 'alina_k', name: 'Алина Кирова', role: 'Продажи и консультации' },
  ],

  // Настройки n8n / Ollama / 1С / ЮKassa
  integrations: {
    // false = сквозной режим через Beget n8n + Mac mini (Ollama + 1С + Telegram/MAX)
    demoMode: false,
    livePilotUrl: 'https://jocisosepa.beget.app/webhook/zoo-pilot',
    syncIntervalMs: 15000,
    n8nBaseUrl: 'https://jocisosepa.beget.app/webhook',
    endpoints: {
      sendCode: '/auth/send-code',
      verifyCode: '/auth/verify-code',
      telegramInit: '/auth/telegram-init',
      maxInit: '/auth/max-init',
      cabinetData: '/cabinet/profile',
      petPhotoUpload: '/cabinet/pet-photo',
      autoOrderAction: '/cabinet/auto-order-action',
      chatSend: '/chat/send',
      pvzReceive: '/pvz/receive',
      pvzIssue: '/pvz/issue',
      pvzReturn: '/pvz/return',
      pvzPriceLookup: '/pvz/price-lookup',
      consultantAction: '/consultant/action',
    },
    ai: {
      escalationTimerMinutes: 5, // N минут до мягкого ответа ИИ и передачи другому консультанту
      botSelfIntro: 'Здравствуйте! Я виртуальный помощник «просто зоомагазин.рф». Пока подключается ваш консультант, помогу уточнить детали по питомцу.',
      medicalNotice: 'Вопросы здоровья, симптомов и лечебных диет не решаются ИИ автоматически — диалог помечен для приоритетного ответа специалиста.',
    },
  },

  // Условия согласий и юридическая информация (152-ФЗ, TBD)
  legal: {
    consentTextVersion: 'v1.2-2026-12',
    companyName: 'ИП Фамилия Имя Отчество (TBD)',
    inn: '380000000000 (TBD)',
    ogrnip: '320380000000000 (TBD)',
    legalAddress: 'г. Иркутск, ул. Примерная, д. 1 (TBD)',
    email: 'support@petstore.ru',
    phone: '+7 (3952) 00-00-00 (TBD)',
    storageNote: 'Персональные данные хранятся и обрабатываются на серверах на территории Российской Федерации (152-ФЗ).',
  },

  // Реальные параметры сервиса и автозаказа (из регламентов 07, 10, Проект: ПВЗ)
  autoOrder: {
    cancelOrRescheduleWindowHours: 24,
    defaultDeliveryDaysMin: 3,
    defaultDeliveryDaysMax: 5,
    pvzStorageDays: 14, // срок хранения в ПВЗ после приёмки и готовности
    maxConsecutiveMisses: 2, // 2 полных невыкупа подряд отключают только конкретную потребность
    catalogFirstOrderWindowDays: 5, // + 2 дня до закрытия подборки без первого заказа
    catalogAccessMonthsAfterNextExpected: 1,
    cardVerificationAmountRub: 1, // списывается и сразу возвращается при привязке
  },

  // Уровни лояльности (пороги TBD — легко редактируются)
  loyalty: {
    levels: [
      {
        id: 'standard',
        name: 'Стандарт',
        minSpend12mRub: 0,
        nextLevelId: 'gold',
        benefits: [
          'Автозаказ без переплат и лишних напоминаний',
          'Персональная подборка корма по профилю питомца',
          'Оплата только при получении после осмотра',
        ],
      },
      {
        id: 'gold',
        name: 'Золото',
        minSpend12mRub: 25000, // TBD
        nextLevelId: 'diamond',
        benefits: [
          'Приоритетная сборка и доставка в пункт выдачи',
          '+1 п.п. бонусных баллов на высокомаржинальные товары',
          '2 бесплатные онлайн-консультации ветеринара в год',
        ],
      },
      {
        id: 'diamond',
        name: 'Бриллиант',
        minSpend12mRub: 60000, // TBD
        nextLevelId: null,
        benefits: [
          'Максимальный приоритет сборки и резерв редких позиций',
          '+2 п.п. бонусных баллов и ранний доступ к акциям',
          'Подарки ко дню рождения питомца и до 5 консультаций ветврача',
        ],
      },
    ],
  },

  // Реальные собственные магазины из 1С («Склады») + демо партнёрского ПВЗ
  pvzList: [
    {
      id: 'pvz-irk-piskunova',
      city: 'Иркутск',
      title: 'ИРК_1_Пискунова_79',
      address: 'г. Иркутск, ул. Пискунова, 79',
      hours: '09:00–21:00 ежедневно',
      isOwnStore: true,
    },
    {
      id: 'pvz-irk-sergeeva',
      city: 'Иркутск',
      title: 'ИРК_7_Сергеева_3Б/1А',
      address: 'г. Иркутск, ул. Сергеева, 3Б/1А',
      hours: '09:00–21:00 ежедневно',
      isOwnStore: true,
    },
    {
      id: 'pvz-irk-rozy',
      city: 'Иркутск',
      title: 'ИРК_10_Розы_Люксембург_289',
      address: 'г. Иркутск, ул. Розы Люксембург, 289',
      hours: '09:00–21:00 ежедневно',
      isOwnStore: true,
    },
    {
      id: 'pvz-irk-trakt',
      city: 'Иркутск',
      title: 'ИРК_11_Трактовая_1/16',
      address: 'г. Иркутск, ул. Трактовая, 1/16 пав. 89',
      hours: '09:00–20:00 ежедневно',
      isOwnStore: true,
    },
    {
      id: 'pvz-khm-131',
      city: 'Хомутово',
      title: 'ИРК_12_Хомутово_Колхозная_131',
      address: 'с. Хомутово, ул. Колхозная, 131',
      hours: '09:00–20:00 ежедневно',
      isOwnStore: true,
    },
    {
      id: 'pvz-ang-22',
      city: 'Ангарск',
      title: 'АН_1_22микрорайон_42 (Зоо)',
      address: 'г. Ангарск, 22-й мкр, 42',
      hours: '10:00–20:00 ежедневно',
      isOwnStore: true,
    },
    {
      id: 'pvz-ang-lenina',
      city: 'Ангарск',
      title: 'АН_7_Ленина_45 (ЗОО)',
      address: 'г. Ангарск, ул. Ленина, 45',
      hours: '10:00–20:00 ежедневно',
      isOwnStore: true,
    },
    {
      id: 'pvz-chita-chkalova',
      city: 'Чита',
      title: 'ЧИТ_1_Чкалова_135 (Зоо)',
      address: 'г. Чита, ул. Чкалова, 135',
      hours: '09:00–20:00 ежедневно',
      isOwnStore: true,
    },
    {
      id: 'pvz-partner-demo',
      city: 'Иркутск',
      title: 'Партнёрский ПВЗ — Академгородок (демо)',
      address: 'ул. Лермонтова, 275 (партнёрский ПВЗ, TBD)',
      hours: '09:00–21:00 ежедневно',
      isOwnStore: false,
    },
  ],

  // Настройки вознаграждения ПВЗ (TBD)
  pvzPayout: {
    totalOrderPercent: 10, // ~10%
    pvzSharePercent: 7.5,  // 7.5% точке (при невыкупе/нарушении может удерживаться в текущем или следующем периоде)
    employeeSharePercent: 2.5, // 2.5% сотруднику, выдавшему заказ
    priceLookupOperatorBonusRub: 50, // доплата оператору партнёрского ПВЗ за проверку цены с телефоном клиента (TBD)
  },
};
