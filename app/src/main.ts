import './style.css';
import { registerSW } from 'virtual:pwa-register';
import { App } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import {
  addProduct,
  applyAmazonUrlToInput,
  extractAmazonUrl,
  favoriteTrack,
  fetchPriceHistory,
  fetchProductList,
  formatApiError,
  muteTrack,
  removeProduct,
  suggestProductPrice,
  updatePriceAlarm,
} from './api';
import { getLang, initI18n, onLangChange, setLang, t } from './i18n';
import { clearStoredEmail, getStoredEmail, setStoredEmail } from './storage';
import type { ApiError, YaawProduct } from './types';
import { confirmDialog, promptDialog, showToast } from './ui';

registerSW({ immediate: true });

const root = document.querySelector<HTMLDivElement>('#app')!;
let email: string | null = null;
let pendingShareUrl: string | null = null;
let addQuoteTimer = 0;
let addLastQuotedUrl = '';
let addCurrentPrice = 0;
let addCurrentCurrency = 'EUR';

function setLoading(on: boolean) {
  const el = document.querySelector<HTMLDivElement>('#global-loader');
  if (el) {
    el.classList.toggle('visible', on);
  }
}

function isValidEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

function shell(title: string, showLogout: boolean, bodyHtml: string): void {
  const lang = getLang();
  root.innerHTML = `
    <header>
      <img src="./icons/logo.svg" alt="" width="32" height="32" />
      <h1>${title}</h1>
      <div class="yaaw-app-lang" role="group" aria-label="Language">
        <button type="button" class="link yaaw-app-lang-btn ${lang === 'de' ? 'active' : ''}" data-lang="de">DE</button>
        <button type="button" class="link yaaw-app-lang-btn ${lang === 'en' ? 'active' : ''}" data-lang="en">EN</button>
      </div>
      ${showLogout ? `<button type="button" class="link" id="logout-btn">${t('app.logout')}</button>` : ''}
    </header>
    <main>${bodyHtml}</main>
    <footer class="site">
      <a href="https://www.yaaw.de/impressum.html" target="_blank" rel="noopener noreferrer">${t('app.impressumLink')}</a>
    </footer>
    <div id="global-loader" class="loader" aria-hidden="true"><div class="spinner"></div></div>
  `;
  root.querySelectorAll<HTMLButtonElement>('[data-lang]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const next = btn.dataset.lang === 'en' ? 'en' : 'de';
      await setLang(next);
      if (email) {
        await renderList();
      } else {
        renderLogin();
      }
    });
  });
  if (showLogout) {
    document.querySelector<HTMLButtonElement>('#logout-btn')?.addEventListener('click', async () => {
      await clearStoredEmail();
      email = null;
      renderLogin();
    });
  }
}

function renderLogin(message?: string): void {
  shell('YAAW.de', false, `
    <div class="panel">
      <h2>${t('app.loginTitle')}</h2>
      <p class="lead">${t('app.loginLead')}</p>
      ${message ? `<div class="alert error">${message}</div>` : ''}
      <form id="login-form">
        <label for="email">${t('app.emailLabel')}</label>
        <input id="email" name="email" type="email" autocomplete="email" required placeholder="${t('app.emailPlaceholder')}" />
        <button class="primary" type="submit">${t('app.loginSubmit')}</button>
      </form>
    </div>
  `);

  document.querySelector<HTMLFormElement>('#login-form')?.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const input = document.querySelector<HTMLInputElement>('#email')!;
    const value = input.value.trim();
    if (!isValidEmail(value)) {
      renderLogin(t('toast.invalidEmail'));
      return;
    }
    await setStoredEmail(value);
    email = value;
    await renderList();
  });
}

