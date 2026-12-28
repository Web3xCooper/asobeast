import type { Store } from '../index';
import type { AppTweakRankPoint } from './apptweak';

export interface RankingPoint {
  date: string;
  position: number | null;
  depth: number;
  resultCount?: number | null;
}

export interface RankingSeriesItem {
  keywordId: string;
  text: string;
  store: Store;
  country: string;
  points: RankingPoint[];
  appTweakPoints?: AppTweakRankPoint[];
}

export interface RankingSeries {
  series: RankingSeriesItem[];
}
