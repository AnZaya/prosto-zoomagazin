/**
 * Адаптер интеграции с n8n / 1C / ЮKassa / Telegram WebApp / Max Bridge.
 * В demoMode (по умолчанию) эмулирует весь жизненный цикл и синхронизирует состояние
 * между клиентским сайтом, порталом ПВЗ и очередью консультантов через localStorage.
 */
window.ZooAPI = (function () {
  const DB_KEY = 'prosto_zoo_db_v1';
  const SESSION_KEY = 'prosto_zoo_session_v1';
  const STAFF_SESSION_KEY = 'prosto_zoo_staff_session_v1';

  const cfg = window.APP_CONFIG;

  function randomId(prefix, len = 8) {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let out = prefix ? prefix + '-' : '';
    for (let i = 0; i < len; i++) {
      out += chars[Math.floor(Math.random() * chars.length)];
    }
    return out;
  }

  function createInitialDB() {
    const now = Date.now();
    return {
      // Демо-клиенты из 1С (телефон никогда не передаётся в URL — только внутренний customerId)
      customers: {
        '79001112233': {
          customerId: 'cst_9K4M2P7X8Q',
          phone: '+7 (900) 111-22-33',
          name: 'Анна Соколова',
          from1C: true,
          lapsed: false,
          spend12mRub: 34200,
          bonusPoints: 480,
          preferredMessenger: 'telegram',
          preferredContactTime: '18:00–20:00',
          favouritePvzId: 'pvz-irk-1',
          backupPvzId: 'pvz-irk-2',
          homeAddress: 'г. Иркутск, ул. Карла Маркса, д. 28',
          homeApartment: 'кв. 42',
          workAddress: 'г. Иркутск, ул. Ленина, д. 11',
          ownerBirthday: '1991-05-14',
          boundCard: { masked: '•••• 4819', brand: 'МИР', verifiedAt: '2026-10-03T10:15:00Z' },
          consents: [
            { type: 'personal_data', version: cfg.legal.consentTextVersion, timestamp: '2026-10-03T10:12:00Z' },
            { type: 'auto_order', version: cfg.legal.consentTextVersion, timestamp: '2026-10-03T10:12:00Z' },
          ],
        },
        '79005556677': {
          customerId: 'cst_3L8N5R1W9Z',
          phone: '+7 (900) 555-66-77',
          name: 'Дмитрий Волков',
          from1C: true,
          lapsed: true,
          spend12mRub: 4200,
          bonusPoints: 90,
          preferredMessenger: 'max',
          preferredContactTime: '12:00–14:00',
          favouritePvzId: 'pvz-ang-1',
          backupPvzId: 'pvz-irk-1',
          homeAddress: 'г. Ангарск, 18-й мкр, д. 12',
          homeApartment: '',
          workAddress: '',
          ownerBirthday: '',
          boundCard: null,
          consents: [
            { type: 'personal_data', version: cfg.legal.consentTextVersion, timestamp: '2026-11-20T09:00:00Z' },
            { type: 'auto_order', version: cfg.legal.consentTextVersion, timestamp: '2026-11-20T09:00:00Z' },
          ],
        },
      },

      petsByCustomer: {
        cst_9K4M2P7X8Q: [
          {
            id: 'ZM-7K4Q-29',
            name: 'Марсель',
            species: 'cat',
            speciesLabel: 'Кот',
            breed: 'Британская короткошёрстная',
            age: '4 года',
            weightKg: 4.8,
            currentFood: 'ProBalance Sterilised, индейка (1,5 кг)',
            notes: 'Чувствительное пищеварение, ест строго по норме',
            birthday: '2022-04-08',
            photo: cfg.photos.catStudio,
            daysRemaining: 6,
            autoOrderEnabled: true,
            tags: ['cat', 'sensitive', 'sterilised'],
          },
          {
            id: 'ZM-3M9P-14',
            name: 'Бруно',
            species: 'dog',
            speciesLabel: 'Собака',
            breed: 'Вельш-корги пемброк',
            age: '2 года',
            weightKg: 11.4,
            currentFood: 'Grandorf Lamb & Rice Mini (3 кг)',
            notes: 'Активный на прогулках, исключить курицу и кукурузу',
            birthday: '2024-07-19',
            photo: cfg.photos.dogStudio,
            daysRemaining: 11,
            autoOrderEnabled: true,
            tags: ['dog', 'no_chicken', 'active'],
          },
        ],
        cst_3L8N5R1W9Z: [
          {
            id: 'ZM-5P2T-61',
            name: 'Тиша',
            species: 'cat',
            speciesLabel: 'Кошка',
            breed: 'Домашняя короткошёрстная',
            age: '6 лет',
            weightKg: 4.1,
            currentFood: 'Sirius для домашних кошек (1,5 кг)',
            notes: 'Малоактивная, склонна к набору веса',
            birthday: '',
            photo: cfg.photos.catStudio,
            daysRemaining: 4,
            autoOrderEnabled: true,
            tags: ['cat', 'sterilised'],
          },
        ],
      },

      // Подборка товаров в системе — видна ТОЛЬКО авторизованным и фильтруется под выбранного питомца
      catalog: [
        {
          id: 'sku-cat-1',
          barcode: '4607001234561',
          species: 'cat',
          title: 'ProBalance Sterilised Sensitive, индейка и рис',
          weight: '1,5 кг',
          customerPriceRub: 1089,
          marketplacePriceRub: 1100,
          marginPercent: 32,
          reason: 'Подобран под вес 4,8 кг и чувствительное пищеварение',
          photo: cfg.photos.bowlKibble,
          tags: ['sensitive', 'sterilised'],
        },
        {
          id: 'sku-cat-2',
          barcode: '4607001234998',
          species: 'cat',
          title: 'Крем-лакомство с лососем для вывода шерсти (4 шт.)',
          weight: '60 г',
          customerPriceRub: 238,
          marketplacePriceRub: 245,
          marginPercent: 46,
          reason: 'Щадящий состав без злаков, удобно давать между кормлениями',
          photo: cfg.photos.unbrandedBags,
          tags: ['sensitive', 'sterilised'],
        },
        {
          id: 'sku-cat-3',
          barcode: '4607001234770',
          species: 'cat',
          title: 'Sirius Indoor Chicken & Herbs, для домашних кошек',
          weight: '1,5 кг',
          customerPriceRub: 890,
          marketplacePriceRub: 905,
          marginPercent: 34,
          reason: 'Умеренная калорийность для спокойных домашних кошек',
          photo: cfg.photos.bowlKibble,
          tags: ['sterilised'],
        },
        {
          id: 'sku-dog-1',
          barcode: '4607009876543',
          species: 'dog',
          title: 'Grandorf Lamb & Rice Mini, ягнёнок с рисом',
          weight: '3 кг',
          customerPriceRub: 2670,
          marketplacePriceRub: 2700,
          marginPercent: 28,
          reason: 'Монобелок ягнёнка — строго без курицы и кукурузы',
          photo: cfg.photos.unbrandedBags,
          tags: ['no_chicken', 'active'],
        },
        {
          id: 'sku-dog-2',
          barcode: '4607009876116',
          species: 'dog',
          title: 'Сушёное лёгкое говяжье для дрессировки',
          weight: '150 г',
          customerPriceRub: 345,
          marketplacePriceRub: 360,
          marginPercent: 48,
          reason: 'Гипоаллергенное поощрение на прогулках',
          photo: cfg.photos.bowlKibble,
          tags: ['no_chicken', 'active'],
        },
        {
          id: 'sku-other-1',
          barcode: '4607005551112',
          species: 'other',
          title: 'Базовый гранулированный рацион + травяная смесь',
          weight: '1 кг',
          customerPriceRub: 540,
          marketplacePriceRub: 550,
          marginPercent: 35,
          reason: 'Сбалансированный повседневный рацион по рекомендациям консультанта',
          photo: cfg.photos.unbrandedBags,
          tags: [],
        },
      ],

      orders: [
        {
          orderId: 'ORD-7492-MK',
          qrToken: 'PZ:ORD-7492-MK:8841',
          customerId: 'cst_9K4M2P7X8Q',
          petId: 'ZM-7K4Q-29',
          petName: 'Марсель',
          pvzId: 'pvz-irk-1',
          status: 'ready_pvz', // auto_created | packed | ready_pvz | received | cancelled
          createdAt: new Date(now - 3 * 86400000).toISOString(),
          editWindowEndsAt: new Date(now - 2 * 86400000).toISOString(),
          estimatedDeliveryText: 'Уже в пункте выдачи',
          isFoodOnlyInspectionReturn: true,
          items: [
            {
              skuId: 'sku-cat-1',
              barcode: '4607001234561',
              title: 'ProBalance Sterilised Sensitive, индейка и рис, 1,5 кг',
              qty: 1,
              priceRub: 1089,
              isFood: true,
              refused: false,
            },
            {
              skuId: 'sku-cat-2',
              barcode: '4607001234998',
              title: 'Крем-лакомство с лососем (4 шт.)',
              qty: 1,
              priceRub: 238,
              isFood: true,
              refused: false,
            },
          ],
          paymentStatus: 'awaiting_pvz', // awaiting_pvz | charged | refunded
          receiptUrl: null,
        },
        {
          orderId: 'ORD-8120-BR',
          qrToken: 'PZ:ORD-8120-BR:4190',
          customerId: 'cst_9K4M2P7X8Q',
          petId: 'ZM-3M9P-14',
          petName: 'Бруно',
          pvzId: 'pvz-irk-1',
          status: 'auto_created',
          createdAt: new Date(now - 2 * 3600000).toISOString(),
          editWindowEndsAt: new Date(now + 22 * 3600000).toISOString(),
          estimatedDeliveryText: 'Доставка в ПВЗ через 3–5 дней',
          items: [
            {
              skuId: 'sku-dog-1',
              barcode: '4607009876543',
              title: 'Grandorf Lamb & Rice Mini, ягнёнок с рисом, 3 кг',
              qty: 1,
              priceRub: 2670,
              isFood: true,
              refused: false,
            },
          ],
          paymentStatus: 'awaiting_pvz',
          receiptUrl: null,
        },
      ],

      // Очередь диалогов Postgres (Telegram / Max / Site chat) -> n8n -> Ollama + Консультант
      chatThreads: [
        {
          threadId: 'thr_9K4M2P',
          customerId: 'cst_9K4M2P7X8Q',
          phoneMasked: '+7 (900) •••-22-33',
          customerName: 'Анна Соколова',
          channel: 'telegram',
          assignedConsultant: 'Мария К.',
          status: 'waiting_consultant', // waiting_consultant | answered | handed_over | closed_no_reply
          createdAt: new Date(now - 3 * 60000).toISOString(),
          medicalFlag: false,
          handoverCount: 0,
          messages: [
            {
              id: 'msg-1',
              sender: 'customer',
              text: 'Здравствуйте! У Марселя в последние дни стал хуже аппетит, может стоит сменить вкус с индейки на лосось? Или показать врачу?',
              ts: new Date(now - 2 * 60000).toISOString(),
            },
          ],
          ollamaDraft:
            'Здравствуйте, Анна! Вижу по паспорту Марселя (ZM-7K4Q-29), что у него чувствительное пищеварение и корма осталось примерно на 6 дней. При снижении аппетита лучше не менять рацион резко: сначала исключить недомогание. Могу записать вас на бесплатную онлайн-консультацию ветеринара (она доступна на вашем уровне «Золото»), а после неё скорректируем подборку.',
          approvedExamplesUsed: 2,
        },
      ],

      // Лог обучения ИИ (вопрос, черновик, финальный ответ, действие консультанта)
      aiLearningLog: [],

      // Статистика выдач ПВЗ и начислений
      pvzStats: {
        'pvz-irk-1': {
          issuedCount: 18,
          turnoverRub: 32400,
          pvzEarningsRub: 2430,
          employeeEarningsRub: 810,
        },
      },

      // Лиды из сканера цен ("Узнать цену") + задачи возврата в n8n
      n8nEvents: [],
    };
  }

  function loadDB() {
    try {
      const raw = localStorage.getItem(DB_KEY);
      if (!raw) {
        const seeded = createInitialDB();
        localStorage.setItem(DB_KEY, JSON.stringify(seeded));
        return seeded;
      }
      return JSON.parse(raw);
    } catch {
      return createInitialDB();
    }
  }

  function saveDB(db) {
    localStorage.setItem(DB_KEY, JSON.stringify(db));
  }

  function resetDemoDB() {
    const fresh = createInitialDB();
    saveDB(fresh);
    localStorage.removeItem(SESSION_KEY);
    return fresh;
  }

  // Безопасный вызов n8n webhook при demoMode = false
  async function postWebhook(endpoint, payload) {
    if (cfg.integrations.demoMode) return null;
    const url = cfg.integrations.n8nBaseUrl.replace(/\/$/, '') + endpoint;
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!res.ok) throw new Error('Ошибка интеграции n8n: ' + res.status);
    return res.json();
  }

  function getSession() {
    try {
      const raw = localStorage.getItem(SESSION_KEY);
      if (!raw) return null;
      const sess = JSON.parse(raw);
      if (sess.expiresAt && Date.now() > sess.expiresAt) {
        localStorage.removeItem(SESSION_KEY);
        return null;
      }
      return sess;
    } catch {
      return null;
    }
  }

  function setSession(customerId, entryPoint = 'browser', daysValid = 120) {
    const sess = {
      sessionToken: randomId('sess', 16),
      customerId,
      entryPoint,
      expiresAt: Date.now() + daysValid * 86400000,
    };
    localStorage.setItem(SESSION_KEY, JSON.stringify(sess));
    return sess;
  }

  function logout() {
    localStorage.removeItem(SESSION_KEY);
  }

  // Поиск клиента по customerId (внутренний ID, никогда не телефон в URL)
  function getCustomerById(customerId) {
    const db = loadDB();
    const customer = Object.values(db.customers).find((c) => c.customerId === customerId);
    if (!customer) return null;
    const pets = db.petsByCustomer[customerId] || [];
    const orders = db.orders.filter((o) => o.customerId === customerId);
    const threads = db.chatThreads.filter((t) => t.customerId === customerId);
    return { customer, pets, orders, threads };
  }

  // Шаг 1-2 авторизации: запрос одноразового кода
  async function requestAuthCode({ phone, channel, consentAccepted }) {
    if (!consentAccepted) throw new Error('Необходимо согласие на обработку номера телефона');
    const norm = window.BrandUI.normalizePhoneDigits(phone);
    if (!/^7\d{10}$/.test(norm)) throw new Error('Введите корректный номер телефона +7');

    await postWebhook(cfg.integrations.endpoints.sendCode, { phone: norm, channel });
    const db = loadDB();
    const existsIn1C = Boolean(db.customers[norm]);
    return {
      ok: true,
      channel,
      existsIn1C,
      demoCodeHint: '1234',
    };
  }

  // Шаг 3: проверка 4-значного кода
  async function verifyAuthCode({ phone, code, channel }) {
    const norm = window.BrandUI.normalizePhoneDigits(phone);
    if (String(code).trim().length !== 4) {
      throw new Error('Введите 4-значный код');
    }
    if (cfg.integrations.demoMode && String(code).trim() !== '1234') {
      throw new Error('Неверный код (в демо-режиме используйте 1234)');
    }
    await postWebhook(cfg.integrations.endpoints.verifyCode, { phone: norm, code, channel });

    const db = loadDB();
    const existing = db.customers[norm];
    if (existing) {
      const sess = setSession(existing.customerId, 'browser');
      return { status: 'existing', session: sess, customer: existing };
    }
    return { status: 'new_needs_onboarding', phoneNormalized: norm };
  }

  // Шаг 4 для нового клиента: имя + вид питомца -> мгновенный кабинет + старт чата с ИИ
  async function completeNewCustomerRegistration({ phone, name, species }) {
    const norm = window.BrandUI.normalizePhoneDigits(phone);
    const cleanName = String(name || '').trim();
    if (!cleanName) throw new Error('Укажите ваше имя');

    const db = loadDB();
    const customerId = randomId('cst', 10);
    const nowIso = new Date().toISOString();

    const customer = {
      customerId,
      phone: window.BrandUI.formatRuPhone(norm),
      name: cleanName,
      from1C: false,
      lapsed: false,
      spend12mRub: 0,
      bonusPoints: 0,
      preferredMessenger: 'telegram',
      preferredContactTime: '',
      favouritePvzId: '', // ПВЗ выбирается позже
      backupPvzId: '',
      homeAddress: '',
      homeApartment: '',
      workAddress: '',
      ownerBirthday: '',
      boundCard: null,
      consents: [
        { type: 'personal_data', version: cfg.legal.consentTextVersion, timestamp: nowIso },
        { type: 'auto_order', version: cfg.legal.consentTextVersion, timestamp: nowIso },
      ],
    };

    const speciesMap = {
      cat: { label: 'Кошка', photo: cfg.photos.catStudio, food: 'Подбирает консультант', tags: ['cat'] },
      dog: { label: 'Собака', photo: cfg.photos.dogStudio, food: 'Подбирает консультант', tags: ['dog'] },
      other: { label: 'Другой питомец', photo: cfg.photos.bowlKibble, food: 'Подбирает консультант', tags: ['other'] },
    };
    const sp = speciesMap[species] || speciesMap.cat;

    const pet = {
      id: 'ZM-' + randomId('', 4) + '-' + String(Math.floor(10 + Math.random() * 89)),
      name: species === 'cat' ? 'Новый кот' : species === 'dog' ? 'Новая собака' : 'Питомец',
      species: species || 'cat',
      speciesLabel: sp.label,
      breed: 'Уточняется в чате',
      age: 'Не указан',
      weightKg: null,
      currentFood: sp.food,
      notes: 'Заполните детали или расскажите консультанту в чате',
      birthday: '',
      photo: sp.photo,
      daysRemaining: 14,
      autoOrderEnabled: true,
      tags: sp.tags,
    };

    db.customers[norm] = customer;
    db.petsByCustomer[customerId] = [pet];

    // Создаём тред чата: ИИ приветствует первым, затем подключается консультант
    const thread = {
      threadId: randomId('thr', 6),
      customerId,
      phoneMasked: customer.phone.replace(/(\+\d\s\(\d{3}\)\s)\d{3}/, '$1•••'),
      customerName: customer.name,
      channel: 'site',
      assignedConsultant: 'Мария К.',
      status: 'waiting_consultant',
      createdAt: nowIso,
      medicalFlag: false,
      handoverCount: 0,
      messages: [
        {
          id: randomId('m', 6),
          sender: 'ai',
          text: `${cfg.integrations.ai.botSelfIntro} Расскажите, пожалуйста, какой возраст, вес и текущий рацион у вашего питомца (${sp.label.toLowerCase()}) — консультант уже подключается к диалогу.`,
          ts: nowIso,
        },
      ],
      ollamaDraft: `Здравствуйте, ${cleanName}! Рада знакомству. Подскажите породу и примерный возраст питомца, а также какой корм он ест сейчас — подберём оптимальный рацион без наценок.`,
      approvedExamplesUsed: 1,
    };
    db.chatThreads.unshift(thread);
    saveDB(db);

    const sess = setSession(customerId, 'browser');
    return { session: sess, customer, pet, thread };
  }

  // Бесшовный вход через Telegram Mini App / Max Bridge / Magic Link
  function autoLoginViaEntry(entryType) {
    const db = loadDB();
    const demoCustomer = db.customers['79001112233'];
    if (!demoCustomer) return null;
    return setSession(demoCustomer.customerId, entryType);
  }

  function updateCustomer(customerId, patch) {
    const db = loadDB();
    const entry = Object.entries(db.customers).find(([, c]) => c.customerId === customerId);
    if (!entry) throw new Error('Доступ запрещён');
    const [key, current] = entry;
    db.customers[key] = { ...current, ...patch };
    saveDB(db);
    return db.customers[key];
  }

  function updatePet(customerId, petId, patch) {
    const db = loadDB();
    const pets = db.petsByCustomer[customerId];
    if (!pets) throw new Error('Доступ запрещён');
    const idx = pets.findIndex((p) => p.id === petId);
    if (idx === -1) throw new Error('Питомец не найден');
    pets[idx] = { ...pets[idx], ...patch };
    saveDB(db);
    return pets[idx];
  }

  function addPet(customerId, petData) {
    const db = loadDB();
    if (!db.petsByCustomer[customerId]) throw new Error('Доступ запрещён');
    const species = petData.species || 'cat';
    const pet = {
      id: 'ZM-' + randomId('', 4) + '-' + String(Math.floor(10 + Math.random() * 89)),
      name: String(petData.name || 'Питомец').trim(),
      species,
      speciesLabel: species === 'cat' ? 'Кошка' : species === 'dog' ? 'Собака' : 'Другой питомец',
      breed: petData.breed || 'Не указана',
      age: petData.age || 'Не указан',
      weightKg: petData.weightKg ? Number(petData.weightKg) : null,
      currentFood: petData.currentFood || 'Подбирает консультант',
      notes: petData.notes || '',
      birthday: petData.birthday || '',
      photo: species === 'dog' ? cfg.photos.dogStudio : species === 'cat' ? cfg.photos.catStudio : cfg.photos.bowlKibble,
      daysRemaining: 14,
      autoOrderEnabled: true,
      tags: [species],
    };
    db.petsByCustomer[customerId].push(pet);
    saveDB(db);
    return pet;
  }

  // Строгая фильтрация подборки только под выбранного питомца
  function getRecommendationsForPet(customerId, petId) {
    const db = loadDB();
    const pets = db.petsByCustomer[customerId] || [];
    const pet = pets.find((p) => p.id === petId);
    if (!pet) return [];
    const hasNoChicken = (pet.tags || []).includes('no_chicken') || /куриц/i.test(pet.notes || '');
    return db.catalog.filter((sku) => {
      if (sku.species !== pet.species) return false;
      if (hasNoChicken && /chicken|куриц/i.test(sku.title)) return false;
      return true;
    });
  }

  function addItemToAutoOrder(customerId, petId, skuId) {
    const db = loadDB();
    const pets = db.petsByCustomer[customerId] || [];
    const pet = pets.find((p) => p.id === petId);
    const sku = db.catalog.find((s) => s.id === skuId);
    const customer = Object.values(db.customers).find((c) => c.customerId === customerId);
    if (!pet || !sku || !customer) throw new Error('Не найдено');

    let order = db.orders.find(
      (o) => o.customerId === customerId && o.petId === petId && o.status === 'auto_created'
    );
    if (!order) {
      const oid = 'ORD-' + Math.floor(1000 + Math.random() * 8999) + '-NW';
      order = {
        orderId: oid,
        qrToken: `PZ:${oid}:${Math.floor(1000 + Math.random() * 8999)}`,
        customerId,
        petId,
        petName: pet.name,
        pvzId: customer.favouritePvzId || cfg.pvzList[0].id,
        status: 'auto_created',
        createdAt: new Date().toISOString(),
        editWindowEndsAt: new Date(Date.now() + 24 * 3600000).toISOString(),
        estimatedDeliveryText: 'Доставка в ПВЗ через 3–5 дней',
        items: [],
        paymentStatus: 'awaiting_pvz',
        receiptUrl: null,
      };
      db.orders.unshift(order);
    }
    const existingItem = order.items.find((i) => i.skuId === sku.id);
    if (existingItem) {
      existingItem.qty += 1;
    } else {
      order.items.push({
        skuId: sku.id,
        barcode: sku.barcode,
        title: sku.title,
        qty: 1,
        priceRub: sku.customerPriceRub,
        isFood: !/лакомств/i.test(sku.title),
        refused: false,
      });
    }
    saveDB(db);
    return order;
  }

  function updateOrderStatusAction(customerId, orderId, action, payload = {}) {
    const db = loadDB();
    const order = db.orders.find((o) => o.orderId === orderId && o.customerId === customerId);
    if (!order) throw new Error('Заказ не найден');

    if (action === 'cancel') {
      order.status = 'cancelled';
    } else if (action === 'reschedule') {
      order.estimatedDeliveryText = 'Перенесён: ' + (payload.dateLabel || 'через 3 дня');
    } else if (action === 'demo_set_status') {
      order.status = payload.status;
      if (payload.status === 'ready_pvz') {
        order.estimatedDeliveryText = 'Уже в пункте выдачи';
      } else if (payload.status === 'auto_created') {
        order.editWindowEndsAt = new Date(Date.now() + 22 * 3600000).toISOString();
        order.estimatedDeliveryText = 'Доставка в ПВЗ через 3–5 дней';
      } else if (payload.status === 'packed') {
        order.estimatedDeliveryText = 'Собран на складе, готовится к передаче в ПВЗ';
      }
    }
    saveDB(db);
    return order;
  }

  function getLoyaltySummary(customer) {
    const spend = customer.spend12mRub || 0;
    const levels = cfg.loyalty.levels;
    let current = levels[0];
    for (const lvl of levels) {
      if (spend >= lvl.minSpend12mRub) current = lvl;
    }
    const next = levels.find((l) => l.id === current.nextLevelId) || null;
    const progressPercent = next
      ? Math.min(100, Math.round(((spend - current.minSpend12mRub) / (next.minSpend12mRub - current.minSpend12mRub)) * 100))
      : 100;
    return { current, next, spend, progressPercent };
  }

  // Генерация контекстного черновика Ollama
  function generateOllamaDraft(db, customer, text) {
    const pets = customer ? db.petsByCustomer[customer.customerId] || [] : [];
    const primaryPet = pets[0];
    const isMedical = /болит|рвот|понос|температур|лечеб|симптом|врач|ветеринар|диагноз|болезн/i.test(text);

    if (isMedical) {
      return {
        medicalFlag: true,
        draft:
          (customer ? `Здравствуйте, ${customer.name.split(' ')[0]}! ` : 'Здравствуйте! ') +
          'Вопросы самочувствия питомца требуют внимания специалиста — я передал сообщение нашему консультанту и ветеринарному куратору. Если симптомы острые, пожалуйста, обратитесь в ближайшую клинику очно.',
      };
    }

    if (primaryPet) {
      return {
        medicalFlag: false,
        draft: `Здравствуйте${customer ? ', ' + customer.name.split(' ')[0] : ''}! По профилю питомца ${primaryPet.name} (${primaryPet.id}, осталось корма примерно на ${primaryPet.daysRemaining} дн.) мы можем скорректировать подборку или перенести дату автозаказа. Подскажите, что для вас сейчас удобнее?`,
      };
    }

    return {
      medicalFlag: false,
      draft: 'Здравствуйте! Расскажите, пожалуйста, кто у вас живёт, какой возраст и вес питомца, а также какой корм он сейчас ест — мы подберём подходящий рацион.',
    };
  }

  function sendChatMessage({ customerId, phone, channel = 'site', text }) {
    const cleanText = String(text || '').trim();
    if (!cleanText) throw new Error('Введите сообщение');
    const db = loadDB();

    let customer = customerId
      ? Object.values(db.customers).find((c) => c.customerId === customerId)
      : null;

    if (!customer && phone) {
      const norm = window.BrandUI.normalizePhoneDigits(phone);
      customer = db.customers[norm] || null;
    }

    const threadIdLookup = customer ? customer.customerId : window.BrandUI.normalizePhoneDigits(phone);
    let thread = db.chatThreads.find(
      (t) => (customer && t.customerId === customer.customerId) || t.phoneKey === threadIdLookup
    );

    const { medicalFlag, draft } = generateOllamaDraft(db, customer, cleanText);
    const nowIso = new Date().toISOString();

    if (!thread) {
      thread = {
        threadId: randomId('thr', 6),
        customerId: customer ? customer.customerId : null,
        phoneKey: threadIdLookup,
        phoneMasked: phone ? window.BrandUI.formatRuPhone(phone).replace(/(\+\d\s\(\d{3}\)\s)\d{3}/, '$1•••') : '',
        customerName: customer ? customer.name : 'Новый гость с сайта',
        channel,
        assignedConsultant: 'Мария К.',
        status: 'waiting_consultant',
        createdAt: nowIso,
        medicalFlag,
        handoverCount: 0,
        messages: [
          {
            id: randomId('m', 6),
            sender: 'customer',
            text: cleanText,
            ts: nowIso,
          },
          {
            id: randomId('m', 6),
            sender: 'ai',
            text: cfg.integrations.ai.botSelfIntro,
            ts: nowIso,
          },
        ],
        ollamaDraft: draft,
        approvedExamplesUsed: 3,
      };
      db.chatThreads.unshift(thread);
    } else {
      thread.messages.push({
        id: randomId('m', 6),
        sender: 'customer',
        text: cleanText,
        ts: nowIso,
      });
      thread.status = 'waiting_consultant';
      thread.medicalFlag = thread.medicalFlag || medicalFlag;
      thread.ollamaDraft = draft;
    }

    saveDB(db);
    return thread;
  }

  // Действия консультанта над черновиком Ollama
  function consultantAction(threadId, action, payload = {}) {
    const db = loadDB();
    const thread = db.chatThreads.find((t) => t.threadId === threadId);
    if (!thread) throw new Error('Диалог не найден');
    const nowIso = new Date().toISOString();
    const lastCustomerMsg = [...thread.messages].reverse().find((m) => m.sender === 'customer');

    if (action === 'send_draft') {
      thread.messages.push({ id: randomId('m', 6), sender: 'consultant', text: thread.ollamaDraft, ts: nowIso });
      thread.status = 'answered';
      db.aiLearningLog.unshift({
        ts: nowIso,
        action: 'sent_unchanged',
        question: lastCustomerMsg ? lastCustomerMsg.text : '',
        draft: thread.ollamaDraft,
        finalAnswer: thread.ollamaDraft,
      });
    } else if (action === 'edit_and_send') {
      const edited = String(payload.text || '').trim();
      if (!edited) throw new Error('Введите текст ответа');
      thread.messages.push({ id: randomId('m', 6), sender: 'consultant', text: edited, ts: nowIso });
      thread.status = 'answered';
      db.aiLearningLog.unshift({
        ts: nowIso,
        action: 'edited_by_consultant',
        question: lastCustomerMsg ? lastCustomerMsg.text : '',
        draft: thread.ollamaDraft,
        finalAnswer: edited,
      });
    } else if (action === 'no_reply_needed') {
      thread.status = 'closed_no_reply';
      db.aiLearningLog.unshift({
        ts: nowIso,
        action: 'no_reply_needed',
        question: lastCustomerMsg ? lastCustomerMsg.text : '',
        draft: thread.ollamaDraft,
        finalAnswer: null,
      });
    } else if (action === 'handover') {
      const reason = String(payload.reason || 'Нужна узкая экспертиза').trim();
      thread.handoverCount += 1;
      thread.assignedConsultant = payload.nextConsultant || 'Алексей В.';
      thread.status = 'handed_over';
      thread.messages.push({
        id: randomId('m', 6),
        sender: 'system',
        text: `Диалог передан другому консультанту (${thread.assignedConsultant}). Причина: ${reason}`,
        ts: nowIso,
      });
    } else if (action === 'simulate_timeout') {
      thread.handoverCount += 1;
      thread.assignedConsultant = 'Резервный консультант';
      thread.status = 'handed_over';
      thread.messages.push({
        id: randomId('m', 6),
        sender: 'ai',
        text: `${cfg.integrations.ai.botSelfIntro} Простите за ожидание — я передал ваш вопрос свободному специалисту, он подключится в ближайшую минуту.`,
        ts: nowIso,
      });
    }

    saveDB(db);
    return thread;
  }

  // ==================== API для портала сотрудников ПВЗ (petstore.ru) ====================
  function getStaffSession() {
    try {
      const raw = localStorage.getItem(STAFF_SESSION_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  function staffLogin({ staffName, pin, pvzId }) {
    if (!String(pin || '').trim()) throw new Error('Введите PIN сотрудника');
    const sess = {
      staffId: 'EMP-' + Math.floor(100 + Math.random() * 899),
      staffName: String(staffName || 'Оператор ПВЗ').trim(),
      pvzId: pvzId || cfg.pvzList[0].id,
      loggedInAt: new Date().toISOString(),
    };
    localStorage.setItem(STAFF_SESSION_KEY, JSON.stringify(sess));
    return sess;
  }

  function staffLogout() {
    localStorage.removeItem(STAFF_SESSION_KEY);
  }

  // 1. Приёмка товара по штрихкоду / коду коробки
  function pvzReceiveGoods(code, pvzId) {
    const clean = String(code || '').trim();
    if (!clean) throw new Error('Отсканируйте штрихкод товара или заказа');
    const db = loadDB();

    const matchedOrder = db.orders.find(
      (o) =>
        o.orderId === clean ||
        o.qrToken === clean ||
        o.items.some((i) => i.barcode === clean)
    );

    if (matchedOrder) {
      matchedOrder.status = 'ready_pvz';
      matchedOrder.pvzId = pvzId;
      matchedOrder.estimatedDeliveryText = 'Принят на ПВЗ, клиент уведомлён';
      db.n8nEvents.unshift({
        type: 'customer_notified_ready_pvz',
        orderId: matchedOrder.orderId,
        pvzId,
        ts: new Date().toISOString(),
      });
      saveDB(db);
      return {
        matchedOrder,
        message: `Заказ ${matchedOrder.orderId} (${matchedOrder.petName}) принят в ПВЗ. Клиенту отправлен QR-код в мессенджер.`,
      };
    }

    const sku = db.catalog.find((s) => s.barcode === clean);
    if (sku) {
      return {
        matchedOrder: null,
        sku,
        message: `Товар «${sku.title}» оприходован на ПВЗ.`,
      };
    }

    throw new Error('Штрихкод не найден в базе 1С (демо-коды: ORD-8120-BR, 4607001234561)');
  }

  // 2. Поиск заказа по QR клиента для выдачи
  function pvzFindOrderByQR(qrOrOrderId) {
    const clean = String(qrOrOrderId || '').trim();
    const db = loadDB();
    const order = db.orders.find((o) => o.qrToken === clean || o.orderId === clean);
    if (!order) throw new Error('Заказ по QR не найден (попробуйте PZ:ORD-7492-MK:8841)');
    const customer = Object.values(db.customers).find((c) => c.customerId === order.customerId);
    return { order, customer };
  }

  // Подтверждение выдачи: фиксация отказов + списание ЮKassa + начисление ПВЗ и сотруднику
  function pvzConfirmIssue(orderId, refusedIndices = [], pvzId, simulateDecline = false) {
    const db = loadDB();
    const order = db.orders.find((o) => o.orderId === orderId);
    if (!order) throw new Error('Заказ не найден');
    const customer = Object.values(db.customers).find((c) => c.customerId === order.customerId);

    let chargedTotal = 0;
    order.items.forEach((item, idx) => {
      item.refused = refusedIndices.includes(idx);
      if (!item.refused) chargedTotal += item.priceRub * item.qty;
    });

    if (chargedTotal > 0 && (simulateDecline || !customer || !customer.boundCard)) {
      order.paymentStatus = 'declined';
      saveDB(db);
      throw new Error('Оплата не прошла (нет привязанной карты или отказ банка). Товар НЕ выдаётся.');
    }

    order.status = chargedTotal > 0 ? 'received' : 'cancelled';
    order.paymentStatus = chargedTotal > 0 ? 'charged' : 'cancelled';
    order.receiptUrl = chargedTotal > 0 ? `https://yookassa.ru/receipt/demo-${order.orderId}` : null;

    if (chargedTotal > 0) {
      if (!db.pvzStats[pvzId]) {
        db.pvzStats[pvzId] = { issuedCount: 0, turnoverRub: 0, pvzEarningsRub: 0, employeeEarningsRub: 0, lookupBonusRub: 0 };
      }
      db.pvzStats[pvzId].issuedCount += 1;
      db.pvzStats[pvzId].turnoverRub += chargedTotal;
      db.pvzStats[pvzId].pvzEarningsRub += Math.round(chargedTotal * (cfg.pvzPayout.pvzSharePercent / 100));
      db.pvzStats[pvzId].employeeEarningsRub += Math.round(chargedTotal * (cfg.pvzPayout.employeeSharePercent / 100));
    }

    saveDB(db);
    return { order, chargedTotal };
  }

  // 3. Оформление возврата
  function pvzProcessReturn({ barcode, reason, isAtInspection }) {
    const db = loadDB();
    const sku = db.catalog.find((s) => s.barcode === String(barcode || '').trim());
    if (!sku) throw new Error('Товар по штрихкоду не найден (попробуйте 4607001234561 или 4607009876116)');

    const isDryOrWetFood = /корм|lamb|sterilised|indoor|рацион/i.test(sku.title);
    if (isDryOrWetFood && !isAtInspection) {
      throw new Error('Корм надлежащего качества возвращается только в момент осмотра при выдаче (правило модели)');
    }

    const taskId = randomId('RET-N8N', 5);
    db.n8nEvents.unshift({
      type: 'warehouse_return_task',
      taskId,
      barcode: sku.barcode,
      title: sku.title,
      reason,
      refundRub: sku.customerPriceRub,
      ts: new Date().toISOString(),
    });
    saveDB(db);
    return { taskId, sku, refundRub: sku.customerPriceRub };
  }

  // 4. Проверка цены конкурента (опция только для партнёрских ПВЗ + доплата оператору)
  function pvzPriceLookup({ barcode, phone, pvzId }) {
    const pvz = cfg.pvzList.find((p) => p.id === pvzId);
    if (pvz && pvz.isOwnStore) {
      throw new Error('На собственных точках проверка цены отключена (доступно только на партнёрских ПВЗ)');
    }
    const normPhone = window.BrandUI.normalizePhoneDigits(phone);
    if (!/^7\d{10}$/.test(normPhone)) {
      throw new Error('Для расчёта цены нужен номер телефона клиента (+7...)');
    }
    const db = loadDB();
    const sku = db.catalog.find((s) => s.barcode === String(barcode || '').trim());
    if (!sku) throw new Error('Товар не найден (демо-штрихкод: 4607001234561 или 4607009876543)');

    const bonus = cfg.pvzPayout.priceLookupOperatorBonusRub || 0;
    if (pvzId) {
      if (!db.pvzStats[pvzId]) {
        db.pvzStats[pvzId] = { issuedCount: 0, turnoverRub: 0, pvzEarningsRub: 0, employeeEarningsRub: 0, lookupBonusRub: 0 };
      }
      db.pvzStats[pvzId].lookupBonusRub = (db.pvzStats[pvzId].lookupBonusRub || 0) + bonus;
      db.pvzStats[pvzId].employeeEarningsRub += bonus;
    }

    db.n8nEvents.unshift({
      type: 'pvz_price_lookup_lead',
      barcode: sku.barcode,
      phone: window.BrandUI.formatRuPhone(normPhone),
      offeredPriceRub: sku.customerPriceRub,
      operatorBonusRub: bonus,
      ts: new Date().toISOString(),
    });
    saveDB(db);
    return { sku, phoneFormatted: window.BrandUI.formatRuPhone(normPhone), bonusRub: bonus };
  }

  return {
    loadDB,
    resetDemoDB,
    getSession,
    logout,
    getCustomerById,
    requestAuthCode,
    verifyAuthCode,
    completeNewCustomerRegistration,
    autoLoginViaEntry,
    updateCustomer,
    updatePet,
    addPet,
    getRecommendationsForPet,
    addItemToAutoOrder,
    updateOrderStatusAction,
    getLoyaltySummary,
    sendChatMessage,
    consultantAction,
    getStaffSession,
    staffLogin,
    staffLogout,
    pvzReceiveGoods,
    pvzFindOrderByQR,
    pvzConfirmIssue,
    pvzProcessReturn,
    pvzPriceLookup,
  };
})();