function productCard(p: YaawProduct): string {
  const favClass = p.IsFavorite === 1 ? 'active-fav' : '';
  const muteLabel = p.IsMuted === 1 ? t('app.muteActive') : t('app.muteInactive');
  const muteClass = p.IsMuted === 1 ? 'muted' : '';
  return `
    <details class="product-card" data-track="${p.TrackID}">
      <summary>
        <div class="toolbar" role="presentation">
          <button type="button" data-action="remove" title="${t('app.removeTitle')}">✕</button>
          <button type="button" data-action="favorite" class="${favClass}" title="${t('app.favoriteTitle')}">♥</button>
          <button type="button" data-action="mute" class="${muteClass}" title="${t('app.notifyTitle')}">${muteLabel}</button>
        </div>
        <span>${escapeHtml(p.ProductTitle)}</span>
      </summary>
      <div class="product-body">
        <img src="${escapeAttr(p.ProductImage)}" alt="" loading="lazy" />
        <p>${t('app.start')}: <strong>${escapeHtml(p.PriceStarted)} ${escapeHtml(p.ProductCode)}</strong><br />
        ${t('app.alarm')}: <strong class="yaaw-alarm-display">${escapeHtml(p.PriceAlarm)} ${escapeHtml(p.ProductCode)}</strong>
        <button type="button" class="link" data-action="edit-alarm" title="${t('app.editAlarm')}">${t('app.editAlarm')}</button></p>
        <p>${t('app.minMaxAvg', { min: escapeHtml(p.Min ?? '–'), max: escapeHtml(p.Max ?? '–'), avg: escapeHtml(p.AVG ?? '–') })}</p>
        <p><a href="${escapeAttr(decodeURIComponent(p.ProductUrl))}" target="_blank" rel="noopener noreferrer">${t('app.toAmazon')}</a></p>
        <button type="button" data-action="chart" data-product="${p.ProductID}">${t('app.showChart')}</button>
        <div class="chart-host" id="chart-${p.TrackID}"></div>
      </div>
    </details>
  `;
}

function escapeHtml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function escapeAttr(s: string): string {
  return escapeHtml(s).replace(/'/g, '&#39;');
}

function alarmFromDiscount(price: number, pct: number, currency: string): string {
  if (price <= 0) return '';
  const factor = 1 - pct / 100;
  let alarm = Math.round(price * factor * 100) / 100;
  if (currency === 'JPY') {
    alarm = Math.round(alarm);
    return String(alarm);
  }
  return alarm.toFixed(2);
}

function setAddDiscountChip(pct: number): void {
  document.querySelectorAll<HTMLButtonElement>('.yaaw-chip[data-discount]').forEach((btn) => {
    const chipPct = Number(btn.dataset.discount);
    btn.classList.toggle('active', chipPct === pct);
  });
  const priceInput = document.querySelector<HTMLInputElement>('#price');
  if (priceInput && addCurrentPrice > 0 && document.activeElement !== priceInput) {
    priceInput.value = alarmFromDiscount(addCurrentPrice, pct, addCurrentCurrency);
  }
}

async function refreshAddPriceHint(url: string): Promise<void> {
  const hint = document.querySelector<HTMLDivElement>('#yaaw-app-price-hint');
  const status = document.querySelector<HTMLElement>('#yaaw-app-price-status');
  const currentEl = document.querySelector<HTMLElement>('#yaaw-app-current-price');
  if (!hint) return;
  try {
    const data = await suggestProductPrice(url);
    if (!data.ok) {
      hint.classList.remove('hidden');
      if (status) {
        status.textContent =
          data.code === 'no_price' ? t('priceHint.noPrice') : t('priceHint.loadFailed');
      }
      if (currentEl) currentEl.textContent = '—';
      addCurrentPrice = 0;
      return;
    }
    addCurrentPrice = parseFloat(String(data.current_price));
    addCurrentCurrency = data.currency ?? 'EUR';
    hint.classList.remove('hidden');
    if (status) {
      status.textContent = data.cached ? t('priceHint.cached') : t('priceHint.fetched');
    }
    if (currentEl) currentEl.textContent = String(data.current_price);
    setAddDiscountChip(10);
  } catch {
    hint.classList.remove('hidden');
    if (status) status.textContent = t('priceHint.loadFailed');
  }
}

function bindAddProductPriceHint(): void {
  const urlInput = document.querySelector<HTMLInputElement>('#product_url');
  const pasteBtn = document.querySelector<HTMLButtonElement>('#paste-url-btn');
  if (pasteBtn && navigator.clipboard?.readText) {
    pasteBtn.classList.remove('hidden');
    pasteBtn.addEventListener('click', async () => {
      try {
        const text = await navigator.clipboard.readText();
        if (!urlInput) return;
        const url = extractAmazonUrl(text) ?? text.trim();
        if (url) {
          urlInput.value = url;
          applyAmazonUrlToInput(urlInput);
          urlInput.dispatchEvent(new Event('input', { bubbles: true }));
        }
      } catch {
        // denied
      }
    });
  }
  if (!urlInput) return;
  const onUrlChange = (): void => {
    applyAmazonUrlToInput(urlInput);
    const url = urlInput.value.trim();
    if (!url) {
      addLastQuotedUrl = '';
      addCurrentPrice = 0;
      document.querySelector('#yaaw-app-price-hint')?.classList.add('hidden');
      return;
    }
    if (url === addLastQuotedUrl) return;
    window.clearTimeout(addQuoteTimer);
    addQuoteTimer = window.setTimeout(() => {
      addLastQuotedUrl = url;
      void refreshAddPriceHint(url);
    }, 600);
  };
  urlInput.addEventListener('input', onUrlChange);
  urlInput.addEventListener('paste', () => {
    window.setTimeout(onUrlChange, 0);
  });
  document.querySelectorAll<HTMLButtonElement>('.yaaw-chip[data-discount]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const pct = Number(btn.dataset.discount);
      if (!Number.isNaN(pct)) setAddDiscountChip(pct);
    });
  });
}

