/**
 * Адаптер интеграции с Beget n8n (/webhook/zoo-pilot) <-> Mac mini (Ollama + 1C + Telegram).
 * При demoMode = false синхронизирует состояние в реальном времени между всеми устройствами,
 * а также кэширует последний снимок в localStorage для мгновенного рендера.
 */
window.ZooAPI = (function () {
  const DB_KEY = 'prosto_zoo_db_v2';
  const SESSION_KEY = 'prosto_zoo_session_v1';
  const STAFF_SESSION_KEY = 'prosto_zoo_staff_session_v1';

  const cfg = window.APP_CONFIG;
  let lastMeta = { mode: 'local', macBridgeOnline: false, macBridgeLastSeen: null };
  let syncTimer = null;

  function isLive() {
    return !cfg.integrations.demoMode && Boolean(cfg.integrations.livePilotUrl);
  }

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
      customers: {
        '79001112233': {
          customerId: 'cst_9K4M2P7X8Q',
          clientCode: 'ИРК-ПВЗ1-2233A',
          phone: '+7 (900) 111-22-33',
          name: 'Анна Соколова',
          from1C: true,
          lapsed: false,
          spend12mRub: 34200,
          bonusPoints: 480,
          preferredMessenger: 'site', // 'site' | 'max' | 'telegram'
          preferredContactTime: '18:00–20:00',
          favouritePvzId: 'pvz-irk-piskunova',
          backupPvzId: 'pvz-irk-sergeeva',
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
          clientCode: 'АНГ-ПВЗ2-6677A',
          phone: '+7 (900) 555-66-77',
          name: 'Дмитрий Волков',
          from1C: true,
          lapsed: true,
          spend12mRub: 4200,
          bonusPoints: 90,
          preferredMessenger: 'max',
          preferredContactTime: '12:00–14:00',
          favouritePvzId: 'pvz-ang-22',
          backupPvzId: 'pvz-irk-piskunova',
          homeAddress: 'г. Ангарск, 22-й мкр, д. 12',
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
            currentFood: 'ProBalance Gourmet Diet с говядиной и ягненком, 1,8 кг',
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
            currentFood: 'ProBalance Starter / ягнёнок для активных собак',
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
            currentFood: 'ProBalance HAIR&BEAUTY, 400 г',
            notes: 'Малоактивная, склонна к набору веса',
            birthday: '',
            photo: cfg.photos.catStudio,
            daysRemaining: 4,
            autoOrderEnabled: true,
            tags: ['cat', 'sterilised'],
          },
        ],
      },
      pvzList: cfg.pvzList,
      catalog: [
        {
          id: '38 PB 264',
          barcode: '4607001234561',
          species: 'cat',
          title: 'ProBalance Gourmet Diet Корм сухой д/кош. с говядиной и ягненком | 1,8 кг (1С)',
          weight: '1,8 кг',
          customerPriceRub: 777,
          marketplacePriceRub: 785,
          marginPercent: 31,
          reason: 'Реальная позиция 1С (арт. 38 PB 264), бережный рацион',
          photo: cfg.photos.bowlKibble,
          tags: ['sensitive', 'sterilised'],
        },
        {
          id: '40 PB 032',
          barcode: '4607009876543',
          species: 'dog',
          title: 'ProBalance Starter Корм сухой д/щенков и собак | 3 кг (1С)',
          weight: '3 кг',
          customerPriceRub: 806,
          marketplacePriceRub: 814,
          marginPercent: 29,
          reason: 'Реальная позиция 1С (арт. 40 PB 032), без курицы',
          photo: cfg.photos.bowlKibble,
          tags: ['no_chicken', 'active'],
        },
      ],
      orders: [
        {
          orderId: 'ORD-7492-MK',
          qrToken: 'PZ:ORD-7492-MK:8841',
          customerId: 'cst_9K4M2P7X8Q',
          petId: 'ZM-7K4Q-29',
          petName: 'Марсель',
          pvzId: 'pvz-irk-piskunova',
          status: 'ready_pvz',
          createdAt: new Date(now - 3 * 86400000).toISOString(),
          editWindowEndsAt: new Date(now - 2 * 86400000).toISOString(),
          estimatedDeliveryText: 'Уже в пункте выдачи',
          items: [
            { skuId: '38 PB 264', barcode: '4607001234561', title: 'ProBalance Gourmet Diet Корм сухой д/кош., 1,8 кг (1С)', qty: 1, priceRub: 777, isFood: true, refused: false },
            { skuId: '32 PB 654', barcode: '4607001234998', title: 'ProBalance HAIR&BEAUTY Корм сухой д/кошек, 400 гр (1С)', qty: 1, priceRub: 190, isFood: true, refused: false },
          ],
          paymentStatus: 'awaiting_pvz',
          receiptUrl: null,
        },
      ],
      chatThreads: [
        {
          threadId: 'thr_9K4M2P',
          customerId: 'cst_9K4M2P7X8Q',
          phoneMasked: '+7 (900) •••-22-33',
          customerName: 'Анна Соколова',
          channel: 'telegram',
          assignedConsultant: 'Руслина Анисимова',
          status: 'waiting_consultant',
          createdAt: new Date(now - 3 * 60000).toISOString(),
          medicalFlag: false,
          handoverCount: 0,
          messages: [
            { id: 'msg-1', sender: 'customer', text: 'Здравствуйте! У Марселя в последние дни стал хуже аппетит, стоит ли сменить рацион?', ts: new Date(now - 2 * 60000).toISOString() },
          ],
          ollamaDraft: 'Здравствуйте, Анна! По паспорту Марселя (ZM-7K4Q-29) вижу чувствительное пищеварение. При снижении аппетита лучше не менять корм резко — можем записать на бесплатную консультацию ветеринара.',
          approvedExamplesUsed: 2,
        },
      ],
      aiLearningLog: [],
      pvzStats: {
        'pvz-irk-piskunova': { issuedCount: 18, turnoverRub: 32400, pvzEarningsRub: 2430, employeeEarningsRub: 810, lookupBonusRub: 0 },
      },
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
    if (db) {
      localStorage.setItem(DB_KEY, JSON.stringify(db));
    }
  }

  async function callPilot(action, payload = {}) {
    const res = await fetch(cfg.integrations.livePilotUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action, ...payload }),
    });
    const data = await res.json();
    if (!res.ok || !data.ok) {
      throw new Error((data && data.error) || 'Ошибка ответа сервера n8n');
    }
    if (data.mode) {
      lastMeta = {
        mode: data.mode,
        macBridgeOnline: Boolean(data.macBridgeOnline),
        macBridgeLastSeen: data.macBridgeLastSeen || null,
      };
    }
    if (data.db) {
      saveDB(data.db);
    }
    return data;
  }

  async function syncFromServer() {
    if (!isLive()) return loadDB();
    try {
      const res = await fetch(`${cfg.integrations.livePilotUrl}?action=get_state&_t=${Date.now()}`);
      const data = await res.json();
      if (data && data.ok && data.db) {
        lastMeta = {
          mode: data.mode || 'live_beget_n8n',
          macBridgeOnline: Boolean(data.macBridgeOnline),
          macBridgeLastSeen: data.macBridgeLastSeen || null,
        };
        const prev = localStorage.getItem(DB_KEY);
        const next = JSON.stringify(data.db);
        if (prev !== next) {
          localStorage.setItem(DB_KEY, next);
          return { changed: true, db: data.db, meta: lastMeta };
        }
        return { changed: false, db: data.db, meta: lastMeta };
      }
    } catch {
      // Тихо работаем на кэше при временной потере сети
    }
    return { changed: false, db: loadDB(), meta: lastMeta };
  }

  function startLiveSync(onChange) {
    if (syncTimer) clearInterval(syncTimer);
    if (!isLive()) return;
    syncFromServer().then((r) => {
      if (r && r.changed && typeof onChange === 'function') onChange(r);
    });
    // Опрашиваем сервер только пока вкладка видима (экономим запуски n8n на Beget)
    const tick = async () => {
      if (document.visibilityState !== 'visible') return;
      const r = await syncFromServer();
      if (r && r.changed && typeof onChange === 'function') onChange(r);
    };
    syncTimer = setInterval(tick, cfg.integrations.syncIntervalMs || 15000);
    if (!startLiveSync._visBound) {
      startLiveSync._visBound = true;
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') tick();
      });
    }
  }

  function getBridgeStatus() {
    return { isLive: isLive(), ...lastMeta };
  }

  async function resetDemoDB() {
    localStorage.removeItem(SESSION_KEY);
    if (isLive()) {
      const data = await callPilot('reset_demo');
      return data.db;
    }
    const fresh = createInitialDB();
    saveDB(fresh);
    return fresh;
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

  function getCustomerById(customerId) {
    const db = loadDB();
    const customer = Object.values(db.customers || {}).find((c) => c.customerId === customerId);
    if (!customer) return null;
    const pets = (db.petsByCustomer && db.petsByCustomer[customerId]) || [];
    const orders = (db.orders || []).filter((o) => o.customerId === customerId);
    const threads = (db.chatThreads || []).filter((t) => t.customerId === customerId);
    return { customer, pets, orders, threads };
  }

  function getConsultants() {
    return cfg.consultants || [{ id: 'ruslina', name: 'Руслина Анисимова', role: 'Консультант' }];
  }

  function getPvzList() {
    const db = loadDB();
    return Array.isArray(db.pvzList) && db.pvzList.length ? db.pvzList : cfg.pvzList;
  }

  async function requestAuthCode({ phone, channel, consentAccepted }) {
    if (!consentAccepted) throw new Error('Необходимо согласие на обработку номера телефона');
    const norm = window.BrandUI.normalizePhoneDigits(phone);
    if (!/^7\d{10}$/.test(norm)) throw new Error('Введите корректный номер телефона +7');

    if (isLive()) {
      return await callPilot('send_code', { phone, channel, consentAccepted });
    }

    const db = loadDB();
    return { ok: true, channel, existsIn1C: Boolean(db.customers[norm]), demoCodeHint: '1234' };
  }

  async function verifyAuthCode({ phone, code, channel }) {
    const norm = window.BrandUI.normalizePhoneDigits(phone);
    if (String(code).trim().length !== 4) throw new Error('Введите 4-значный код');

    if (isLive()) {
      const res = await callPilot('verify_code', { phone, code, channel });
      if (res.status === 'existing' && res.customer) {
        const sess = setSession(res.customer.customerId, 'browser');
        return { status: 'existing', session: sess, customer: res.customer };
      }
      return { status: 'new_needs_onboarding', phoneNormalized: res.phoneNormalized || norm };
    }

    if (String(code).trim() !== '1234') throw new Error('Неверный код (используйте 1234)');
    const db = loadDB();
    const existing = db.customers[norm];
    if (existing) {
      const sess = setSession(existing.customerId, 'browser');
      return { status: 'existing', session: sess, customer: existing };
    }
    return { status: 'new_needs_onboarding', phoneNormalized: norm };
  }

  async function completeNewCustomerRegistration({ phone, name, species }) {
    if (isLive()) {
      const res = await callPilot('complete_registration', { phone, name, species });
      const sess = setSession(res.customer.customerId, 'browser');
      return { session: sess, customer: res.customer, pet: res.pet, thread: res.thread };
    }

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
      favouritePvzId: '',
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
    const spMap = {
      cat: { label: 'Кошка', photo: cfg.photos.catStudio },
      dog: { label: 'Собака', photo: cfg.photos.dogStudio },
      other: { label: 'Другой питомец', photo: cfg.photos.bowlKibble },
    };
    const sp = spMap[species] || spMap.cat;
    const pet = {
      id: 'ZM-' + randomId('', 4) + '-' + String(Math.floor(10 + Math.random() * 89)),
      name: species === 'cat' ? 'Новый кот' : species === 'dog' ? 'Новая собака' : 'Питомец',
      species: species || 'cat',
      speciesLabel: sp.label,
      breed: 'Уточняется в чате',
      age: 'Не указан',
      weightKg: null,
      currentFood: 'Подбирает консультант',
      notes: 'Заполните детали или расскажите консультанту в чате',
      birthday: '',
      photo: sp.photo,
      daysRemaining: 14,
      autoOrderEnabled: true,
      tags: [species || 'cat'],
    };
    db.customers[norm] = customer;
    db.petsByCustomer[customerId] = [pet];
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
      messages: [{ id: randomId('m', 6), sender: 'ai', text: cfg.integrations.ai.botSelfIntro, ts: nowIso }],
      ollamaDraft: `Здравствуйте, ${cleanName}! Подскажите породу и возраст питомца.`,
      approvedExamplesUsed: 1,
    };
    db.chatThreads.unshift(thread);
    saveDB(db);
    return { session: setSession(customerId, 'browser'), customer, pet, thread };
  }

  function autoLoginViaEntry(entryType) {
    const db = loadDB();
    const demoCustomer = db.customers['79001112233'];
    if (!demoCustomer) return null;
    return setSession(demoCustomer.customerId, entryType);
  }

  async function updateCustomer(customerId, patch) {
    if (isLive()) {
      const res = await callPilot('update_customer', { customerId, patch });
      return res.customer;
    }
    const db = loadDB();
    const entry = Object.entries(db.customers).find(([, c]) => c.customerId === customerId);
    if (!entry) throw new Error('Доступ запрещён');
    db.customers[entry[0]] = { ...entry[1], ...patch };
    saveDB(db);
    return db.customers[entry[0]];
  }

  async function updatePet(customerId, petId, patch) {
    if (isLive()) {
      const res = await callPilot('update_pet', { customerId, petId, patch });
      return res.pet;
    }
    const db = loadDB();
    const pets = db.petsByCustomer[customerId];
    if (!pets) throw new Error('Доступ запрещён');
    const idx = pets.findIndex((p) => p.id === petId);
    if (idx === -1) throw new Error('Питомец не найден');
    pets[idx] = { ...pets[idx], ...patch };
    saveDB(db);
    return pets[idx];
  }

  async function addPet(customerId, petData) {
    if (isLive()) {
      const res = await callPilot('add_pet', { customerId, petData });
      return res.pet;
    }
    const db = loadDB();
    const sp = petData.species || 'cat';
    const pet = {
      id: 'ZM-' + randomId('', 4) + '-' + String(Math.floor(10 + Math.random() * 89)),
      name: String(petData.name || 'Питомец').trim(),
      species: sp,
      speciesLabel: sp === 'cat' ? 'Кошка' : sp === 'dog' ? 'Собака' : 'Другой питомец',
      breed: petData.breed || 'Не указана',
      age: petData.age || 'Не указан',
      weightKg: petData.weightKg ? Number(petData.weightKg) : null,
      currentFood: petData.currentFood || 'Подбирает консультант',
      notes: petData.notes || '',
      birthday: petData.birthday || '',
      photo: sp === 'dog' ? cfg.photos.dogStudio : sp === 'cat' ? cfg.photos.catStudio : cfg.photos.bowlKibble,
      daysRemaining: 14,
      autoOrderEnabled: true,
      tags: [sp],
    };
    db.petsByCustomer[customerId].push(pet);
    saveDB(db);
    return pet;
  }

  function getRecommendationsForPet(customerId, petId) {
    const db = loadDB();
    const pets = (db.petsByCustomer && db.petsByCustomer[customerId]) || [];
    const pet = pets.find((p) => p.id === petId);
    if (!pet) return [];
    const hasNoChicken = (pet.tags || []).includes('no_chicken') || /куриц/i.test(pet.notes || '');
    return (db.catalog || []).filter((sku) => {
      if (sku.species !== pet.species) return false;
      if (hasNoChicken && /chicken|куриц/i.test(sku.title)) return false;
      return true;
    });
  }

  async function addItemToAutoOrder(customerId, petId, skuId, sharedPetIds = null) {
    if (isLive()) {
      const res = await callPilot('add_to_order', { customerId, petId, skuId, sharedPetIds });
      return res.order;
    }
    const db = loadDB();
    const pets = db.petsByCustomer[customerId] || [];
    const pet = pets.find((p) => p.id === petId);
    const sku = db.catalog.find((s) => s.id === skuId);
    const customer = Object.values(db.customers).find((c) => c.customerId === customerId);
    if (!pet || !sku || !customer) throw new Error('Не найдено');
    const oid = 'ORD-' + Math.floor(1000 + Math.random() * 8999) + '-NW';
    const order = {
      orderId: oid,
      qrToken: `PZ:${oid}:${Math.floor(1000 + Math.random() * 8999)}`,
      customerId,
      petId,
      petName: pet.name,
      pvzId: customer.favouritePvzId || getPvzList()[0].id,
      status: 'auto_created',
      createdAt: new Date().toISOString(),
      editWindowEndsAt: new Date(Date.now() + 24 * 3600000).toISOString(),
      estimatedDeliveryText: 'Доставка в ПВЗ через 3–5 дней',
      items: [{ skuId: sku.id, barcode: sku.barcode, title: sku.title, qty: 1, priceRub: sku.customerPriceRub, isFood: true, refused: false }],
      paymentStatus: 'awaiting_pvz',
      receiptUrl: null,
    };
    db.orders.unshift(order);
    saveDB(db);
    return order;
  }

  async function updateOrderStatusAction(customerId, orderId, action, payload = {}) {
    if (isLive()) {
      const res = await callPilot('order_action', { customerId, orderId, act: action, payload });
      return res.order;
    }
    const db = loadDB();
    const order = db.orders.find((o) => o.orderId === orderId && o.customerId === customerId);
    if (!order) throw new Error('Заказ не найден');
    if (action === 'cancel') order.status = 'cancelled';
    else if (action === 'reschedule') order.estimatedDeliveryText = 'Перенесён: ' + (payload.dateLabel || 'через 7 дней');
    else if (action === 'demo_set_status') order.status = payload.status;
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

  async function sendChatMessage({ customerId, phone, channel = 'site', text }) {
    const cleanText = String(text || '').trim();
    if (!cleanText) throw new Error('Введите сообщение');
    if (isLive()) {
      const res = await callPilot('chat_send', { customerId, phone, channel, text: cleanText });
      return res.thread;
    }
    const db = loadDB();
    const nowIso = new Date().toISOString();
    let thread = db.chatThreads.find((t) => customerId && t.customerId === customerId);
    if (!thread) {
      thread = {
        threadId: randomId('thr', 6),
        customerId,
        customerName: 'Гость',
        channel,
        assignedConsultant: 'Мария К.',
        status: 'waiting_consultant',
        createdAt: nowIso,
        medicalFlag: false,
        handoverCount: 0,
        messages: [{ id: randomId('m', 6), sender: 'customer', text: cleanText, ts: nowIso }],
        ollamaDraft: 'Готовлю черновик...',
        approvedExamplesUsed: 1,
      };
      db.chatThreads.unshift(thread);
    } else {
      thread.messages.push({ id: randomId('m', 6), sender: 'customer', text: cleanText, ts: nowIso });
    }
    saveDB(db);
    return thread;
  }

  async function consultantAction(threadId, action, payload = {}) {
    if (isLive()) {
      const res = await callPilot('consultant_action', { threadId, act: action, ...payload });
      return res.thread;
    }
    const db = loadDB();
    const thread = db.chatThreads.find((t) => t.threadId === threadId);
    if (!thread) throw new Error('Диалог не найден');
    if (action === 'send_draft') {
      thread.messages.push({ id: randomId('m', 6), sender: 'consultant', text: thread.ollamaDraft, ts: new Date().toISOString() });
      thread.status = 'answered';
    }
    saveDB(db);
    return thread;
  }

  function getStaffSession() {
    try {
      const raw = localStorage.getItem(STAFF_SESSION_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  function staffLogin({ staffName, staffPhone, pin, pvzId }) {
    const cleanPhone = String(staffPhone || '').trim();
    if (!window.BrandUI.isValidRuPhone(cleanPhone)) {
      throw new Error('Введите личный рабочий телефон оператора (+7...)');
    }
    if (!String(pin || '').trim()) throw new Error('Введите PIN сотрудника');
    const pvzList = getPvzList();
    const sess = {
      staffId: 'EMP-' + Math.floor(100 + Math.random() * 899),
      staffName: String(staffName || 'Оператор ПВЗ').trim(),
      staffPhone: window.BrandUI.formatRuPhone(cleanPhone),
      pvzId: pvzId || pvzList[0].id,
      loggedInAt: new Date().toISOString(),
    };
    localStorage.setItem(STAFF_SESSION_KEY, JSON.stringify(sess));
    return sess;
  }

  function staffLogout() {
    localStorage.removeItem(STAFF_SESSION_KEY);
  }

  async function pvzReceiveGoods(code, pvzId, hasDiscrepancy = false, discrepancyNote = '') {
    const clean = String(code || '').trim();
    if (!clean) throw new Error('Отсканируйте штрихкод товара, заказа или места');
    if (isLive()) {
      return await callPilot('pvz_receive', { code: clean, pvzId, hasDiscrepancy, discrepancyNote });
    }
    throw new Error('Оффлайн-демо');
  }

  function pvzFindOrderByQR(qrOrOrderIdOrDigits) {
    const clean = String(qrOrOrderIdOrDigits || '').trim();
    const db = loadDB();
    const orders = db.orders || [];
    const customers = Object.values(db.customers || {});

    // Поиск по точному QR / ID заказа, либо по коду клиента, либо по последним 4 цифрам телефона
    let order = orders.find((o) => o.qrToken === clean || o.orderId === clean);
    if (!order && /^\d{4}$/.test(clean)) {
      const matchedCustomer = customers.find((c) => String(c.phone || '').replace(/\D/g, '').endsWith(clean));
      if (matchedCustomer) {
        order = orders.find((o) => o.customerId === matchedCustomer.customerId && o.status === 'ready_pvz')
          || orders.find((o) => o.customerId === matchedCustomer.customerId);
      }
    }
    if (!order) {
      const matchedByCode = customers.find((c) => c.clientCode && c.clientCode.toUpperCase() === clean.toUpperCase());
      if (matchedByCode) {
        order = orders.find((o) => o.customerId === matchedByCode.customerId && o.status === 'ready_pvz')
          || orders.find((o) => o.customerId === matchedByCode.customerId);
      }
    }
    if (!order) throw new Error('Заказ не найден (попробуйте QR PZ:ORD-7492-MK:8841 или 4 цифры 2233)');
    const customer = customers.find((c) => c.customerId === order.customerId);
    return { order, customer };
  }

  async function pvzConfirmIssue(orderId, refusedIndices = [], pvzId, simulateDecline = false, idempotencyKey = '') {
    if (isLive()) {
      return await callPilot('pvz_issue', { orderId, refusedIndices, pvzId, simulateDecline, idempotencyKey });
    }
    const db = loadDB();
    const order = db.orders.find((o) => o.orderId === orderId);
    if (!order) throw new Error('Заказ не найден');
    order.status = 'received';
    saveDB(db);
    return { order, chargedTotal: 0 };
  }

  async function pvzProcessReturn({ barcode, reason, isAtInspection }) {
    if (isLive()) {
      return await callPilot('pvz_return', { barcode, reason, isAtInspection });
    }
    throw new Error('Оффлайн-демо');
  }

  async function pvzPriceLookup({ barcode, phone, pvzId }) {
    if (isLive()) {
      return await callPilot('pvz_price_lookup', { barcode, phone, pvzId });
    }
    throw new Error('Оффлайн-демо');
  }

  return {
    loadDB,
    resetDemoDB,
    syncFromServer,
    startLiveSync,
    getBridgeStatus,
    getPvzList,
    getConsultants,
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
