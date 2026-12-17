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
};

export type ApiError = { error: string };