async function renderList(): Promise<void> {
  if (!email) {
    renderLogin();
    return;
  }

  shell(t('app.listTitle'), true, `
    <div class="panel yaaw-account-panel-app">
      <p class="yaaw-account-email-app">${escapeHtml(email)}</p>
      <div class="yaaw-account-actions-app">
        <button type="button" class="secondary" id="change-email-btn">${t('app.changeEmail')}</button>
      </div>
    </div>
    <div class="panel">
      <h2>${t('app.yourTracks')}</h2>
      <p class="lead"><a href="#add">${t('app.addNew')}</a></p>
      <div id="product-list"></div>
    </div>
    <div class="panel" id="add">
      <h2>${t('app.addSection')}</h2>
      <form id="add-form">
        <label for="product_url">${t('app.amazonUrlLabel')}</label>
        <div class="yaaw-url-row">
          <input id="product_url" name="product_url" type="text" required placeholder="${t('app.amazonUrlPlaceholder')}" inputmode="url" />
          <button type="button" class="secondary yaaw-paste-btn hidden" id="paste-url-btn">${t('app.pasteUrl')}</button>
        </div>
        <div id="yaaw-app-price-hint" class="yaaw-price-hint hidden" aria-live="polite">
          <p class="muted small" id="yaaw-app-price-status"></p>
          <p>${t('app.currentPrice')} <strong id="yaaw-app-current-price">—</strong></p>
          <div class="yaaw-discount-chips" role="group" aria-label="${t('app.discountChipsAria')}">
            <button type="button" class="secondary yaaw-chip" data-discount="5">−5 %</button>
            <button type="button" class="secondary yaaw-chip active" data-discount="10">−10 %</button>
            <button type="button" class="secondary yaaw-chip" data-discount="20">−20 %</button>
          </div>
          <label for="price">${t('app.targetPriceLabel')}</label>
          <input id="price" name="price" type="text" placeholder="${t('app.targetPricePlaceholder')}" inputmode="decimal" />
        </div>
        <button class="primary" type="submit">${t('app.save')}</button>
      </form>
    </div>
  `);

  if (pendingShareUrl) {
    const urlInput = document.querySelector<HTMLInputElement>('#product_url');
    if (urlInput) {
      urlInput.value = pendingShareUrl;
      applyAmazonUrlToInput(urlInput);
      pendingShareUrl = null;
      urlInput.dispatchEvent(new Event('input', { bubbles: true }));
      document.querySelector('#add')?.scrollIntoView({ behavior: 'smooth' });
    }
  }

  bindAddProductPriceHint();

  document.querySelector<HTMLButtonElement>('#change-email-btn')?.addEventListener('click', async () => {
    if (!email) return;
    const next = await promptDialog({
      title: t('dialog.changeEmailTitle'),
      label: t('dialog.changeEmailLabel'),
      defaultValue: email,
      inputType: 'email',
    });
    if (!next) return;
    if (!isValidEmail(next)) {
      showToast(t('toast.invalidEmail'), 'error');
      return;
    }
    await setStoredEmail(next);
    email = next;
    showToast(t('toast.emailUpdated'), 'info');
    await renderList();
  });

  document.querySelector<HTMLFormElement>('#add-form')?.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    if (!email) return;
    const form = ev.target as HTMLFormElement;
    const urlField = form.product_url as HTMLInputElement;
    applyAmazonUrlToInput(urlField);
    const product_url = urlField.value.trim();
    const rawPrice = (form.price as HTMLInputElement).value.replace(',', '.').replace(/[^0-9.]+/g, '');
    if (!product_url) {
      showToast(t('app.enterUrl'), 'error');
      return;
    }
    setLoading(true);
    try {
      const res = await addProduct(email, product_url, rawPrice || undefined);
      if (res && typeof res === 'object' && 'error' in res) {
        showToast(formatApiError(res as ApiError) || t('app.saveError'), 'error');
      } else {
        form.reset();
        await loadProducts();
      }
    } catch {
      showToast(t('app.saveError'), 'error');
    } finally {
      setLoading(false);
    }
  });

  document.querySelector<HTMLDivElement>('#product-list')?.addEventListener('click', async (ev) => {
    const btn = (ev.target as HTMLElement).closest<HTMLButtonElement>('button[data-action]');
    if (!btn || !email) return;
    ev.preventDefault();
    ev.stopPropagation();
    const card = btn.closest<HTMLElement>('[data-track]');
    const trackId = Number(card?.dataset.track);
    const action = btn.dataset.action;
    setLoading(true);
    try {
      if (action === 'remove') {
        if (await confirmDialog(t('app.confirmRemove'), { title: t('app.removeTitle'), danger: true })) {
          await removeProduct(email, trackId);
          await loadProducts();
        }
      } else if (action === 'favorite') {
        await favoriteTrack(email, trackId);
        await loadProducts();
      } else if (action === 'mute') {
        await muteTrack(email, trackId);
        await loadProducts();
      } else if (action === 'chart') {
        const productId = Number(btn.dataset.product);
        await showChart(productId, trackId);
      } else if (action === 'edit-alarm') {
        const card = btn.closest<HTMLElement>('[data-track]');
        const display = card?.querySelector<HTMLElement>('.yaaw-alarm-display');
        const current = display?.textContent?.split(/\s+/)[0] ?? '';
        const next = await promptDialog({
          title: t('dialog.editAlarmTitle'),
          label: t('dialog.editAlarmLabel'),
          defaultValue: current === '0' ? '' : current,
        });
        if (next === null) return;
        await updatePriceAlarm(email, trackId, next.replace(',', '.'));
        await loadProducts();
        showToast(t('toast.alarmUpdated'), 'info');
      }
    } catch {
      showToast(t('app.actionFailed'), 'error');
    } finally {
      setLoading(false);
    }
  });

  await loadProducts();
}

