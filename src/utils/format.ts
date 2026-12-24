/** 分類名の先頭に付いている絵文字を外す（データ側の表記は埋め込みなどでも使っている） */
export const plainLabel = (label: string): string => label.replace(/[\p{Extended_Pictographic}\uFE0F]/gu, '').trim();

export const formatDate = (raw: string): string => {
  const [y, m, d] = (raw || '').split('T')[0].split('-').map(Number);
  if (!y || !m || !d) return '随時';
  return y === new Date().getFullYear() ? `${m}月${d}日` : `${y}年${m}月${d}日`;
};

export const formatUsd = (value: number): string => {
  if (value >= 1_000_000) return `$${(value / 1_000_000).toFixed(1)}M`;
  if (value >= 1_000) return `$${Math.round(value / 1_000)}k`;
  return `$${Math.round(value).toLocaleString()}`;
};
