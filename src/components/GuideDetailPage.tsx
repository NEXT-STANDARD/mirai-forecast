import React, { useEffect } from 'react';
import { POLYMARKET_JAPAN_GUIDE as guide } from '../content/guides/polymarketJapan';
import type { MarketItem } from '../types';
import { applySeoMetadata } from '../utils/seoHelper';
import { pickGuideRelated } from '../utils/guideRelated';
import { formatDate, plainLabel } from '../utils/format';
import { framingOf } from '../utils/probabilityLabel';
import { navClick } from '../utils/navClick';
import { postOnX } from '../utils/postOnX';

interface GuideDetailPageProps {
  allEvents: MarketItem[];
  onSelectEvent: (market: MarketItem) => void;
}

/** 本文の **強調** だけを太字にする */
const withStrong = (text: string) =>
  text.split(/(\*\*.*?\*\*)/g).map((part, i) =>
    part.startsWith('**') && part.endsWith('**') ? <strong key={i}>{part.slice(2, -2)}</strong> : part);

export const GuideDetailPage: React.FC<GuideDetailPageProps> = ({ allEvents, onSelectEvent }) => {
  const url = `https://mirairadar.com/guide/${guide.slug}`;

  useEffect(() => {
    applySeoMetadata({ title: `${guide.title} ｜ 未来レーダー`, description: guide.description, canonicalUrl: url, ogType: 'article' });
  }, [url]);

  // AR-26: 記事の一覧は「優先」。掲載中でないものは飛ばし、掲載中の銘柄で補う（プリレンダーと同じ規則）
  const related = pickGuideRelated(guide.relatedMarketSlugs, allEvents);

  return (
    <article>
      <header className="page-head sky article-head">
        <h1>{guide.title}</h1>
        <p>{guide.subtitle}</p>
        <p className="fine">
          {guide.author}　公開 {guide.publishedAt}
          {guide.updatedAt && guide.updatedAt !== guide.publishedAt && `　更新 ${guide.updatedAt}`}　約{guide.readTimeMin}分
        </p>
      </header>

      <div className="band">
        <div className="prose">
          {guide.sections.map(section => (
            <section key={section.heading}>
              <h2>{section.heading}</h2>
              {section.content.map((p, i) => <p key={i}>{withStrong(p)}</p>)}
              {section.callout && (
                <div className={`callout ${section.callout.type === 'warning' ? 'warning' : ''}`}>
                  <b>{section.callout.title}</b>
                  <p>{section.callout.text}</p>
                </div>
              )}
            </section>
          ))}
          {/* AR-34: 出典 */}
          {guide.sources.length > 0 && (
            <section>
              <h2>出典</h2>
              <ul className="sources">
                {guide.sources.map(src => <li key={src.url}><a href={src.url} target="_blank" rel="noopener noreferrer">{src.label}</a></li>)}
              </ul>
            </section>
          )}
          <div className="actions">
            <button className="pill line" onClick={() => postOnX(`${guide.title}\n#未来レーダー #Polymarket`, url)}>この記事をXで共有する</button>
          </div>
        </div>
      </div>

      {related.length > 0 && (
        <section className="questions">
          <div className="questions-head">
            <h2>世界の予想を、<br />日本語で見てみる</h2>
            <p>登録不要、無料です。</p>
          </div>
          <div className="tiles even">
            {related.map(market => (
              <article key={market.id} className="tile">
                <p className="tile-meta">{plainLabel(market.categoryLabel)}　{formatDate(market.endDate)}まで</p>
                <h3>
                  <a href={`/market/${encodeURIComponent(market.slug || market.id)}`} onClick={navClick(() => onSelectEvent(market))}>{market.titleJa}</a>
                </h3>
                <div className="tile-odds">
                  {market.hasWorldOdds ? (
                    <><span>世界の予想{framingOf(market).subject && `（${framingOf(market).subject}）`}</span><b>{market.worldProbYes}%</b></>
                  ) : <span>世界の予想は取得できていません</span>}
                </div>
              </article>
            ))}
          </div>
        </section>
      )}
    </article>
  );
};
