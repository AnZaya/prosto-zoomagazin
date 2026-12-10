/**
 * просто зоомагазин.рф — логика публичной страницы и личного кабинета покупателя.
 */
(function () {
  const cfg = window.APP_CONFIG;
  const UI = window.BrandUI;
  const API = window.ZooAPI;

  let activeTab = 'pet';
  let activePetId = null;
  let chatVerifiedGuestPhone = null;

  const els = {
    logoLink: document.getElementById('brand-logo-link'),
    headerActions: document.getElementById('header-actions'),
    publicView: document.getElementById('public-view'),
    cabinetView: document.getElementById('cabinet-view'),
    heroPhoneForm: document.getElementById('hero-phone-form'),
    heroPhoneInput: document.getElementById('hero-phone-input'),
    heroConsentCheck: document.getElementById('hero-consent-check'),
    modalBackdrop: document.getElementById('modal-backdrop'),
    modalPanel: document.getElementById('modal-panel'),
    chatFab: document.getElementById('chat-fab'),
    chatDrawer: document.getElementById('chat-drawer'),
    chatClose: document.getElementById('chat-close'),
    chatMessages: document.getElementById('chat-messages'),
    chatFoot: document.getElementById('chat-foot'),
  };

  function initStaticMedia() {
    document.getElementById('hero-src-desktop').srcset = cfg.photos.heroDesktop;
    document.getElementById('hero-img-mobile').src = cfg.photos.heroMobile;
    document.getElementById('demo-passport-photo').src = cfg.photos.catStudio;
    document.getElementById('pain-img-1').src = cfg.photos.painEmptyBowl;
    document.getElementById('pain-img-2').src = cfg.photos.painReadingLabel;
    document.getElementById('pain-img-3').src = cfg.photos.painHeavyBags;
    document.getElementById('demo-bowl-until').textContent = 'хватит до ' + UI.formatFutureDateRu(6);
  }

  function renderHeader(session) {
    els.logoLink.innerHTML = UI.renderLogoHTML(true);
    const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
    const themeIcon = isDark
      ? '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.93 4.93l1.41 1.41m11.32 11.32 1.41 1.41M2 12h2m16 0h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>'
      : '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M21 12.79A9 9 0 1 1 11.21 3a7 7 0 0 0 9.79 9.79Z"/></svg>';

    if (!session) {
      els.headerActions.innerHTML = `
        <button type="button" class="icon-btn" id="theme-toggle-btn" aria-label="Переключить тему">${themeIcon}</button>
        <button type="button" class="btn btn-outline btn-sm" id="header-login-btn">Личный кабинет</button>
      `;
      document.getElementById('header-login-btn').addEventListener('click', () => openAuthModal(''));
    } else {
      els.headerActions.innerHTML = `
        <button type="button" class="icon-btn" id="theme-toggle-btn" aria-label="Переключить тему">${themeIcon}</button>
        <button type="button" class="btn btn-primary btn-sm" id="header-consultant-btn">Консультант</button>
        <button type="button" class="btn btn-ghost btn-sm" id="header-logout-btn">Выйти</button>
      `;
      document.getElementById('header-consultant-btn').addEventListener('click', openConsultantModal);
      document.getElementById('header-logout-btn').addEventListener('click', () => {
        API.logout();
        activePetId = null;
        UI.toast('Вы вышли из кабинета');
        renderApp();
      });
    }

    document.getElementById('theme-toggle-btn').addEventListener('click', () => {
      UI.toggleTheme();
      renderHeader(API.getSession());
    });
  }

  // ==================== МОДАЛЬНЫЕ ОКНА ====================
  function openModal(html) {
    els.modalPanel.innerHTML = html;
    els.modalBackdrop.hidden = false;
    const closeBtn = els.modalPanel.querySelector('[data-close-modal]');
    if (closeBtn) closeBtn.addEventListener('click', closeModal);
  }

  function closeModal() {
    els.modalBackdrop.hidden = true;
    els.modalPanel.innerHTML = '';
  }

  els.modalBackdrop.addEventListener('click', (e) => {
    if (e.target === els.modalBackdrop) closeModal();
  });

  // ==================== АВТОРИЗАЦИЯ ПО ТЕЛЕФОНУ ====================
  function openAuthModal(prefillPhone = '', skipToChannel = false) {
    let phoneValue = prefillPhone || '';
    let selectedChannel = 'telegram';

    function renderStepPhone() {
      openModal(`
        <div class="modal-header">
          <div>
            <h2 id="modal-title" class="h-display" style="font-size:28px;">Вход в кабинет</h2>
            <p class="spec-label" style="margin-top:4px;">По номеру телефона — без паролей и запоминания логина</p>
          </div>
          <button type="button" class="modal-close" data-close-modal aria-label="Закрыть">✕</button>
        </div>

        <form id="auth-step-phone" style="display:flex;flex-direction:column;gap:14px;">
          <div class="field">
            <label class="field-label" for="modal-phone-input">Номер телефона</label>
            <input id="modal-phone-input" class="input" type="tel" inputmode="tel" placeholder="+7 (___) ___-__-__" value="${UI.escapeHtml(phoneValue)}" />
          </div>

          <div style="display:flex;flex-wrap:wrap;gap:6px;">
            <button type="button" class="btn btn-ghost btn-sm" data-fill-phone="+7 (900) 111-22-33">Демо 1С: Анна</button>
            <button type="button" class="btn btn-ghost btn-sm" data-fill-phone="+7 (914) 777-88-99">Демо: Новый клиент</button>
          </div>

          <label class="checkbox-row">
            <input type="checkbox" id="modal-consent-check" ${phoneValue ? 'checked' : ''} />
            <span>Согласен на обработку номера телефона и персональных данных (версия ${cfg.legal.consentTextVersion}, 152-ФЗ)</span>
          </label>

          <button type="submit" class="btn btn-primary btn-lg">Выбрать способ получения кода</button>
        </form>
      `);

      const input = document.getElementById('modal-phone-input');
      UI.bindPhoneInput(input);
      els.modalPanel.querySelectorAll('[data-fill-phone]').forEach((btn) => {
        btn.addEventListener('click', () => {
          input.value = btn.dataset.fillPhone;
          document.getElementById('modal-consent-check').checked = true;
        });
      });

      document.getElementById('auth-step-phone').addEventListener('submit', (e) => {
        e.preventDefault();
        phoneValue = input.value;
        const consent = document.getElementById('modal-consent-check').checked;
        if (!UI.isValidRuPhone(phoneValue)) {
          UI.toast('Введите корректный номер телефона +7', 'danger');
          return;
        }
        if (!consent) {
          UI.toast('Отметьте согласие на обработку номера телефона', 'danger');
          return;
        }
        renderStepChannel();
      });
    }

    function renderStepChannel() {
      openModal(`
        <div class="modal-header">
          <div>
            <h2 id="modal-title" class="h-display" style="font-size:26px;">Куда отправить код?</h2>
            <p class="spec-label" style="margin-top:4px;">${UI.escapeHtml(phoneValue)}</p>
          </div>
          <button type="button" class="modal-close" data-close-modal aria-label="Закрыть">✕</button>
        </div>

        <div style="display:flex;flex-direction:column;gap:16px;">
          <div class="channel-grid" role="group" aria-label="Канал получения кода">
            <button type="button" class="channel-pill" data-ch="telegram" aria-pressed="${selectedChannel === 'telegram'}">Telegram</button>
            <button type="button" class="channel-pill" data-ch="max" aria-pressed="${selectedChannel === 'max'}">Max</button>
            <button type="button" class="channel-pill" data-ch="sms" aria-pressed="${selectedChannel === 'sms'}">SMS (резерв)</button>
          </div>

          <button type="button" class="btn btn-primary btn-lg" id="send-code-btn">Отправить 4-значный код</button>
          <button type="button" class="btn btn-ghost btn-sm" id="back-to-phone">Изменить номер</button>
        </div>
      `);

      els.modalPanel.querySelectorAll('.channel-pill').forEach((btn) => {
        btn.addEventListener('click', () => {
          selectedChannel = btn.dataset.ch;
          els.modalPanel.querySelectorAll('.channel-pill').forEach((b) => b.setAttribute('aria-pressed', b === btn));
        });
      });
      document.getElementById('back-to-phone').addEventListener('click', renderStepPhone);
      document.getElementById('send-code-btn').addEventListener('click', async () => {
        try {
          const res = await API.requestAuthCode({ phone: phoneValue, channel: selectedChannel, consentAccepted: true });
          renderStepOTP(res.demoCodeHint);
        } catch (err) {
          UI.toast(err.message, 'danger');
        }
      });
    }

    function renderStepOTP(demoHint) {
      const chName = selectedChannel === 'telegram' ? 'Telegram' : selectedChannel === 'max' ? 'Max' : 'SMS';
      openModal(`
        <div class="modal-header">
          <div>
            <h2 id="modal-title" class="h-display" style="font-size:26px;">Введите код из ${chName}</h2>
            <p class="spec-label" style="margin-top:4px;">Отправили на ${UI.escapeHtml(phoneValue)} (демо-код: ${demoHint})</p>
          </div>
          <button type="button" class="modal-close" data-close-modal aria-label="Закрыть">✕</button>
        </div>

        <form id="auth-step-otp" style="display:flex;flex-direction:column;gap:14px;">
          <div class="field">
            <label class="field-label" for="otp-input">4-значный код</label>
            <input id="otp-input" class="input" type="text" inputmode="numeric" maxlength="4" placeholder="1234" style="font-size:24px;letter-spacing:0.3em;text-align:center;" />
          </div>
          <button type="submit" class="btn btn-primary btn-lg">Подтвердить</button>
          <button type="button" class="btn btn-ghost btn-sm" id="back-to-ch">Выбрать другой канал</button>
        </form>
      `);
      document.getElementById('otp-input').focus();
      document.getElementById('back-to-ch').addEventListener('click', renderStepChannel);
      document.getElementById('auth-step-otp').addEventListener('submit', async (e) => {
        e.preventDefault();
        try {
          const code = document.getElementById('otp-input').value;
          const res = await API.verifyAuthCode({ phone: phoneValue, code, channel: selectedChannel });
          if (res.status === 'existing') {
            closeModal();
            UI.toast(`С возвращением, ${res.customer.name.split(' ')[0]}!`, 'success');
            renderApp();
          } else {
            renderStepNewCustomer();
          }
        } catch (err) {
          UI.toast(err.message, 'danger');
        }
      });
    }

    function renderStepNewCustomer() {
      let species = 'cat';
      openModal(`
        <div class="modal-header">
          <div>
            <h2 id="modal-title" class="h-display" style="font-size:26px;">Почти готово</h2>
            <p class="spec-label" style="margin-top:4px;">Пункт выдачи можно выбрать позже — сначала откроем кабинет</p>
          </div>
          <button type="button" class="modal-close" data-close-modal aria-label="Закрыть">✕</button>
        </div>

        <form id="auth-step-new" style="display:flex;flex-direction:column;gap:16px;">
          <div class="field">
            <label class="field-label" for="new-name-input">Как вас зовут?</label>
            <input id="new-name-input" class="input" type="text" placeholder="Например, Ольга" required />
          </div>

          <div class="field">
            <span class="field-label">Кто у вас живёт?</span>
            <div class="channel-grid">
              <button type="button" class="channel-pill" data-sp="cat" aria-pressed="true">Кошка</button>
              <button type="button" class="channel-pill" data-sp="dog" aria-pressed="false">Собака</button>
              <button type="button" class="channel-pill" data-sp="other" aria-pressed="false">Другой</button>
            </div>
          </div>

          <p class="spec-label" style="margin:0;">
            При создании кабинета фиксируется согласие на персональные данные (${cfg.legal.consentTextVersion}) и работу автозаказа (его можно отключить в один клик).
          </p>

          <button type="submit" class="btn btn-primary btn-lg">Открыть кабинет и чат</button>
        </form>
      `);

      els.modalPanel.querySelectorAll('[data-sp]').forEach((btn) => {
        btn.addEventListener('click', () => {
          species = btn.dataset.sp;
          els.modalPanel.querySelectorAll('[data-sp]').forEach((b) => b.setAttribute('aria-pressed', b === btn));
        });
      });

      document.getElementById('auth-step-new').addEventListener('submit', async (e) => {
        e.preventDefault();
        try {
          const name = document.getElementById('new-name-input').value;
          await API.completeNewCustomerRegistration({ phone: phoneValue, name, species });
          closeModal();
          UI.toast('Кабинет создан! Консультант уже подключается к чату', 'success');
          renderApp();
          openChatDrawer();
        } catch (err) {
          UI.toast(err.message, 'danger');
        }
      });
    }

    if (skipToChannel && UI.isValidRuPhone(phoneValue)) {
      renderStepChannel();
    } else {
      renderStepPhone();
    }
  }

  // ==================== КАБИНЕТ ПОКУПАТЕЛЯ ====================
  function renderCabinet(session) {
    const data = API.getCustomerById(session.customerId);
    if (!data) {
      API.logout();
      renderApp();
      return;
    }

    const { customer, pets, orders } = data;
    if (!activePetId || !pets.some((p) => p.id === activePetId)) {
      activePetId = pets[0] ? pets[0].id : null;
    }

    const entryMap = {
      browser: 'Веб-кабинет',
      telegram: 'Telegram Mini App (бесшовный вход)',
      max: 'Max Bridge Mini App (бесшовный вход)',
      magic: 'Вход по одноразовой ссылке из бота',
    };
    const bridge = API.getBridgeStatus();
    const bridgeTag = bridge.isLive
      ? (bridge.macBridgeOnline ? ' · Beget + Mac mini (1С + Ollama)' : ' · Beget n8n')
      : '';
    document.getElementById('cabinet-entry-badge').textContent = (entryMap[session.entryPoint] || 'Личный кабинет') + bridgeTag;
    document.getElementById('cabinet-greeting').textContent = `Здравствуйте, ${customer.name.split(' ')[0]}`;

    renderPetTab(customer, pets);
    renderOrdersTab(customer, orders);
    renderSelectionTab(customer, pets);
    switchTab(activeTab);
  }

  function switchTab(tabName) {
    activeTab = tabName;
    document.querySelectorAll('.tab-btn').forEach((btn) => {
      btn.setAttribute('aria-selected', btn.dataset.tab === tabName ? 'true' : 'false');
    });
    document.getElementById('tab-panel-pet').hidden = tabName !== 'pet';
    document.getElementById('tab-panel-orders').hidden = tabName !== 'orders';
    document.getElementById('tab-panel-selection').hidden = tabName !== 'selection';
  }

  function renderPetTab(customer, pets) {
    const panel = document.getElementById('tab-panel-pet');
    const selectedPet = pets.find((p) => p.id === activePetId) || pets[0];
    const loyalty = API.getLoyaltySummary(customer);
    const pvz = API.getPvzList().find((p) => p.id === customer.favouritePvzId);

    const chipsHTML = pets
      .map(
        (p) => `
      <button type="button" class="pet-chip" data-select-pet="${p.id}" aria-pressed="${p.id === selectedPet?.id}">
        <img src="${UI.escapeHtml(p.photo)}" alt="${UI.escapeHtml(p.name)}" />
        <span>${UI.escapeHtml(p.name)}</span>
      </button>
    `
      )
      .join('');

    const petCardHTML = selectedPet
      ? `
      <article class="card passport-card">
        <div class="paw-ring passport-ring-decor" aria-hidden="true"></div>
        <div class="passport-top">
          <button type="button" class="pet-avatar-btn" id="pet-photo-trigger" aria-label="Загрузить новое фото питомца">
            <div class="pet-avatar-wrap">
              <img src="${UI.escapeHtml(selectedPet.photo)}" alt="${UI.escapeHtml(selectedPet.name)}" />
            </div>
            <span class="pet-avatar-badge" aria-hidden="true">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/>
                <circle cx="12" cy="13" r="4"/>
              </svg>
            </span>
          </button>
          <input type="file" id="pet-photo-file" accept="image/*" hidden />

          <div style="flex:1;min-width:180px;">
            <div class="pet-id-tag">ID ${UI.escapeHtml(selectedPet.id)}${customer.clientCode ? ' · код ' + UI.escapeHtml(customer.clientCode) : ''}</div>
            <h2 class="pet-name">${UI.escapeHtml(selectedPet.name)}</h2>
            <div class="pet-subtitle">
              ${UI.escapeHtml(selectedPet.breed)} · ${UI.escapeHtml(selectedPet.age)}${selectedPet.weightKg ? ' · ' + selectedPet.weightKg + ' кг' : ''}
            </div>
          </div>

          <span class="auto-stamp ${selectedPet.autoOrderEnabled ? '' : 'auto-stamp--off'}">
            ${selectedPet.autoOrderEnabled ? 'автозаказ включён' : 'автозаказ на паузе'}
          </span>
        </div>

        <div class="passport-specs">
          <div class="spec-item spec-item--full">
            <span class="spec-label">Текущий корм</span>
            <span class="spec-val">${UI.escapeHtml(selectedPet.currentFood)}</span>
          </div>
          <div class="spec-item spec-item--full">
            <span class="spec-label">Особенности, привычки и здоровье</span>
            <span class="spec-val">${UI.escapeHtml(selectedPet.notes || 'Пока не указаны')}</span>
          </div>
          <div class="spec-item">
            <span class="spec-label">Пункт выдачи</span>
            <span class="spec-val">${pvz ? UI.escapeHtml(pvz.title) : 'Выберите в настройках'}</span>
          </div>
          <div class="spec-item">
            <span class="spec-label">День рождения</span>
            <span class="spec-val">${selectedPet.birthday || 'Не указан'}</span>
          </div>
        </div>

        <div class="bowl-meter">
          <div class="bowl-icon-ring" aria-hidden="true">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
              <path d="M4 11h16l-1.5 6.5a2 2 0 0 1-2 1.5h-9a2 2 0 0 1-2-1.5L4 11Z" />
              <path d="M7 11c1-2.5 3-3.5 5-3.5s4 1 5 3.5" />
            </svg>
          </div>
          <div style="flex:1;">
            <div style="display:flex;justify-content:space-between;gap:8px;font-size:13.5px;font-weight:600;">
              <span>Осталось примерно на ${selectedPet.daysRemaining} дн.</span>
              <span style="color:var(--text-muted);">хватит до ${UI.formatFutureDateRu(selectedPet.daysRemaining)}</span>
            </div>
            <div class="bowl-bar-track">
              <div class="bowl-bar-fill" style="width:${Math.min(100, Math.max(8, Math.round((selectedPet.daysRemaining / 30) * 100)))}%;"></div>
            </div>
            <div class="spec-label" style="margin-top:6px;">Запас в миске увеличивается после фактического выкупа и выдачи в ПВЗ</div>
          </div>
        </div>

        <div class="switch-row">
          <div>
            <div style="font-weight:600;font-size:14.5px;">Автозаказ корма</div>
            <div class="spec-label">Система сама сформирует заказ и привезёт в ПВЗ за 3–5 дней до окончания пакета</div>
          </div>
          <label class="switch" aria-label="Переключить автозаказ">
            <input type="checkbox" id="toggle-auto-order" ${selectedPet.autoOrderEnabled ? 'checked' : ''} />
            <span class="switch-slider"></span>
          </label>
        </div>

        <div style="display:flex;flex-wrap:wrap;gap:10px;margin-top:8px;">
          <button type="button" class="btn btn-outline btn-sm" id="edit-pet-btn">Редактировать паспорт</button>
          <button type="button" class="btn btn-ghost btn-sm" id="goto-selection-btn">Открыть подборку для ${UI.escapeHtml(selectedPet.name)}</button>
        </div>
      </article>
    `
      : '';

    const loyaltyHTML = `
      <aside style="display:flex;flex-direction:column;gap:20px;">
        <article class="card loyalty-card">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;">
            <div>
              <div class="spec-label">Уровень привилегий</div>
              <h3 class="h-display" style="font-size:28px;margin-top:2px;">${UI.escapeHtml(loyalty.current.name)}</h3>
            </div>
            <span class="loyalty-badge">${customer.bonusPoints || 0} бонусов</span>
          </div>

          <div>
            <div style="display:flex;justify-content:space-between;font-size:12.5px;color:var(--text-secondary);margin-bottom:6px;">
              <span>Заказы за 12 мес.: ${UI.formatRub(loyalty.spend)}</span>
              <span>${loyalty.next ? 'До «' + loyalty.next.name + '»: ' + UI.formatRub(Math.max(0, loyalty.next.minSpend12mRub - loyalty.spend)) : 'Максимальный уровень'}</span>
            </div>
            <div class="bowl-bar-track">
              <div class="bowl-bar-fill" style="width:${loyalty.progressPercent}%;"></div>
            </div>
          </div>

          <ul class="loyalty-benefits">
            ${loyalty.current.benefits.map((b) => `<li>${UI.escapeHtml(b)}</li>`).join('')}
          </ul>
        </article>

        <article class="card" style="padding:22px 24px;display:flex;flex-direction:column;gap:12px;">
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <span style="font-weight:600;font-size:15px;">Способ оплаты и ПВЗ</span>
            <button type="button" class="btn btn-ghost btn-sm" id="quick-settings-btn">Настроить</button>
          </div>
          <div class="spec-label">
            Карта: ${customer.boundCard ? UI.escapeHtml(customer.boundCard.brand + ' ' + customer.boundCard.masked) : 'не привязана (нужна для списания на ПВЗ)'}
          </div>
          <div class="spec-label">
            Основной ПВЗ: ${pvz ? UI.escapeHtml(pvz.title) : 'не выбран'}
          </div>
        </article>
      </aside>
    `;

    panel.innerHTML = `
      <div class="pet-chips">
        ${chipsHTML}
        <button type="button" class="btn btn-outline btn-sm" id="add-pet-btn">+ Добавить питомца</button>
      </div>
      <div class="cabinet-grid">
        ${petCardHTML}
        ${loyaltyHTML}
      </div>
    `;

    panel.querySelectorAll('[data-select-pet]').forEach((btn) => {
      btn.addEventListener('click', () => {
        activePetId = btn.dataset.selectPet;
        renderCabinet(API.getSession());
      });
    });

    document.getElementById('add-pet-btn').addEventListener('click', () => openAddPetModal(customer.customerId));
    document.getElementById('quick-settings-btn').addEventListener('click', () => openProfileSettingsModal(customer));

    if (selectedPet) {
      document.getElementById('toggle-auto-order').addEventListener('change', async (e) => {
        try {
          await API.updatePet(customer.customerId, selectedPet.id, { autoOrderEnabled: e.target.checked });
          UI.toast(e.target.checked ? 'Автозаказ включён' : 'Автозаказ поставлен на паузу');
          renderCabinet(API.getSession());
        } catch (err) {
          UI.toast(err.message, 'danger');
        }
      });

      const fileInput = document.getElementById('pet-photo-file');
      document.getElementById('pet-photo-trigger').addEventListener('click', () => fileInput.click());
      fileInput.addEventListener('change', async () => {
        const file = fileInput.files && fileInput.files[0];
        if (!file) return;
        try {
          const compressed256 = await UI.cropAndCompressPetPhoto(file, 256);
          await API.updatePet(customer.customerId, selectedPet.id, { photo: compressed256 });
          UI.toast('Фото обрезано до 256×256 px и сохранено', 'success');
          renderCabinet(API.getSession());
        } catch (err) {
          UI.toast(err.message, 'danger');
        }
      });

      document.getElementById('edit-pet-btn').addEventListener('click', () => openEditPetModal(customer.customerId, selectedPet));
      document.getElementById('goto-selection-btn').addEventListener('click', () => switchTab('selection'));
    }
  }

  function renderOrdersTab(customer, orders) {
    const panel = document.getElementById('tab-panel-orders');
    if (!orders.length) {
      panel.innerHTML = `
        <div class="card" style="padding:36px;text-align:center;">
          <h3 class="h-display" style="font-size:26px;">Пока нет активных заказов</h3>
          <p class="section-lead" style="margin-top:8px;">Как только автозаказ сформируется или консультант соберёт подборку, заказ появится здесь.</p>
        </div>
      `;
      return;
    }

    const stepOrder = ['auto_created', 'packed', 'ready_pvz', 'received'];

    panel.innerHTML = `
      <div style="display:flex;flex-direction:column;gap:20px;">
        ${orders
          .map((ord) => {
            const pvzList = API.getPvzList();
            const pvz = pvzList.find((p) => p.id === ord.pvzId) || pvzList[0];
            const totalRub = ord.items.reduce((s, i) => s + (i.refused ? 0 : i.priceRub * i.qty), 0);
            const activeIdx = stepOrder.indexOf(ord.status);
            const isCancelled = ord.status === 'cancelled';

            const statusTitles = {
              auto_created: 'Автозаказ сформирован',
              packed: 'Собран',
              ready_pvz: `Корм для питомца (${ord.petName}) ждёт вас в пункте выдачи`,
              received: 'Получен',
              cancelled: 'Отменён',
            };

            const stepperHTML = isCancelled
              ? `<div style="padding:10px 14px;border-radius:10px;background:var(--color-danger-bg);color:var(--color-danger);font-weight:600;font-size:13.5px;">Заказ отменён</div>`
              : `
                <div class="status-stepper" aria-label="Статус заказа">
                  ${[
                    { k: 'auto_created', l: 'Автозаказ сформирован' },
                    { k: 'packed', l: 'Собран' },
                    { k: 'ready_pvz', l: 'Ждёт в ПВЗ' },
                    { k: 'received', l: 'Получен' },
                  ]
                    .map((st, idx) => {
                      const cls =
                        idx < activeIdx
                          ? 'status-step status-step--done'
                          : idx === activeIdx
                          ? 'status-step status-step--active'
                          : 'status-step';
                      return `<div class="${cls}"><div class="status-bar"></div><div class="status-label">${st.l}</div></div>`;
                    })
                    .join('')}
                </div>
              `;

            const qrSection =
              ord.status === 'ready_pvz'
                ? `
                <div class="qr-box">
                  <div class="qr-frame">${window.QRCodeSVG.render(ord.qrToken, { size: 176 })}</div>
                  <div>
                    <div style="font-weight:700;font-size:15px;">Покажите QR оператору ПВЗ</div>
                    <div class="spec-label">Код: <strong>${UI.escapeHtml(ord.qrToken)}</strong> · ${UI.escapeHtml(pvz.title)}</div>
                    <div class="spec-label" style="margin-top:2px;">Срок хранения: ${cfg.autoOrder.pvzStorageDays || 14} дней · частичный выкуп разрешён (пропуском не считается)</div>
                  </div>
                  <div style="display:flex;flex-wrap:wrap;gap:8px;justify-content:center;">
                    <button type="button" class="btn btn-primary btn-sm" data-open-qr="${ord.orderId}">Открыть крупный QR</button>
                    <button type="button" class="btn btn-outline btn-sm" data-copy-qr="${UI.escapeHtml(ord.qrToken)}">Скопировать код для ПВЗ</button>
                  </div>
                </div>
              `
                : '';

            const edit24hHTML =
              ord.status === 'auto_created'
                ? `
                <div style="padding:14px 16px;border-radius:12px;background:var(--color-warning-bg);display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px;">
                  <div>
                    <div style="font-weight:600;font-size:13.5px;">Окно изменения — 24 часа после формирования</div>
                    <div class="spec-label">Напоминание отправляется за день до сборки. Срок доставки: 3–5 дней.</div>
                  </div>
                  <div style="display:flex;gap:8px;flex-wrap:wrap;">
                    <button type="button" class="btn btn-outline btn-sm" data-ord-action="reschedule" data-ord-id="${ord.orderId}">Перенести дату</button>
                    <button type="button" class="btn btn-ghost btn-sm" data-ord-action="cancel" data-ord-id="${ord.orderId}">Отменить</button>
                  </div>
                </div>
              `
                : '';

            return `
              <article class="card order-card">
                <div style="display:flex;flex-wrap:wrap;justify-content:space-between;gap:12px;align-items:flex-start;">
                  <div>
                    <div class="spec-label">Заказ ${UI.escapeHtml(ord.orderId)} · для ${UI.escapeHtml(ord.petName)}</div>
                    <h3 class="h-display" style="font-size:24px;margin-top:4px;">${UI.escapeHtml(statusTitles[ord.status] || ord.status)}</h3>
                    <div class="spec-label" style="margin-top:2px;">${UI.escapeHtml(ord.estimatedDeliveryText)} · ${UI.escapeHtml(pvz.title)}</div>
                  </div>
                  <div style="text-align:right;">
                    <div class="sku-price">${UI.formatRub(totalRub)}</div>
                    <div class="spec-label">${ord.paymentStatus === 'charged' ? 'Оплачен через ЮKassa' : 'Списание только на ПВЗ'}</div>
                  </div>
                </div>

                ${stepperHTML}
                ${edit24hHTML}
                ${qrSection}

                <div style="border-top:1px solid var(--border-hairline);padding-top:14px;display:flex;flex-direction:column;gap:8px;">
                  ${ord.items
                    .map(
                      (item) => `
                    <div style="display:flex;justify-content:space-between;gap:12px;font-size:14px;${item.refused ? 'text-decoration:line-through;opacity:0.5;' : ''}">
                      <span>${UI.escapeHtml(item.title)} × ${item.qty}</span>
                      <span style="font-weight:600;white-space:nowrap;">${UI.formatRub(item.priceRub * item.qty)}</span>
                    </div>
                  `
                    )
                    .join('')}
                </div>

                <div style="border-top:1px solid var(--border-hairline);padding-top:12px;display:flex;flex-wrap:wrap;gap:6px;align-items:center;">
                  <span class="spec-label" style="margin-right:4px;">Демо-статус:</span>
                  <button type="button" class="btn btn-ghost btn-sm" data-demo-status="auto_created" data-ord-id="${ord.orderId}">Сформирован</button>
                  <button type="button" class="btn btn-ghost btn-sm" data-demo-status="packed" data-ord-id="${ord.orderId}">Собран</button>
                  <button type="button" class="btn btn-ghost btn-sm" data-demo-status="ready_pvz" data-ord-id="${ord.orderId}">В ПВЗ (с QR)</button>
                </div>
              </article>
            `;
          })
          .join('')}
      </div>
    `;

    panel.querySelectorAll('[data-open-qr]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const ord = orders.find((o) => o.orderId === btn.dataset.openQr);
        if (!ord) return;
        openModal(`
          <div class="modal-header">
            <div>
              <h2 id="modal-title" class="h-display" style="font-size:26px;">QR для получения заказа</h2>
              <p class="spec-label">${UI.escapeHtml(ord.orderId)} · покажите оператору ПВЗ</p>
            </div>
            <button type="button" class="modal-close" data-close-modal aria-label="Закрыть">✕</button>
          </div>
          <div style="display:flex;flex-direction:column;align-items:center;gap:16px;padding:12px 0;">
            <div class="qr-frame">${window.QRCodeSVG.render(ord.qrToken, { size: 260 })}</div>
            <div style="font-weight:700;font-size:16px;">${UI.escapeHtml(ord.qrToken)}</div>
            <p class="spec-label" style="text-align:center;margin:0;">
              На выдаче можно осмотреть упаковку и отказаться от части заказа — ЮKassa спишет деньги только за то, что вы заберёте.
            </p>
          </div>
        `);
      });
    });

    panel.querySelectorAll('[data-copy-qr]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        try {
          await navigator.clipboard.writeText(btn.dataset.copyQr);
          UI.toast('Код скопирован: ' + btn.dataset.copyQr, 'success');
        } catch {
          UI.toast('Код для ПВЗ: ' + btn.dataset.copyQr);
        }
      });
    });

    panel.querySelectorAll('[data-ord-action]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const ordId = btn.dataset.ordId;
        const action = btn.dataset.ordAction;
        try {
          if (action === 'cancel') {
            await API.updateOrderStatusAction(customer.customerId, ordId, 'cancel');
            UI.toast('Заказ отменён');
          } else {
            await API.updateOrderStatusAction(customer.customerId, ordId, 'reschedule', {
              dateLabel: UI.formatFutureDateRu(7),
            });
            UI.toast('Дата доставки перенесена на неделю');
          }
          renderCabinet(API.getSession());
        } catch (err) {
          UI.toast(err.message, 'danger');
        }
      });
    });

    panel.querySelectorAll('[data-demo-status]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        try {
          await API.updateOrderStatusAction(customer.customerId, btn.dataset.ordId, 'demo_set_status', {
            status: btn.dataset.demoStatus,
          });
          renderCabinet(API.getSession());
        } catch (err) {
          UI.toast(err.message, 'danger');
        }
      });
    });
  }

  function renderSelectionTab(customer, pets) {
    const panel = document.getElementById('tab-panel-selection');
    const selectedPet = pets.find((p) => p.id === activePetId) || pets[0];
    if (!selectedPet) {
      panel.innerHTML = '';
      return;
    }
    const items = API.getRecommendationsForPet(customer.customerId, selectedPet.id);
    const hasMultiplePets = pets.length > 1;

    panel.innerHTML = `
      <div style="margin-bottom:20px;display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:12px;">
        <div>
          <h2 class="h-display" style="font-size:28px;">Подборка для: ${UI.escapeHtml(selectedPet.name)}</h2>
          <p class="spec-label" style="margin-top:4px;">Сухие корма и подходящие позиции из 1С. Полный доступ к истории и автозаказу сохраняется всегда.</p>
        </div>
        ${
          hasMultiplePets
            ? `<label class="checkbox-row" style="font-size:13px;">
                 <input type="checkbox" id="shared-pet-toggle" />
                 <span>Общий корм для нескольких питомцев (${pets.map((p) => UI.escapeHtml(p.name)).join(' + ')})</span>
               </label>`
            : ''
        }
      </div>

      <div class="recs-grid">
        ${items
          .map(
            (sku) => `
          <article class="card sku-card">
            <img src="${UI.escapeHtml(sku.photo)}" alt="${UI.escapeHtml(sku.title)}" class="sku-card__img" />
            <div class="sku-card__body">
              <div class="spec-label">${UI.escapeHtml(sku.weight)} · персональная цена</div>
              <h3 style="margin:0;font-size:17px;font-weight:600;">${UI.escapeHtml(sku.title)}</h3>
              <p class="spec-label" style="margin:0;line-height:1.45;">${UI.escapeHtml(sku.reason)}</p>
              <div style="margin-top:auto;padding-top:10px;display:flex;align-items:center;justify-content:space-between;gap:12px;">
                <span class="sku-price">${UI.formatRub(sku.customerPriceRub)}</span>
                <button type="button" class="btn btn-primary btn-sm" data-add-sku="${sku.id}">В автозаказ</button>
              </div>
            </div>
          </article>
        `
          )
          .join('')}
      </div>
    `;

    panel.querySelectorAll('[data-add-sku]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        try {
          const shareToggle = document.getElementById('shared-pet-toggle');
          const sharedPetIds = shareToggle && shareToggle.checked ? pets.map((p) => p.id) : null;
          await API.addItemToAutoOrder(customer.customerId, selectedPet.id, btn.dataset.addSku, sharedPetIds);
          UI.toast(
            sharedPetIds ? `Добавлено в общий автозаказ (${pets.length} пит.)` : `Добавлено в автозаказ для ${selectedPet.name}`,
            'success'
          );
          renderCabinet(API.getSession());
        } catch (err) {
          UI.toast(err.message, 'danger');
        }
      });
    });
  }

  // ==================== МОДАЛКИ КАБИНЕТА ====================
  function openEditPetModal(customerId, pet) {
    openModal(`
      <div class="modal-header">
        <h2 id="modal-title" class="h-display" style="font-size:26px;">Паспорт: ${UI.escapeHtml(pet.name)}</h2>
        <button type="button" class="modal-close" data-close-modal aria-label="Закрыть">✕</button>
      </div>
      <form id="edit-pet-form" style="display:flex;flex-direction:column;gap:14px;">
        <div class="field">
          <label class="field-label">Кличка</label>
          <input class="input" name="name" value="${UI.escapeHtml(pet.name)}" required />
        </div>
        <div class="field">
          <label class="field-label">Порода</label>
          <input class="input" name="breed" value="${UI.escapeHtml(pet.breed)}" />
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
          <div class="field">
            <label class="field-label">Возраст</label>
            <input class="input" name="age" value="${UI.escapeHtml(pet.age)}" />
          </div>
          <div class="field">
            <label class="field-label">Вес (кг)</label>
            <input class="input" name="weightKg" type="number" step="0.1" value="${pet.weightKg || ''}" />
          </div>
        </div>
        <div class="field">
          <label class="field-label">Текущий корм</label>
          <input class="input" name="currentFood" value="${UI.escapeHtml(pet.currentFood)}" />
        </div>
        <div class="field">
          <label class="field-label">Особенности, привычки, заболевания</label>
          <textarea class="textarea" name="notes">${UI.escapeHtml(pet.notes || '')}</textarea>
        </div>
        <div class="field">
          <label class="field-label">День рождения питомца (необязательно)</label>
          <input class="input" name="birthday" type="date" value="${UI.escapeHtml(pet.birthday || '')}" />
        </div>
        <button type="submit" class="btn btn-primary btn-lg">Сохранить изменения</button>
      </form>
    `);

    document.getElementById('edit-pet-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        const fd = new FormData(e.target);
        await API.updatePet(customerId, pet.id, {
          name: fd.get('name'),
          breed: fd.get('breed'),
          age: fd.get('age'),
          weightKg: fd.get('weightKg') ? Number(fd.get('weightKg')) : null,
          currentFood: fd.get('currentFood'),
          notes: fd.get('notes'),
          birthday: fd.get('birthday'),
        });
        closeModal();
        UI.toast('Паспорт питомца обновлён', 'success');
        renderCabinet(API.getSession());
      } catch (err) {
        UI.toast(err.message, 'danger');
      }
    });
  }

  function openAddPetModal(customerId) {
    let species = 'cat';
    openModal(`
      <div class="modal-header">
        <h2 id="modal-title" class="h-display" style="font-size:26px;">Новый питомец</h2>
        <button type="button" class="modal-close" data-close-modal aria-label="Закрыть">✕</button>
      </div>
      <form id="add-pet-form" style="display:flex;flex-direction:column;gap:14px;">
        <div class="field">
          <span class="field-label">Вид</span>
          <div class="channel-grid">
            <button type="button" class="channel-pill" data-sp="cat" aria-pressed="true">Кошка</button>
            <button type="button" class="channel-pill" data-sp="dog" aria-pressed="false">Собака</button>
            <button type="button" class="channel-pill" data-sp="other" aria-pressed="false">Другой</button>
          </div>
        </div>
        <div class="field">
          <label class="field-label">Кличка</label>
          <input class="input" name="name" placeholder="Например, Луна" required />
        </div>
        <div class="field">
          <label class="field-label">Порода и особенности</label>
          <input class="input" name="notes" placeholder="Порода, возраст или аллергии" />
        </div>
        <button type="submit" class="btn btn-primary btn-lg">Добавить в кабинет</button>
      </form>
    `);
    els.modalPanel.querySelectorAll('[data-sp]').forEach((btn) => {
      btn.addEventListener('click', () => {
        species = btn.dataset.sp;
        els.modalPanel.querySelectorAll('[data-sp]').forEach((b) => b.setAttribute('aria-pressed', b === btn));
      });
    });
    document.getElementById('add-pet-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        const fd = new FormData(e.target);
        const pet = await API.addPet(customerId, {
          species,
          name: fd.get('name'),
          notes: fd.get('notes'),
        });
        activePetId = pet.id;
        closeModal();
        UI.toast('Питомец добавлен', 'success');
        renderCabinet(API.getSession());
      } catch (err) {
        UI.toast(err.message, 'danger');
      }
    });
  }

  function openProfileSettingsModal(customer) {
    const pvzOptions = (selected) =>
      `<option value="">Выберите пункт выдачи</option>` +
      API.getPvzList()
        .map(
          (p) =>
            `<option value="${p.id}" ${selected === p.id ? 'selected' : ''}>${UI.escapeHtml(p.title)} (${UI.escapeHtml(p.address)})</option>`
        )
        .join('');

    openModal(`
      <div class="modal-header">
        <div>
          <h2 id="modal-title" class="h-display" style="font-size:26px;">Профиль, ПВЗ и оплата</h2>
          <p class="spec-label">Телефон ${UI.escapeHtml(customer.phone)}</p>
        </div>
        <button type="button" class="modal-close" data-close-modal aria-label="Закрыть">✕</button>
      </div>

      <form id="settings-form" style="display:flex;flex-direction:column;gap:14px;">
        <div class="field">
          <label class="field-label">Основной пункт выдачи (требует подтверждения в боте в проде)</label>
          <select class="select" name="favouritePvzId">${pvzOptions(customer.favouritePvzId)}</select>
        </div>
        <div class="field">
          <label class="field-label">Запасной пункт выдачи</label>
          <select class="select" name="backupPvzId">${pvzOptions(customer.backupPvzId)}</select>
        </div>
        <div class="field">
          <label class="field-label">Домашний адрес (до дома)</label>
          <input class="input" name="homeAddress" value="${UI.escapeHtml(customer.homeAddress || '')}" placeholder="Город, улица, дом" />
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
          <div class="field">
            <label class="field-label">Квартира (необязательно)</label>
            <input class="input" name="homeApartment" value="${UI.escapeHtml(customer.homeApartment || '')}" />
          </div>
          <div class="field">
            <label class="field-label">Удобное время связи</label>
            <input class="input" name="preferredContactTime" value="${UI.escapeHtml(customer.preferredContactTime || '')}" placeholder="18:00–20:00" />
          </div>
        </div>
        <div class="field">
          <label class="field-label">Рабочий адрес (необязательно)</label>
          <input class="input" name="workAddress" value="${UI.escapeHtml(customer.workAddress || '')}" />
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
          <div class="field">
            <label class="field-label">Где удобнее общаться и получать уведомления</label>
            <select class="select" name="preferredMessenger">
              <option value="site" ${customer.preferredMessenger === 'site' ? 'selected' : ''}>На сайте / веб-приложении на телефоне</option>
              <option value="max" ${customer.preferredMessenger === 'max' ? 'selected' : ''}>Мессенджер MAX</option>
              <option value="telegram" ${customer.preferredMessenger === 'telegram' ? 'selected' : ''}>Telegram</option>
            </select>
          </div>
          <div class="field">
            <label class="field-label">День рождения</label>
            <input class="input" type="date" name="ownerBirthday" value="${UI.escapeHtml(customer.ownerBirthday || '')}" />
          </div>
        </div>

        <div style="padding:14px;border-radius:12px;background:var(--bg-subtle);border:1px solid var(--border-hairline);display:flex;justify-content:space-between;align-items:center;gap:12px;">
          <div>
            <div style="font-weight:600;font-size:13.5px;">Привязанная карта (ЮKassa)</div>
            <div class="spec-label">${customer.boundCard ? UI.escapeHtml(customer.boundCard.brand + ' ' + customer.boundCard.masked) : 'Списание 1 ₽ с моментальным возвратом'}</div>
          </div>
          <button type="button" class="btn btn-outline btn-sm" id="bind-card-btn">${customer.boundCard ? 'Сменить карту' : 'Привязать (1 ₽)'}</button>
        </div>

        <button type="submit" class="btn btn-primary btn-lg">Сохранить настройки</button>
      </form>
    `);

    document.getElementById('bind-card-btn').addEventListener('click', async () => {
      try {
        await API.updateCustomer(customer.customerId, {
          boundCard: { masked: '•••• 9104', brand: 'МИР', verifiedAt: new Date().toISOString() },
        });
        UI.toast('Подтверждено через бота: списан и возвращён 1 ₽, карта МИР •••• 9104 привязана', 'success');
        closeModal();
        renderCabinet(API.getSession());
      } catch (err) {
        UI.toast(err.message, 'danger');
      }
    });

    document.getElementById('settings-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        const fd = new FormData(e.target);
        await API.updateCustomer(customer.customerId, {
          favouritePvzId: fd.get('favouritePvzId'),
          backupPvzId: fd.get('backupPvzId'),
          homeAddress: fd.get('homeAddress'),
          homeApartment: fd.get('homeApartment'),
          preferredContactTime: fd.get('preferredContactTime'),
          workAddress: fd.get('workAddress'),
          preferredMessenger: fd.get('preferredMessenger'),
          ownerBirthday: fd.get('ownerBirthday'),
        });
        closeModal();
        UI.toast('Настройки профиля сохранены (смена ПВЗ подтверждается в боте)', 'success');
        renderCabinet(API.getSession());
      } catch (err) {
        UI.toast(err.message, 'danger');
      }
    });
  }

  function openConsultantModal() {
    const sess = API.getSession();
    const data = sess && API.getCustomerById(sess.customerId);
    const pref = (data && data.customer && data.customer.preferredMessenger) || 'site';

    openModal(`
      <div class="modal-header">
        <div>
          <h2 id="modal-title" class="h-display" style="font-size:26px;">Общайтесь там, где удобно</h2>
          <p class="spec-label">Единая история диалога в веб-приложении, MAX и Telegram (08:00–22:00)</p>
        </div>
        <button type="button" class="modal-close" data-close-modal aria-label="Закрыть">✕</button>
      </div>
      <div style="display:flex;flex-direction:column;gap:12px;">
        <button type="button" class="btn ${pref === 'site' ? 'btn-primary' : 'btn-outline'} btn-lg" id="open-site-chat-now">
          Чат прямо здесь (веб-приложение)
        </button>
        <a href="${cfg.brand.supportMaxUrl}" target="_blank" rel="noopener" class="btn ${pref === 'max' ? 'btn-primary' : 'btn-outline'} btn-lg">
          Перейти в MAX
        </a>
        <a href="${cfg.brand.supportTelegramUrl}" target="_blank" rel="noopener" class="btn ${pref === 'telegram' ? 'btn-primary' : 'btn-outline'} btn-lg">
          Перейти в Telegram
        </a>
        <p class="spec-label" style="margin:4px 0 0;line-height:1.45;">
          Совет: на телефоне можно добавить сайт «просто зоомагазин.рф» иконкой на главный экран — он работает как лёгкое приложение без установки.
        </p>
      </div>
    `);
    document.getElementById('open-site-chat-now').addEventListener('click', () => {
      closeModal();
      openChatDrawer();
    });
  }

  // ==================== ВИДЖЕТ ЧАТА ====================
  function openChatDrawer() {
    els.chatDrawer.hidden = false;
    els.chatFab.setAttribute('aria-expanded', 'true');
    renderChatDrawer();
  }

  function closeChatDrawer() {
    els.chatDrawer.hidden = true;
    els.chatFab.setAttribute('aria-expanded', 'false');
  }

  function renderChatDrawer() {
    const session = API.getSession();
    const db = API.loadDB();
    let thread = null;

    if (session) {
      thread = db.chatThreads.find((t) => t.customerId === session.customerId);
    } else if (chatVerifiedGuestPhone) {
      const norm = UI.normalizePhoneDigits(chatVerifiedGuestPhone);
      thread = db.chatThreads.find((t) => t.phoneKey === norm);
    }

    if (!thread) {
      els.chatMessages.innerHTML = `
        <div class="chat-bubble chat-bubble--ai">
          <div class="chat-bubble__meta">Помощник</div>
          ${UI.escapeHtml(cfg.integrations.ai.botSelfIntro)}
        </div>
      `;
    } else {
      els.chatMessages.innerHTML = thread.messages
        .map((m) => {
          const roleLabel =
            m.sender === 'customer'
              ? 'Вы'
              : m.sender === 'consultant'
              ? 'Консультант'
              : m.sender === 'system'
              ? 'Система'
              : 'ИИ-помощник';
          const cls = m.sender === 'customer' ? 'chat-bubble--customer' : 'chat-bubble--ai';
          return `
            <div class="chat-bubble ${cls}">
              <div class="chat-bubble__meta">${roleLabel}</div>
              ${UI.escapeHtml(m.text)}
            </div>
          `;
        })
        .join('');
      els.chatMessages.scrollTop = els.chatMessages.scrollHeight;
    }

    if (!session && !chatVerifiedGuestPhone) {
      els.chatFoot.innerHTML = `
        <form id="guest-chat-form" style="display:flex;flex-direction:column;gap:8px;">
          <input id="guest-chat-phone" class="input" type="tel" placeholder="+7 (___) ___-__-__" style="min-height:42px;" required />
          <label class="checkbox-row" style="font-size:12px;">
            <input type="checkbox" id="guest-chat-consent" required />
            <span>Согласен на обработку телефона (152-ФЗ)</span>
          </label>
          <div style="display:flex;gap:8px;align-items:center;">
            <input id="guest-chat-captcha" class="input" type="text" inputmode="numeric" placeholder="Антиспам: 3 + 4 = ?" style="min-height:40px;font-size:13px;" required />
          </div>
          <textarea id="guest-chat-msg" class="textarea" style="min-height:64px;" placeholder="Напишите ваш вопрос..." required></textarea>
          <button type="submit" class="btn btn-primary btn-sm">Отправить сообщение</button>
        </form>
      `;
      UI.bindPhoneInput(document.getElementById('guest-chat-phone'));
      document.getElementById('guest-chat-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const ph = document.getElementById('guest-chat-phone').value;
        const cap = document.getElementById('guest-chat-captcha').value.trim();
        const txt = document.getElementById('guest-chat-msg').value;
        if (!UI.isValidRuPhone(ph)) {
          UI.toast('Укажите корректный телефон +7', 'danger');
          return;
        }
        if (cap !== '7') {
          UI.toast('Неверный ответ на антиспам-проверку', 'danger');
          return;
        }
        try {
          chatVerifiedGuestPhone = ph;
          await API.sendChatMessage({ phone: ph, channel: 'site', text: txt });
          renderChatDrawer();
        } catch (err) {
          UI.toast(err.message, 'danger');
        }
      });
    } else {
      els.chatFoot.innerHTML = `
        <form id="auth-chat-form" style="display:flex;gap:8px;">
          <input id="auth-chat-input" class="input" type="text" placeholder="Сообщение консультанту..." style="min-height:42px;flex:1;" required />
          <button type="submit" class="btn btn-primary btn-sm">Отпр.</button>
        </form>
      `;
      document.getElementById('auth-chat-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const input = document.getElementById('auth-chat-input');
        try {
          await API.sendChatMessage({
            customerId: session ? session.customerId : null,
            phone: chatVerifiedGuestPhone,
            channel: 'site',
            text: input.value,
          });
          input.value = '';
          renderChatDrawer();
        } catch (err) {
          UI.toast(err.message, 'danger');
        }
      });
    }
  }

  // ==================== ЮРИДИЧЕСКИЕ МОДАЛКИ ====================
  function openLegalModal(type) {
    const map = {
      privacy: {
        title: 'Политика конфиденциальности (152-ФЗ)',
        body: `${cfg.legal.storageNote} Номер телефона, имя и профиль питомца используются только для подбора рациона, уведомлений о заказах и выдачи на ПВЗ. Согласие фиксируется с датой и версией текста (${cfg.legal.consentTextVersion}).`,
      },
      returns: {
        title: 'Условия возврата',
        body: 'Корм и пищевые рационы надлежащего качества проверяются и могут быть возвращены или исключены из чека непосредственно в момент осмотра при получении в ПВЗ. Непродовольственные товары можно вернуть после получения в стандартные сроки.',
      },
      company: {
        title: 'Реквизиты компании',
        body: `${cfg.legal.companyName}\nИНН: ${cfg.legal.inn}\nОГРНИП: ${cfg.legal.ogrnip}\nАдрес: ${cfg.legal.legalAddress}\nПочта: ${cfg.legal.email}\nТелефон: ${cfg.legal.phone}`,
      },
    };
    const item = map[type];
    if (!item) return;
    openModal(`
      <div class="modal-header">
        <h2 id="modal-title" class="h-display" style="font-size:24px;">${UI.escapeHtml(item.title)}</h2>
        <button type="button" class="modal-close" data-close-modal aria-label="Закрыть">✕</button>
      </div>
      <p style="white-space:pre-line;font-size:14px;color:var(--text-secondary);margin:0;">${UI.escapeHtml(item.body)}</p>
    `);
  }

  // ==================== ГЛАВНЫЙ РЕНДЕР И ТОЧКИ ВХОДА ====================
  function handleEntryPointsFromEnv() {
    const params = new URLSearchParams(window.location.search);
    const entry = params.get('entry');
    const magic = params.get('magic');

    const hasTgWebApp = Boolean(window.Telegram && window.Telegram.WebApp && window.Telegram.WebApp.initData);
    const hasMaxBridge = Boolean(window.MaxBridge && window.MaxBridge.initData);

    if (entry === 'telegram' || hasTgWebApp) {
      API.autoLoginViaEntry('telegram');
      history.replaceState({}, '', window.location.pathname);
    } else if (entry === 'max' || hasMaxBridge) {
      API.autoLoginViaEntry('max');
      history.replaceState({}, '', window.location.pathname);
    } else if (magic) {
      API.autoLoginViaEntry('magic');
      history.replaceState({}, '', window.location.pathname);
    }
  }

  function renderApp() {
    const session = API.getSession();
    renderHeader(session);
    if (session) {
      els.publicView.hidden = true;
      els.cabinetView.hidden = false;
      renderCabinet(session);
    } else {
      els.publicView.hidden = false;
      els.cabinetView.hidden = true;
    }
    if (!els.chatDrawer.hidden) renderChatDrawer();
  }

  function init() {
    UI.initTheme();
    initStaticMedia();
    handleEntryPointsFromEnv();
    UI.bindPhoneInput(els.heroPhoneInput);

    els.heroPhoneForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const phone = els.heroPhoneInput.value;
      const consent = els.heroConsentCheck.checked;
      if (!UI.isValidRuPhone(phone)) {
        UI.toast('Введите корректный номер телефона +7', 'danger');
        els.heroPhoneInput.focus();
        return;
      }
      if (!consent) {
        UI.toast('Отметьте согласие на обработку номера телефона', 'danger');
        els.heroConsentCheck.focus();
        return;
      }
      openAuthModal(phone, true);
    });

    document.getElementById('cta-open-login').addEventListener('click', () => openAuthModal(''));
    document.getElementById('open-profile-settings').addEventListener('click', () => {
      const sess = API.getSession();
      const data = sess && API.getCustomerById(sess.customerId);
      if (data) openProfileSettingsModal(data.customer);
    });

    document.querySelectorAll('.tab-btn').forEach((btn) => {
      btn.addEventListener('click', () => switchTab(btn.dataset.tab));
    });

    els.chatFab.addEventListener('click', () => {
      if (els.chatDrawer.hidden) openChatDrawer();
      else closeChatDrawer();
    });
    els.chatClose.addEventListener('click', closeChatDrawer);

    document.querySelectorAll('[data-legal]').forEach((btn) => {
      btn.addEventListener('click', () => openLegalModal(btn.dataset.legal));
    });

    document.querySelectorAll('[data-demo-entry]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const mode = btn.dataset.demoEntry;
        if (mode === 'reset') {
          await API.resetDemoDB();
          chatVerifiedGuestPhone = null;
          UI.toast('База пилота сброшена в исходное состояние');
        } else {
          API.autoLoginViaEntry(mode);
          UI.toast(`Выполнен бесшовный вход (${mode})`, 'success');
        }
        renderApp();
      });
    });

    // Живая синхронизация между вкладками и через Beget n8n между устройствами
    window.addEventListener('storage', () => renderApp());
    API.startLiveSync(() => renderApp());

    renderApp();
  }

  init();
})();
