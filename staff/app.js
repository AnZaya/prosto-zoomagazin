/**
 * petstore.ru — портал оператора ПВЗ.
 * Крупные кнопки, высокий контраст, сканер штрихкодов как клавиатура (автофокус).
 */
(function () {
  const cfg = window.APP_CONFIG;
  const UI = window.BrandUI;
  const API = window.ZooAPI;

  let activeMode = 'issue'; // receive | issue | return | price | earnings
  let loadedIssueOrder = null;
  let refusedIndices = [];
  let lastResultMessage = null;

  const loginView = document.getElementById('staff-login-view');
  const workView = document.getElementById('staff-work-view');
  const headerRight = document.getElementById('staff-header-right');

  function renderHeader(staffSess) {
    const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
    const themeLabel = isDark ? 'Светлая тема' : 'Тёмная тема';
    const pvz = staffSess ? API.getPvzList().find((p) => p.id === staffSess.pvzId) : null;

    headerRight.innerHTML = `
      <a href="../customer/index.html" class="btn btn-ghost btn-sm">Сайт покупателя</a>
      <button type="button" class="btn btn-outline btn-sm" id="staff-theme-btn">${themeLabel}</button>
      ${
        staffSess
          ? `<span class="spec-label" style="font-weight:600;">${UI.escapeHtml(staffSess.staffName)} (${UI.escapeHtml(staffSess.staffPhone || '')}) · ${pvz ? UI.escapeHtml(pvz.title) : ''}</span>
             <button type="button" class="btn btn-ghost btn-sm" id="staff-logout-btn">Выйти</button>`
          : ''
      }
    `;

    document.getElementById('staff-theme-btn').addEventListener('click', () => {
      UI.toggleTheme();
      renderHeader(API.getStaffSession());
    });

    const outBtn = document.getElementById('staff-logout-btn');
    if (outBtn) {
      outBtn.addEventListener('click', () => {
        API.staffLogout();
        render();
      });
    }
  }

  function renderLogin() {
    loginView.hidden = false;
    workView.hidden = true;
    loginView.innerHTML = `
      <form class="card staff-login-card" id="staff-login-form">
        <div>
          <h1 class="h-display" style="font-size:32px;">Именной вход оператора ПВЗ</h1>
          <p class="spec-label" style="margin-top:4px;">Оператор видит только свой ПВЗ и свои начисления</p>
        </div>
        <div class="field">
          <label class="field-label" for="staff-pvz">Ваш пункт выдачи</label>
          <select id="staff-pvz" class="select">
            ${API.getPvzList().map((p) => `<option value="${p.id}">${UI.escapeHtml(p.title)}</option>`).join('')}
          </select>
        </div>
        <div class="field">
          <label class="field-label" for="staff-phone">Личный рабочий телефон (+7)</label>
          <input id="staff-phone" class="input" type="tel" value="+7 (900) 222-33-44" required />
        </div>
        <div class="field">
          <label class="field-label" for="staff-name">Имя оператора</label>
          <input id="staff-name" class="input" type="text" value="Елена С." required />
        </div>
        <div class="field">
          <label class="field-label" for="staff-pin">PIN-код сотрудника</label>
          <input id="staff-pin" class="input" type="password" inputmode="numeric" value="1234" required />
        </div>
        <button type="submit" class="btn btn-primary big-action-btn">Открыть смену</button>
      </form>
    `;

    UI.bindPhoneInput(document.getElementById('staff-phone'));
    document.getElementById('staff-login-form').addEventListener('submit', (e) => {
      e.preventDefault();
      try {
        API.staffLogin({
          pvzId: document.getElementById('staff-pvz').value,
          staffPhone: document.getElementById('staff-phone').value,
          staffName: document.getElementById('staff-name').value,
          pin: document.getElementById('staff-pin').value,
        });
        render();
      } catch (err) {
        UI.toast(err.message, 'danger');
      }
    });
  }

  function focusPrimaryScanner() {
    const el = document.querySelector('[data-always-focus="true"]');
    if (el) el.focus();
  }

  function renderWork(staffSess) {
    loginView.hidden = true;
    workView.hidden = false;

    const modes = [
      { id: 'receive', title: 'Приёмка товара', sub: 'Скан штрихкода / коробки' },
      { id: 'issue', title: 'Выдача заказа', sub: 'Скан QR покупателя' },
      { id: 'return', title: 'Возврат', sub: 'Скан товара и причина' },
      { id: 'price', title: 'Узнать цену', sub: 'Штрихкод + телефон' },
      { id: 'earnings', title: 'Мой заработок', sub: 'Доля ПВЗ и сотрудника' },
    ];

    workView.innerHTML = `
      <div class="pvz-nav-grid" role="group" aria-label="Операции ПВЗ">
        ${modes
          .map(
            (m) => `
          <button type="button" class="pvz-mode-btn" data-mode="${m.id}" aria-pressed="${activeMode === m.id}">
            <span>${m.title}</span>
            <span class="pvz-mode-btn__sub">${m.sub}</span>
          </button>
        `
          )
          .join('')}
      </div>
      <div id="pvz-mode-stage"></div>
    `;

    workView.querySelectorAll('[data-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeMode = btn.dataset.mode;
        lastResultMessage = null;
        renderModeStage(staffSess);
      });
    });

    renderModeStage(staffSess);
  }

  function renderModeStage(staffSess) {
    workView.querySelectorAll('[data-mode]').forEach((btn) => {
      btn.setAttribute('aria-pressed', btn.dataset.mode === activeMode ? 'true' : 'false');
    });
    const stage = document.getElementById('pvz-mode-stage');

    if (activeMode === 'receive') {
      stage.innerHTML = `
        <div class="card scanner-card">
          <h2 class="h-display" style="font-size:30px;">Именная приёмка мест на ПВЗ</h2>
          <p class="spec-label" style="margin:0;">Отсканируйте этикетку места, код заказа или штрихкод — клиенту уйдёт уведомление только после подтверждения.</p>
          <form id="receive-form" style="display:flex;flex-direction:column;gap:14px;">
            <input id="receive-scan-input" class="scanner-input" data-always-focus="true" type="text" placeholder="Ожидание сканера (код заказа, места или штрихкод)..." autocomplete="off" />
            <div class="demo-scan-strip">
              <span class="spec-label">Демо-скан:</span>
              <button type="button" class="btn btn-outline btn-sm" data-quick-fill="ORD-8120-BR">Заказ ORD-8120-BR</button>
              <button type="button" class="btn btn-outline btn-sm" data-quick-fill="4607001234561">Штрихкод 4607001234561</button>
            </div>
            <label class="checkbox-row">
              <input type="checkbox" id="receive-discrepancy-check" />
              <span>Зафиксировать расхождение при приёмке (недостача мест или повреждение)</span>
            </label>
            <input id="receive-discrepancy-note" class="input" type="text" placeholder="Комментарий расхождения (необязательно)" hidden />
            <button type="submit" class="btn btn-primary big-action-btn">Подтвердить приёмку</button>
          </form>
          ${lastResultMessage ? `<div style="padding:16px;border-radius:12px;background:var(--color-success-bg);color:var(--color-success);font-weight:600;">${UI.escapeHtml(lastResultMessage)}</div>` : ''}
        </div>
      `;
      bindQuickFill('receive-scan-input');
      const discCheck = document.getElementById('receive-discrepancy-check');
      const discNote = document.getElementById('receive-discrepancy-note');
      discCheck.addEventListener('change', () => { discNote.hidden = !discCheck.checked; });
      document.getElementById('receive-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        try {
          const res = await API.pvzReceiveGoods(
            document.getElementById('receive-scan-input').value,
            staffSess.pvzId,
            discCheck.checked,
            discNote.value
          );
          lastResultMessage = res.message;
          UI.toast(discCheck.checked ? 'Принято с пометкой расхождения' : 'Принято на ПВЗ', 'success');
          renderModeStage(staffSess);
        } catch (err) {
          UI.toast(err.message, 'danger');
        }
      });
    } else if (activeMode === 'issue') {
      const totalKept = loadedIssueOrder
        ? loadedIssueOrder.order.items.reduce((sum, item, idx) => (refusedIndices.includes(idx) ? sum : sum + item.priceRub * item.qty), 0)
        : 0;

      stage.innerHTML = `
        <div class="card scanner-card">
          <h2 class="h-display" style="font-size:30px;">Выдача заказа по QR или коду</h2>
          <p class="spec-label" style="margin:0;">QR не заменяет оплату: выдача разрешена только после подтверждения списания от ЮKassa.</p>
          <form id="issue-scan-form" style="display:flex;flex-direction:column;gap:12px;">
            <input id="issue-scan-input" class="scanner-input" data-always-focus="true" type="text" placeholder="QR, код клиента (ИРК-ПВЗ1-2233A) или 4 цифры телефона..." autocomplete="off" />
            <div class="demo-scan-strip">
              <span class="spec-label">Демо-поиск:</span>
              <button type="button" class="btn btn-outline btn-sm" data-quick-fill="PZ:ORD-7492-MK:8841">QR Марсель</button>
              <button type="button" class="btn btn-outline btn-sm" data-quick-fill="2233">4 цифры: 2233</button>
              <button type="button" class="btn btn-outline btn-sm" data-quick-fill="ИРК-ПВЗ1-2233A">Код ИРК-ПВЗ1-2233A</button>
            </div>
            <button type="submit" class="btn btn-outline big-action-btn">Найти заказ</button>
          </form>

          ${
            loadedIssueOrder
              ? `
            <div style="border-top:1px solid var(--border-hairline);padding-top:20px;display:flex;flex-direction:column;gap:14px;">
              <div style="display:flex;flex-wrap:wrap;justify-content:space-between;gap:12px;align-items:center;">
                <div>
                  <div class="spec-label">Заказ ${UI.escapeHtml(loadedIssueOrder.order.orderId)} · питомец ${UI.escapeHtml(loadedIssueOrder.order.petName)}${loadedIssueOrder.customer && loadedIssueOrder.customer.clientCode ? ' · ' + UI.escapeHtml(loadedIssueOrder.customer.clientCode) : ''}</div>
                  <h3 class="h-display" style="font-size:26px;margin-top:2px;">${UI.escapeHtml(loadedIssueOrder.customer ? loadedIssueOrder.customer.name : 'Покупатель')}</h3>
                </div>
                <div style="text-align:right;">
                  <div class="spec-label">К списанию (ЮKassa)</div>
                  <div style="font-family:var(--font-heading);font-size:32px;font-weight:700;">${UI.formatRub(totalKept)}</div>
                </div>
              </div>

              <div style="display:flex;flex-direction:column;gap:10px;">
                ${loadedIssueOrder.order.items
                  .map((item, idx) => {
                    const isRefused = refusedIndices.includes(idx);
                    return `
                    <div class="issue-item-row ${isRefused ? 'issue-item-row--refused' : ''}">
                      <div>
                        <div style="font-weight:600;font-size:16px;">${UI.escapeHtml(item.title)} × ${item.qty}</div>
                        <div class="spec-label">${UI.formatRub(item.priceRub * item.qty)} · штрихкод ${UI.escapeHtml(item.barcode)}</div>
                      </div>
                      <button type="button" class="btn ${isRefused ? 'btn-outline' : 'btn-ghost'} btn-sm" data-toggle-refuse="${idx}">
                        ${isRefused ? 'Вернуть в выдачу' : 'Покупатель отказался'}
                      </button>
                    </div>
                  `;
                  })
                  .join('')}
              </div>

              <div style="display:flex;flex-wrap:wrap;gap:10px;">
                <button type="button" class="btn btn-primary big-action-btn" style="flex:1;" id="confirm-issue-btn">
                  Подтвердить выдачу и списать ${UI.formatRub(totalKept)} (ЮKassa)
                </button>
                <button type="button" class="btn btn-outline big-action-btn" id="sim-decline-btn" title="Смоделировать отказ банка">
                  Тест: отказ карты
                </button>
              </div>
            </div>
          `
              : ''
          }

          ${lastResultMessage ? `<div style="padding:16px;border-radius:12px;background:var(--color-success-bg);color:var(--color-success);font-weight:600;">${UI.escapeHtml(lastResultMessage)}</div>` : ''}
        </div>
      `;

      bindQuickFill('issue-scan-input', () => document.getElementById('issue-scan-form').requestSubmit());
      document.getElementById('issue-scan-form').addEventListener('submit', (e) => {
        e.preventDefault();
        try {
          loadedIssueOrder = API.pvzFindOrderByQR(document.getElementById('issue-scan-input').value);
          refusedIndices = [];
          lastResultMessage = null;
          renderModeStage(staffSess);
        } catch (err) {
          UI.toast(err.message, 'danger');
        }
      });

      stage.querySelectorAll('[data-toggle-refuse]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const idx = Number(btn.dataset.toggleRefuse);
          if (refusedIndices.includes(idx)) {
            refusedIndices = refusedIndices.filter((i) => i !== idx);
          } else {
            refusedIndices.push(idx);
          }
          renderModeStage(staffSess);
        });
      });

      const confirmBtn = document.getElementById('confirm-issue-btn');
      if (confirmBtn) {
        confirmBtn.addEventListener('click', async () => {
          if (confirmBtn.disabled) return;
          confirmBtn.disabled = true;
          confirmBtn.textContent = 'Проверка оплаты ЮKassa...';
          try {
            const idempKey = `${loadedIssueOrder.order.orderId}-${Date.now()}`;
            const res = await API.pvzConfirmIssue(loadedIssueOrder.order.orderId, refusedIndices, staffSess.pvzId, false, idempKey);
            lastResultMessage =
              res.chargedTotal > 0
                ? `Выдача подтверждена. ЮKassa списала ${UI.formatRub(res.chargedTotal)}, чек отправлен, запас питомца обновлён.${refusedIndices.length ? ' Отказанные позиции переданы на забор водителю.' : ''}`
                : 'Заказ полностью отменён при получении, списания нет, позиции возвращаются водителю.';
            loadedIssueOrder = null;
            refusedIndices = [];
            UI.toast('Выдача оформлена', 'success');
            renderModeStage(staffSess);
          } catch (err) {
            confirmBtn.disabled = false;
            UI.toast(err.message, 'danger');
            renderModeStage(staffSess);
          }
        });
      }

      const declineBtn = document.getElementById('sim-decline-btn');
      if (declineBtn) {
        declineBtn.addEventListener('click', async () => {
          try {
            await API.pvzConfirmIssue(loadedIssueOrder.order.orderId, refusedIndices, staffSess.pvzId, true);
          } catch (err) {
            lastResultMessage = err.message;
            UI.toast(err.message, 'danger');
            renderModeStage(staffSess);
          }
        });
      }
    } else if (activeMode === 'return') {
      stage.innerHTML = `
        <div class="card scanner-card">
          <h2 class="h-display" style="font-size:30px;">Оформление возврата</h2>
          <p class="spec-label" style="margin:0;">Корм надлежащего качества принимается только при осмотре на выдаче; остальные товары — после выдачи.</p>
          <form id="return-form" style="display:flex;flex-direction:column;gap:14px;">
            <input id="return-scan-input" class="scanner-input" data-always-focus="true" type="text" placeholder="Штрихкод возвращаемого товара..." autocomplete="off" />
            <div class="demo-scan-strip">
              <span class="spec-label">Демо-товары:</span>
              <button type="button" class="btn btn-outline btn-sm" data-quick-fill="4607001234561">Корм (4607001234561)</button>
              <button type="button" class="btn btn-outline btn-sm" data-quick-fill="4607009876116">Лакомство/аксессуар (4607009876116)</button>
            </div>
            <div class="field">
              <label class="field-label" for="return-reason">Причина возврата</label>
              <select id="return-reason" class="select">
                <option value="damaged">Повреждена упаковка</option>
                <option value="wrong_item">Не тот вес или вкус</option>
                <option value="customer_changed_mind">Покупатель передумал</option>
              </select>
            </div>
            <label class="checkbox-row">
              <input type="checkbox" id="return-at-inspection" checked />
              <span>Возврат оформляется в момент осмотра при выдаче</span>
            </label>
            <button type="submit" class="btn btn-primary big-action-btn">Оформить возврат (ЮKassa + задача n8n)</button>
          </form>
          ${lastResultMessage ? `<div style="padding:16px;border-radius:12px;background:var(--color-success-bg);color:var(--color-success);font-weight:600;">${UI.escapeHtml(lastResultMessage)}</div>` : ''}
        </div>
      `;
      bindQuickFill('return-scan-input');
      document.getElementById('return-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        try {
          const res = await API.pvzProcessReturn({
            barcode: document.getElementById('return-scan-input').value,
            reason: document.getElementById('return-reason').value,
            isAtInspection: document.getElementById('return-at-inspection').checked,
          });
          lastResultMessage = `Возврат на ${UI.formatRub(res.refundRub)} через ЮKassa оформлен. В n8n создана задача возврата на склад: ${res.taskId}.`;
          UI.toast('Возврат оформлен', 'success');
          renderModeStage(staffSess);
        } catch (err) {
          UI.toast(err.message, 'danger');
        }
      });
    } else if (activeMode === 'price') {
      const currentPvz = API.getPvzList().find((p) => p.id === staffSess.pvzId);
      if (currentPvz && currentPvz.isOwnStore) {
        stage.innerHTML = `
          <div class="card scanner-card">
            <h2 class="h-display" style="font-size:30px;">Узнать нашу цену</h2>
            <p class="spec-label" style="margin:0;font-size:15px;">
              Для собственных точек (${UI.escapeHtml(currentPvz.title)}) эта опция отключена.
              Она работает только на партнёрских ПВЗ как дополнительный оплачиваемый инструмент оператора.
            </p>
          </div>
        `;
      } else {
        stage.innerHTML = `
          <div class="card scanner-card">
            <h2 class="h-display" style="font-size:30px;">Узнать нашу цену (опция партнёрского ПВЗ)</h2>
            <p class="spec-label" style="margin:0;">
              Необязательная опция: доплата оператору +${UI.formatRub(cfg.pvzPayout.priceLookupOperatorBonusRub)} (TBD) за оформление лида.
            </p>
            <form id="price-form" style="display:flex;flex-direction:column;gap:14px;">
              <input id="price-scan-input" class="scanner-input" data-always-focus="true" type="text" placeholder="Штрихкод товара..." autocomplete="off" />
              <div class="demo-scan-strip">
                <span class="spec-label">Демо-штрихкод:</span>
                <button type="button" class="btn btn-outline btn-sm" data-quick-fill="4607001234561">4607001234561</button>
                <button type="button" class="btn btn-outline btn-sm" data-quick-fill="4607009876543">4607009876543</button>
              </div>
              <div class="field">
                <label class="field-label" for="price-phone">Телефон клиента (обязательно для фиксации лида)</label>
                <input id="price-phone" class="input" type="tel" placeholder="+7 (___) ___-__-__" required />
              </div>
              <button type="submit" class="btn btn-primary big-action-btn">Показать нашу цену</button>
            </form>
            ${lastResultMessage ? `<div style="padding:18px;border-radius:12px;background:var(--color-warning-bg);font-weight:700;font-size:18px;">${UI.escapeHtml(lastResultMessage)}</div>` : ''}
          </div>
        `;
        UI.bindPhoneInput(document.getElementById('price-phone'));
        bindQuickFill('price-scan-input');
        document.getElementById('price-form').addEventListener('submit', async (e) => {
          e.preventDefault();
          try {
            const res = await API.pvzPriceLookup({
              barcode: document.getElementById('price-scan-input').value,
              phone: document.getElementById('price-phone').value,
              pvzId: staffSess.pvzId,
            });
            lastResultMessage = `${res.sku.title} — наша цена ${UI.formatRub(res.sku.customerPriceRub)} (на маркетплейсе ~${UI.formatRub(res.sku.marketplacePriceRub)}). Лид ${res.phoneFormatted} сохранён, начислено +${UI.formatRub(res.bonusRub)}.`;
            UI.toast('Цена рассчитана, доплата начислена', 'success');
            renderModeStage(staffSess);
          } catch (err) {
            UI.toast(err.message, 'danger');
          }
        });
      }
    } else if (activeMode === 'earnings') {
      const db = API.loadDB();
      const stats = db.pvzStats[staffSess.pvzId] || {
        issuedCount: 0,
        turnoverRub: 0,
        pvzEarningsRub: 0,
        employeeEarningsRub: 0,
        lookupBonusRub: 0,
      };
      stage.innerHTML = `
        <div class="earnings-grid">
          <article class="card metric-card">
            <div class="spec-label">Выдано заказов</div>
            <div class="metric-val">${stats.issuedCount}</div>
            <div class="spec-label" style="margin-top:6px;">Оборот: ${UI.formatRub(stats.turnoverRub)}</div>
          </article>
          <article class="card metric-card">
            <div class="spec-label">Доля точки ПВЗ (${cfg.pvzPayout.pvzSharePercent}% TBD)</div>
            <div class="metric-val">${UI.formatRub(stats.pvzEarningsRub)}</div>
          </article>
          <article class="card metric-card">
            <div class="spec-label">Мой заработок (${cfg.pvzPayout.employeeSharePercent}% + доплаты)</div>
            <div class="metric-val" style="color:var(--color-accent);">${UI.formatRub(stats.employeeEarningsRub)}</div>
            <div class="spec-label" style="margin-top:6px;">В т.ч. за «Узнать цену»: ${UI.formatRub(stats.lookupBonusRub || 0)}</div>
          </article>
        </div>
      `;
    }

    focusPrimaryScanner();
  }

  function bindQuickFill(inputId, autoSubmitFn) {
    document.querySelectorAll('[data-quick-fill]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const input = document.getElementById(inputId);
        if (input) {
          input.value = btn.dataset.quickFill;
          input.focus();
          if (autoSubmitFn) autoSubmitFn();
        }
      });
    });
  }

  function render() {
    const staffSess = API.getStaffSession();
    renderHeader(staffSess);
    if (!staffSess) {
      renderLogin();
    } else {
      renderWork(staffSess);
    }
  }

  // Возвращаем фокус в поле сканера при клике вне интерактивных элементов
  document.addEventListener('click', (e) => {
    if (!e.target.closest('input, select, textarea, button, a')) {
      focusPrimaryScanner();
    }
  });

  window.addEventListener('storage', () => render());

  UI.initTheme();
  render();
  API.startLiveSync(() => render());
})();