async function loadProducts(): Promise<void> {
  if (!email) return;
  const listEl = document.querySelector<HTMLDivElement>('#product-list');
  if (!listEl) return;
  setLoading(true);
  try {
    const res = await fetchProductList(email);
    if (res && typeof res === 'object' && 'error' in res) {
      const payload = res as ApiError;
      if (payload.code === 'empty') {
        listEl.innerHTML = `<div class="alert">${t('app.emptyList')}</div>`;
      } else {
        const err = payload.error;
        listEl.innerHTML = `<div class="alert error">${escapeHtml(err)}</div>`;
      }
      return;
    }
    const products = res as YaawProduct[];
    listEl.innerHTML = products.map(productCard).join('');
  } catch {
    listEl.innerHTML = `<div class="alert error">${t('app.listLoadFailed')}</div>`;
  } finally {
    setLoading(false);
  }
}

function drawInlineSvgChart(host: HTMLElement, points: { t: number; p: number }[]): void {
  if (!points.length) {
    host.textContent = t('app.noChartData');
    return;
  }
  const width = 320;
  const height = 110;
  const pad = 8;
  const prices = points.map((pt) => pt.p);
  const min = Math.min(...prices);
  const max = Math.max(...prices);
  const span = max - min || 1;
  const path = prices
    .map((value, index) => {
      const x = pad + (index / Math.max(1, prices.length - 1)) * (width - pad * 2);
      const y = pad + (1 - (value - min) / span) * (height - pad * 2);
      return `${index === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`;
    })
    .join(' ');
  host.textContent = '';
  host.insertAdjacentHTML(
    'beforeend',
    `<svg viewBox="0 0 ${width} ${height}" width="100%" height="${height}" role="img" aria-label="${t('app.chartAria')}"><path d="${path}" fill="none" stroke="#ff9f0e" stroke-width="2"/></svg>`,
  );
}

async function showChart(productId: number, trackId: number): Promise<void> {
  const host = document.querySelector<HTMLDivElement>(`#chart-${trackId}`);
  if (!host || host.dataset.loaded === '1') return;
  if (!email) return;
  const payload = await fetchPriceHistory(email, productId);
  drawInlineSvgChart(host, payload.points ?? []);
  host.dataset.loaded = '1';
}

function handleShareText(text: string): void {
  const url = extractAmazonUrl(text);
  if (!url) return;
  pendingShareUrl = url;
  if (email) {
    void renderList();
  }
}

async function boot(): Promise<void> {
  await initI18n();
  onLangChange(() => {
  });
  email = await getStoredEmail();
  if (email && !isValidEmail(email)) {
    await clearStoredEmail();
    email = null;
  }

  if (Capacitor.isNativePlatform()) {
  void App.addListener('appUrlOpen', () => {
    /* reserved for deep links */
  });

    window.addEventListener('shareReceived', (ev) => {
      const detail = (ev as CustomEvent<{ text?: string }>).detail;
      if (detail?.text) {
        handleShareText(detail.text);
      }
    });
  }

  if (email) {
    await renderList();
  } else {
    renderLogin();
  }
}

void boot();