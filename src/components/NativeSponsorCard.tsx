import React from 'react';
import type { MarketItem } from '../types';

/**
 * 銘柄ページのスポンサー枠。
 *
 * AR-33・AR-35: 募集枠と問い合わせフォームは置かない。
 *   実際にスポンサーが付いた銘柄だけ「広告」と明示して出す。
 */
export const NativeSponsorCard: React.FC<{ item: MarketItem }> = ({ item }) => {
  const { sponsor } = item;
  if (!sponsor) return null;

  return (
    <aside className="sponsor">
      <p><b>広告</b>　この銘柄のスポンサー{sponsor.badgeText && `（${sponsor.badgeText}）`}</p>
      {sponsor.logoUrl && (
        <img src={sponsor.logoUrl} alt="" loading="lazy" onError={e => { e.currentTarget.style.display = 'none'; }} />
      )}
      <h3>{sponsor.name}</h3>
      <p>{sponsor.tagline}</p>
      {sponsor.description && <p>{sponsor.description}</p>}
      <a className="textlink" href={sponsor.actionUrl} target="_blank" rel="noopener noreferrer sponsored">
        {sponsor.actionText || '詳細を見る'}
      </a>
    </aside>
  );
};
