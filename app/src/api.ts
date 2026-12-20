import type { ApiError, PriceHistoryPayload, YaawProduct } from './types';
import { apiLanguageHeader, apiCode } from './i18n';

const API_BASE = 'https://www.yaaw.de/core/control/';

export function formatApiError(payload: ApiError | null | undefined): string {
  if (!payload) {
    return '';
  }
  if (payload.code) {
    const localized = apiCode(payload.code);
    if (localized && localized !== payload.code) {
      return localized;
    }
  }
  return payload.error ?? '';
}

async function postJson<T>(endpoint: string, payload: Record<string, unknown>): Promise<T> {
  const res = await fetch(`${API_BASE}${endpoint}`, {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Accept-Language': apiLanguageHeader(),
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

export async function suggestProductPrice(
  product_url: string,
): Promise<{
  ok: boolean;
  current_price?: string;
  currency?: string;
  cached?: boolean;
  code?: string;
}> {
  return postJson('suggestProductPrice.php', { product_url });
}

export async function addProduct(
  email: string,
  product_url: string,
  priceAlarm?: string,
): Promise<Record<string, unknown> | ApiError> {
  const payload: Record<string, unknown> = { email, product_url };
  if (priceAlarm && priceAlarm.trim() !== '') {
    payload.priceAlarm = priceAlarm;
  }
  return postJson('addProduct.php', payload);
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

export async function updatePriceAlarm(
  email: string,
  TrackID: number,
  priceAlarm: string,
): Promise<void> {
  await postJson('updatePriceAlarm.php', { email, TrackID, priceAlarm });
}

export async function fetchPriceHistory(
  email: string,
  ProductID: number,
): Promise<PriceHistoryPayload> {
  return postJson('getProductPrices.php', { email, ProductID });
}

export { extractAmazonUrl, applyAmazonUrlToInput } from './extractAmazonUrl';