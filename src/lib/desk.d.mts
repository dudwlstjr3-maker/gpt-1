export type DeskClimate = 'frost' | 'ice' | 'neutral' | 'ember' | 'flame';
export const DESK_CLIMATES: DeskClimate[];
export function deskClimate(score: number | null | undefined): DeskClimate;
export function deskExtent(score: number | null | undefined): number;
export function deskWeather(score: number | null | undefined): 'frost' | 'fire' | null;
export function deskFrostSvg(): string;
export const DESK_CHART: { w: number; h: number };
export interface DeskPoint {
  t: number;
  v: number;
  x: number;
  y: number;
}
export function deskHistory(
  history: { t: number; v: number | null }[] | null | undefined,
  end: number,
): { first: number; last: number; points: DeskPoint[] } | null;
export function deskNearest(points: { x: number }[], x: number): number;
export const DESK_BOARD_MARKETS: [string, string][];
export const DESK_BOARD_SORTS: [string, string][];
export function deskSort<T extends { id: string }>(items: T[], sort: string, changeOf: (id: string) => number | null | undefined): T[];
export const DESK_TEXT: {
  title: string;
  moodTitle: string;
  historyTitle: string;
  historyRange: string;
  boardTitle: string;
  factorsOpen: string;
  factorsClose: string;
  noHistory: string;
  noTrend: string;
};
