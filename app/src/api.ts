import type { ApiError, YaawProduct } from './types';

const API_BASE = 'https://www.yaaw.de/core/control/';

async function postJson<T>(endpoint: string, payload: Record<string, unknown>): Promise<T> {
  const res = await fetch(`${API_BASE}${endpoint}`, {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json; charset=utf-8',
    },
    body: JSON.stringify(payload),
    credentials: 'omit',
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }
  return (await res.json()) as T;
}

export async function fetchProductList(email: string): Promise<YaawProduct[] | ApiError> {
  return postJson<YaawProduct[] | ApiError>('getProductList.php', { email });
}

export async function addProduct(
  email: string,
  product_url: string,
  priceAlarm: string,
): Promise<Record<string, unknown> | ApiError> {
  return postJson('addProduct.php', { email, product_url, priceAlarm });
}

export async function removeProduct(email: string, TrackID: number): Promise<void> {
  await postJson('removeProduct.php', { email, TrackID });
}

export async function favoriteTrack(email: string, TrackID: number): Promise<void> {
  await postJson('favoriteTrack.php', { email, TrackID });
}

export async function muteTrack(email: string, TrackID: number): Promise<void> {
  await postJson('muteTrack.php', { email, TrackID });
}

export async function fetchPriceChartJson(email: string, ProductID: number): Promise<string> {
  const res = await fetch(`${API_BASE}getProductPrices.php`, {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json; charset=utf-8',
    },
    body: JSON.stringify({ email, ProductID }),
    credentials: 'omit',
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }
  return res.text();
}

export function extractAmazonUrl(sharedText: string): string | null {
  const match = sharedText.match(/https?:\/\/[^\s]+amazon\.[^\s]+/i);
  if (match) {
    return match[0];
  }
  const httpTail = sharedText.split('http').slice(1)[0];
  if (httpTail) {
    return `http${httpTail.split(/\s/)[0]}`;
  }
  return null;
}