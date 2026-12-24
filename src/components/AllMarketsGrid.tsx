import React, { useMemo, useState } from 'react';
import { UNIFIED_CATEGORIES, type CategoryType, type MarketItem } from '../types';
import { framingOf } from '../utils/probabilityLabel';
import { navClick } from '../utils/navClick';

interface AllMarketsGridProps {
  events: MarketItem[];
  userVotes: Record<string, 'YES' | 'NO'>;
  selectedCategory: CategoryType;
  onSelectCategory: (category: CategoryType) => void;
  onVote: (eventId: string, choice: 'YES' | 'NO') => void;
  onOpenDetail: (event: MarketItem) => void;
}

type SortOption = 'split' | 'gap' | 'volume' | 'moving';

// 最初に出す件数。横に2枚ぶん使う先頭の1枚と合わせて、3列がちょうど3段で埋まる
const INITIAL_COUNT = 8;

/** 分類名の先頭に付いている絵文字を外す（データ側の表記は他の画面でも使っている） */
const plainLabel = (label: string): string => label.replace(/[\p{Extended_Pictographic}\uFE0F]/gu, '').trim();

const formatDate = (raw: string): string => {
  const [y, m, d] = raw.split('T')[0].split('-').map(Number);
  if (!y || !m || !d) return '随時';
  return y === new Date().getFullYear() ? `${m}月${d}日` : `${y}年${m}月${d}日`;
};

/** 世界の予想が五分五分に近いほど小さい。世界の数字が無い問いは最後に回す */
const certainty = (ev: MarketItem): number => (ev.hasWorldOdds === false ? 100 : Math.abs(ev.worldProbYes - 50));

const worldJapanGap = (ev: MarketItem): number =>
  ev.japanVotes.total >= 3 && ev.hasWorldOdds !== false ? Math.abs(ev.worldProbYes - ev.japanVotes.percentYes) : -1;

const SORTS: Record<SortOption, { label: string; compare: (a: MarketItem, b: MarketItem) => number }> = {
  split: { label: '世界の予想が割れている順', compare: (a, b) => certainty(a) - certainty(b) },
  gap: { label: '世界と日本の差が大きい順', compare: (a, b) => worldJapanGap(b) - worldJapanGap(a) },
  volume: { label: '取引が多い順', compare: (a, b) => (b.volume24hUsd || 0) - (a.volume24hUsd || 0) },
  moving: { label: '24時間で動いた順', compare: (a, b) => Math.abs(b.probChange24h || 0) - Math.abs(a.probChange24h || 0) },
};

export const AllMarketsGrid: React.FC<AllMarketsGridProps> = ({
  events, userVotes, selectedCategory, onSelectCategory, onVote, onOpenDetail,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<SortOption>('split');
  const [showAll, setShowAll] = useState(false);

  const matched = useMemo(() => {
    const query = searchQuery.toLowerCase().trim();
    return events
      .filter(m => {
        if (selectedCategory === 'all') return true;
        if (selectedCategory === 'trending') return m.isTrending || m.volume24hUsd > 80000 || Math.abs(m.probChange24h) >= 6;
        return m.category === selectedCategory;
      })
      .filter(m => !query || [m.titleJa, m.questionJa, m.categoryLabel, m.slug || ''].some(t => t.toLowerCase().includes(query)))
      .sort(SORTS[sortBy].compare);
  }, [events, selectedCategory, searchQuery, sortBy]);

  const visible = showAll ? matched : matched.slice(0, INITIAL_COUNT);

  return (
    <section className="questions" id="questions">
      <div className="questions-head">
        <h2>世界はこう見ている。<br />あなたは？</h2>
        <p>世界最大の予測市場 Polymarket の確率を日本語で。日本のみんなの予想は、投票すると見られます。</p>
      </div>

      <div className="questions-tools">
        <nav className="kinds" aria-label="問いの分類">
          {UNIFIED_CATEGORIES.map(cat => (
            <button key={cat.id} aria-pressed={selectedCategory === cat.id} onClick={() => onSelectCategory(cat.id)}>
              {cat.id === 'all' ? 'すべて' : plainLabel(cat.label)}
            </button>
          ))}
        </nav>
        <input
          type="search"
          aria-label="問いを検索"
          placeholder="問いを検索"
          value={searchQuery}
          onChange={e => setSearchQuery(e.target.value)}
        />
        <select aria-label="並び順" value={sortBy} onChange={e => setSortBy(e.target.value as SortOption)}>
          {Object.entries(SORTS).map(([id, { label }]) => <option key={id} value={id}>{label}</option>)}
        </select>
      </div>

      <div className="tiles">
        {visible.map(event => {
          const userVote = userVotes[event.id] || userVotes[event.slug];
          const isExpired = Boolean(event.isExpired || (event.endDate && new Date(event.endDate).getTime() < Date.now()));
          const hasEnoughVotes = event.japanVotes.total >= 3;
          const subject = framingOf(event).subject;

          return (
            <article key={event.id} className="tile">
              <p className="tile-meta">{plainLabel(event.categoryLabel)}　{formatDate(event.endDate)}まで</p>
              <h3>
                <a href={`/market/${encodeURIComponent(event.slug || event.id)}`} onClick={navClick(() => onOpenDetail(event))}>
                  {event.titleJa || event.title}
                </a>
              </h3>
              <div className="tile-odds">
                {event.hasWorldOdds === false ? (
                  <span>日本だけの問いです</span>
                ) : (
                  <><span>世界の予想{subject && `（${subject}）`}</span><b>{event.worldProbYes}%</b></>
                )}
              </div>
              {userVote ? (
                <p className="tile-result">
                  <b className={`stamp ${userVote.toLowerCase()}`}>{userVote}</b>
                  <span>
                    {hasEnoughVotes
                      ? `日本の予想は YES ${event.japanVotes.percentYes}%（n=${event.japanVotes.total}）`
                      : `日本の予想は集計中（n=${event.japanVotes.total}、3票から表示）`}
                  </span>
                </p>
              ) : isExpired ? (
                <p className="tile-result">投票の受付は終わりました</p>
              ) : event.isElectionBlackout ? (
                <p className="tile-result">公選法第138条の3 遵守（選挙期間中受付休止）</p>
              ) : (
                <div className="tile-vote">
                  <button onClick={() => onVote(event.id, 'YES')} aria-label={`${event.titleJa} に YES`}>YES</button>
                  <button onClick={() => onVote(event.id, 'NO')} aria-label={`${event.titleJa} に NO`}>NO</button>
                </div>
              )}
            </article>
          );
        })}
      </div>

      {matched.length === 0 && (
        <div className="questions-more">
          <p>当てはまる問いが見つかりませんでした。</p>
          <button className="pill" onClick={() => { onSelectCategory('all'); setSearchQuery(''); }}>すべての問いを見る</button>
        </div>
      )}
      {!showAll && matched.length > INITIAL_COUNT && (
        <div className="questions-more">
          <button className="pill" onClick={() => setShowAll(true)}>残り{matched.length - INITIAL_COUNT}問も見る</button>
        </div>
      )}
    </section>
  );
};
