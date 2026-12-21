import type { MarketItem } from '../types';

/**
 * 「世界 vs 日本」の乖離を見出しに出してよい銘柄かどうかの判定。
 *
 * 乖離ランキングとヒーローは、見出しとして数字を強く打ち出す面なので、
 * 次の銘柄は候補から外す（一覧・詳細ページには残る）。
 *  - 世界側の実オッズが無い（国内独自の世論銘柄）。worldProbYes の 50 は既定値で、世界の数字ではない
 *  - 投票を締め切った・結果が確定した
 *  - 世界側がほぼ決着している（YES が 3% 未満／97% 超）。乖離が出ても「決着済みの話」にしかならない
 *  - 24 時間で 50pt 以上動いた。実需の変動より、取得異常や決着の反映の可能性が高い
 */
const NEAR_CERTAIN_LOW = 3;
const NEAR_CERTAIN_HIGH = 97;
const ANOMALOUS_24H_JUMP = 50;

export const isClosedForVoting = (ev: MarketItem): boolean =>
  Boolean(ev.isExpired) ||
  Boolean(ev.resolvedChoice) ||
  (Boolean(ev.endDate) && new Date(ev.endDate).getTime() < Date.now());

export const isSpreadEligible = (ev: MarketItem): boolean => {
  if (!ev.hasWorldOdds) return false;
  if (isClosedForVoting(ev)) return false;
  if (ev.worldProbYes < NEAR_CERTAIN_LOW || ev.worldProbYes > NEAR_CERTAIN_HIGH) return false;
  if (Math.abs(ev.probChange24h || 0) >= ANOMALOUS_24H_JUMP) return false;
  return true;
};
