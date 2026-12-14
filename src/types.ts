export type QualityKey = 'hd' | 'sd' | 'audio';

export interface DownloadOption {
  key: QualityKey;
  label: string;
  desc: string;
  url: string;
  filename: string;
  size?: number;
  badge?: string;
}

export interface TikTokAuthor {
  uniqueId: string;
  nickname?: string;
}

export interface TikTokStats {
  likes: number;
  comments: number;
  plays: number;
}

export interface TikTokMediaData {
  id: string;
  title: string;
  author: TikTokAuthor;
  cover: string;
  duration: number;
  stats: TikTokStats;
  options: DownloadOption[];
  images: string[];
}

export interface HistoryItem {
  id: string;
  url: string;
  title: string;
  thumbnail: string;
  author: string;
  timestamp: number;
}

export type FetchState = 'idle' | 'loading' | 'success' | 'error';

export type ToastType = 'success' | 'error' | 'info' | 'warning';

export interface ToastMessage {
  id: string;
  type: ToastType;
  title: string;
  message?: string;
  duration: number;
}
