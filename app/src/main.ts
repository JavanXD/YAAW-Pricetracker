import './style.css';
import { registerSW } from 'virtual:pwa-register';
import { App } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import {
  addProduct,
  extractAmazonUrl,
  favoriteTrack,
  fetchPriceHistory,
  fetchProductList,
  muteTrack,
  removeProduct,
} from './api';
import { clearStoredEmail, getStoredEmail, setStoredEmail } from './storage';
import type { ApiError, YaawProduct } from './types';
import { confirmDialog, promptDialog, showToast } from './ui';

registerSW({ immediate: true });

const root = document.querySelector<HTMLDivElement>('#app')!;
let email: string | null = null;
let pendingShareUrl: string | null = null;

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
  root.innerHTML = `
    <header>
      <img src="./icons/logo.svg" alt="" width="32" height="32" />
      <h1>${title}</h1>
      ${showLogout ? '<button type="button" class="link" id="logout-btn">Abmelden</button>' : ''}
    </header>
    <main>${bodyHtml}</main>
    <footer class="site">
      <a href="https://www.yaaw.de/impressum.html" target="_blank" rel="noopener noreferrer">Impressum &amp; Datenschutz</a>
    </footer>
    <div id="global-loader" class="loader" aria-hidden="true"><div class="spinner"></div></div>
  `;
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
      <h2>Price-Tracker für Amazon</h2>
      <p class="lead">Trage deine E-Mail ein, um deine Produktliste zu öffnen. Die Adresse wird nur lokal auf dem Gerät gespeichert.</p>
      ${message ? `<div class="alert error">${message}</div>` : ''}
      <form id="login-form">
        <label for="email">E-Mail-Adresse</label>
        <input id="email" name="email" type="email" autocomplete="email" required placeholder="deine@email.de" />
        <button class="primary" type="submit">Anmelden</button>
      </form>
    </div>
  `);

  document.querySelector<HTMLFormElement>('#login-form')?.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const input = document.querySelector<HTMLInputElement>('#email')!;
    const value = input.value.trim();
    if (!isValidEmail(value)) {
      renderLogin('Bitte eine gültige E-Mail-Adresse eingeben.');
      return;
    }
    await setStoredEmail(value);
    email = value;
    await renderList();
  });
}

function productCard(p: YaawProduct): string {
  const favClass = p.IsFavorite === 1 ? 'active-fav' : '';
  const muteLabel = p.IsMuted === 1 ? 'Stumm' : 'Aktiv';
  const muteClass = p.IsMuted === 1 ? 'muted' : '';
  return `
    <details class="product-card" data-track="${p.TrackID}">
      <summary>
        <div class="toolbar" role="presentation">
          <button type="button" data-action="remove" title="Beobachtung beenden">✕</button>
          <button type="button" data-action="favorite" class="${favClass}" title="Favorit">♥</button>
          <button type="button" data-action="mute" class="${muteClass}" title="Benachrichtigung">${muteLabel}</button>
        </div>
        <span>${escapeHtml(p.ProductTitle)}</span>
      </summary>
      <div class="product-body">
        <img src="${escapeAttr(p.ProductImage)}" alt="" loading="lazy" />
        <p>Start: <strong>${escapeHtml(p.PriceStarted)} ${escapeHtml(p.ProductCode)}</strong><br />
        Alarm: <strong>${escapeHtml(p.PriceAlarm)} ${escapeHtml(p.ProductCode)}</strong></p>
        <p>Min ${escapeHtml(p.Min ?? '–')} · Max ${escapeHtml(p.Max ?? '–')} · Ø ${escapeHtml(p.AVG ?? '–')}</p>
        <p><a href="${escapeAttr(decodeURIComponent(p.ProductUrl))}" target="_blank" rel="noopener noreferrer">Zum Angebot bei Amazon</a></p>
        <button type="button" data-action="chart" data-product="${p.ProductID}">Preisverlauf anzeigen</button>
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

