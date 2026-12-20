export type YaawProduct = {
  TrackID: number;
  IsMuted: number;
  IsFavorite: number;
  ProductID: number;
  ProductTitle: string;
  ProductUrl: string;
  ProductImage: string;
  ProductCode: string;
  PriceStarted: string;
  PriceAlarm: string;
  Min?: string;
  Max?: string;
  AVG?: string;
  LatestPrice?: string;
  Sparkline?: number[];
};

export type PricePoint = { t: number; p: number };

export type PriceHistoryPayload = {
  points?: PricePoint[];
  cols?: unknown[];
  rows?: unknown[];
  error?: string;
};

export type ApiError = { error: string; code?: string };