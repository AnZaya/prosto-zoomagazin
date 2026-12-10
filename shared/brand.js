/**
 * Общие UI-утилиты: тема (light/dark), маска телефона, загрузка логотипа,
 * тосты, модальные окна и обрезка/сжатие фото питомца до 256×256 px.
 */
window.BrandUI = (function () {
  const THEME_KEY = 'prosto_zoo_theme';

  function initTheme() {
    const saved = localStorage.getItem(THEME_KEY);
    const prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    const theme = saved || (prefersDark ? 'dark' : 'light');
    document.documentElement.setAttribute('data-theme', theme);
    return theme;
  }

  function toggleTheme() {
    const current = document.documentElement.getAttribute('data-theme') || 'light';
    const next = current === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', next);
    localStorage.setItem(THEME_KEY, next);
    return next;
  }

  function renderLogoHTML(compact = false) {
    const cls = compact ? 'brand-logo brand-logo--compact' : 'brand-logo';
    return `
      <span class="${cls}" aria-label="просто ЗООМАГАЗИН •рф" style="display:inline-flex;align-items:center;line-height:1;min-width:0;">
        <svg viewBox="0 0 360 104" style="display:block;width:auto;height:${compact ? 'clamp(30px, 8vw, 42px)' : 'clamp(36px, 9vw, 48px)'};max-width:100%;" role="img" aria-hidden="true">
          <g transform="translate(4, 6)">
            <path d="M12 48 C9 33 11 18 16 10 C22 12 28 16 33 21" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>
            <line x1="20" y1="22" x2="26" y2="33" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/>
            <circle cx="19" cy="21" r="3.4" fill="#F28C1E"/>
            <path d="M84 48 C87 33 85 18 80 10 C74 12 68 16 63 21" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>
            <line x1="76" y1="22" x2="70" y2="33" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/>
            <circle cx="77" cy="21" r="3.4" fill="#F28C1E"/>
            <path d="M14 63 C14 48 25 41 35 45 C42 48 54 48 61 45 C71 41 82 48 82 63 C82 79 67 89 48 89 C29 89 14 79 14 63 Z" fill="#1B1B1B" stroke="rgba(255,255,255,0.16)" stroke-width="1"/>
            <circle cx="32" cy="61" r="7.5" fill="#FFFFFF"/>
            <circle cx="32" cy="61" r="5.6" fill="none" stroke="#1B1B1B" stroke-width="0.9"/>
            <circle cx="64" cy="61" r="7.5" fill="#FFFFFF"/>
            <circle cx="64" cy="61" r="5.6" fill="none" stroke="#1B1B1B" stroke-width="0.9"/>
            <path d="M43 72 C43 70 53 70 53 72 C53 74.5 49.5 76.5 48 76.5 C46.5 76.5 43 74.5 43 72 Z" fill="#FFFFFF"/>
            <path d="M39 78 C41 82 46 82 48 78.5 C50 82 55 82 57 78" fill="none" stroke="#FFFFFF" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>
          </g>
          <text x="224" y="29" text-anchor="middle" font-family="'Marck Script', cursive" font-size="26" fill="currentColor">просто</text>
          <text x="224" y="65" text-anchor="middle" font-family="'Oswald', sans-serif" font-weight="700" font-size="36" letter-spacing="0.8" fill="#F28C1E">ЗООМАГАЗИН</text>
          <circle cx="201" cy="85" r="4.5" fill="#F28C1E"/>
          <text x="227" y="92" text-anchor="middle" font-family="'Marck Script', cursive" font-size="27" fill="currentColor">рф</text>
        </svg>
      </span>
    `;
  }

  // Маска российского телефона +7 (XXX) XXX-XX-XX
  function formatRuPhone(raw) {
    let digits = String(raw || '').replace(/\D/g, '');
    if (!digits) return '';
    if (digits[0] === '8' || digits[0] === '7') digits = digits.slice(1);
    digits = digits.slice(0, 10);
    let out = '+7';
    if (digits.length > 0) out += ' (' + digits.slice(0, 3);
    if (digits.length >= 3) out += ') ' + digits.slice(3, 6);
    if (digits.length >= 6) out += '-' + digits.slice(6, 8);
    if (digits.length >= 8) out += '-' + digits.slice(8, 10);
    return out;
  }

  function normalizePhoneDigits(raw) {
    let digits = String(raw || '').replace(/\D/g, '');
    if (digits.length === 11 && (digits[0] === '8' || digits[0] === '7')) {
      return '7' + digits.slice(1);
    }
    if (digits.length === 10) return '7' + digits;
    return digits;
  }

  function isValidRuPhone(raw) {
    return /^7\d{10}$/.test(normalizePhoneDigits(raw));
  }

  function bindPhoneInput(input) {
    if (!input) return;
    input.addEventListener('focus', () => {
      if (!input.value.trim()) input.value = '+7 (';
    });
    input.addEventListener('input', () => {
      const formatted = formatRuPhone(input.value);
      input.value = formatted;
    });
    input.addEventListener('blur', () => {
      if (input.value === '+7 (' || input.value === '+7') input.value = '';
    });
  }

  // Сжатие и квадратная центрированная обрезка фото до 256x256 px (JPEG)
  function cropAndCompressPetPhoto(file, targetSize = 256) {
    return new Promise((resolve, reject) => {
      if (!file || !file.type.startsWith('image/')) {
        reject(new Error('Выберите файл изображения'));
        return;
      }
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('Не удалось прочитать файл'));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error('Не удалось загрузить изображение'));
        img.onload = () => {
          const side = Math.min(img.width, img.height);
          const sx = Math.floor((img.width - side) / 2);
          const sy = Math.floor((img.height - side) / 2);
          const canvas = document.createElement('canvas');
          canvas.width = targetSize;
          canvas.height = targetSize;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, sx, sy, side, side, 0, 0, targetSize, targetSize);
          resolve(canvas.toDataURL('image/jpeg', 0.84));
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  function toast(message, variant = 'default') {
    let region = document.getElementById('toast-region');
    if (!region) {
      region = document.createElement('div');
      region.id = 'toast-region';
      region.className = 'toast-region';
      region.setAttribute('aria-live', 'polite');
      document.body.appendChild(region);
    }
    const el = document.createElement('div');
    el.className = `toast toast--${variant}`;
    el.innerHTML = `<span class="toast-dot" aria-hidden="true"></span><span>${escapeHtml(message)}</span>`;
    region.appendChild(el);
    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transform = 'translateY(-6px)';
      el.style.transition = 'all 200ms ease';
      setTimeout(() => el.remove(), 220);
    }, 3400);
  }

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function formatRub(n) {
    return new Intl.NumberFormat('ru-RU').format(Math.round(Number(n) || 0)) + ' ₽';
  }

  function formatFutureDateRu(daysFromNow) {
    const d = new Date(Date.now() + daysFromNow * 86400000);
    return d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' });
  }

  return {
    initTheme,
    toggleTheme,
    renderLogoHTML,
    formatRuPhone,
    normalizePhoneDigits,
    isValidRuPhone,
    bindPhoneInput,
    cropAndCompressPetPhoto,
    toast,
    escapeHtml,
    formatRub,
    formatFutureDateRu,
  };
})();