async function renderList(): Promise<void> {
  if (!email) {
    renderLogin();
    return;
  }

  shell('Produktliste', true, `
    <div class="panel yaaw-account-panel-app">
      <p class="yaaw-account-email-app">${escapeHtml(email)}</p>
      <div class="yaaw-account-actions-app">
        <button type="button" class="secondary" id="change-email-btn">E-Mail ändern</button>
      </div>
    </div>
    <div class="panel">
      <h2>Deine Überwachungen</h2>
      <p class="lead"><a href="#add">Neues Produkt hinzufügen</a></p>
      <div id="product-list"></div>
    </div>
    <div class="panel" id="add">
      <h2>Produkt hinzufügen</h2>
      <form id="add-form">
        <label for="product_url">Amazon.de Produkt-URL</label>
        <input id="product_url" name="product_url" type="text" required placeholder="https://www.amazon.de/dp/..." />
        <label for="price">Benachrichtigung ab Wunschpreis</label>
        <input id="price" name="price" type="text" required placeholder="0.00" inputmode="decimal" />
        <button class="primary" type="submit">Speichern</button>
      </form>
    </div>
  `);

  if (pendingShareUrl) {
    const urlInput = document.querySelector<HTMLInputElement>('#product_url');
    if (urlInput) {
      urlInput.value = pendingShareUrl;
      pendingShareUrl = null;
      document.querySelector('#add')?.scrollIntoView({ behavior: 'smooth' });
    }
  }

  document.querySelector<HTMLButtonElement>('#change-email-btn')?.addEventListener('click', async () => {
    if (!email) return;
    const next = await promptDialog({
      title: 'E-Mail ändern',
      label: 'Neue E-Mail-Adresse für YAAW',
      defaultValue: email,
      inputType: 'email',
    });
    if (!next) return;
    if (!isValidEmail(next)) {
      showToast('Bitte eine gültige E-Mail-Adresse eingeben.', 'error');
      return;
    }
    await setStoredEmail(next);
    email = next;
    showToast('E-Mail-Adresse wurde aktualisiert.', 'info');
    await renderList();
  });

  document.querySelector<HTMLFormElement>('#add-form')?.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    if (!email) return;
    const form = ev.target as HTMLFormElement;
    const product_url = (form.product_url as HTMLInputElement).value.trim();
    const priceAlarm = (form.price as HTMLInputElement).value.replace(',', '.').replace(/[^0-9.]+/g, '');
    if (!product_url || !priceAlarm) {
      showToast('Produkt-URL und Wunschpreis eingeben.', 'error');
      return;
    }
    setLoading(true);
    try {
      const res = await addProduct(email, product_url, priceAlarm);
      if (res && typeof res === 'object' && 'error' in res) {
        showToast((res as ApiError).error, 'error');
      } else {
        form.reset();
        await loadProducts();
      }
    } catch {
      showToast('Fehler beim Speichern.', 'error');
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
        if (await confirmDialog('Überwachung wirklich beenden?', { title: 'Beobachtung beenden', danger: true })) {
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
      }
    } catch {
      showToast('Aktion fehlgeschlagen.', 'error');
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
        listEl.innerHTML = '<div class="alert">Du hast noch kein Produkt hinzugefügt.</div>';
      } else {
        const err = payload.error;
        listEl.innerHTML = `<div class="alert error">${escapeHtml(err)}</div>`;
      }
      return;
    }
    const products = res as YaawProduct[];
    listEl.innerHTML = products.map(productCard).join('');
  } catch {
    listEl.innerHTML = '<div class="alert error">Liste konnte nicht geladen werden.</div>';
  } finally {
    setLoading(false);
  }
}

function drawInlineSvgChart(host: HTMLElement, points: { t: number; p: number }[]): void {
  if (!points.length) {
    host.textContent = 'Keine Preisdaten.';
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
    `<svg viewBox="0 0 ${width} ${height}" width="100%" height="${height}" role="img" aria-label="Preisverlauf"><path d="${path}" fill="none" stroke="#ff9f0e" stroke-width="2"/></svg>`,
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