import React, { useEffect } from 'react';
import type { MarketItem, StreakData } from '../types';
import { calculateUserRank, RANK_TIERS } from '../utils/rankSystem';
import { applySeoMetadata } from '../utils/seoHelper';
import { positiveLabel } from '../utils/probabilityLabel';
import { navClick } from '../utils/navClick';
import { postOnX } from '../utils/postOnX';

interface ForecastHubPageProps {
  userVotes: Record<string, 'YES' | 'NO'>;
  events: MarketItem[];
  streak: StreakData;
  onOpenQuestions: () => void;
  onSelectEvent: (event: MarketItem) => void;
}

export const ForecastHubPage: React.FC<ForecastHubPageProps> = ({ userVotes, events, streak, onOpenQuestions, onSelectEvent }) => {
  useEffect(() => {
    applySeoMetadata({
      title: '自分の予想と予報士ランク ｜ 未来レーダー (MiraiRadar)',
      description: '未来レーダーで投票した問いの一覧と的中率、連続日数、投票数で上がる10段階の予報士ランク。記録はお使いのブラウザの中だけに保存されます。',
      // /forecast・/profile・/rankings が1コンポーネント。canonical は実パスから決める
      canonicalUrl: `https://mirairadar.com${['/forecast', '/profile', '/rankings'].includes(window.location.pathname) ? window.location.pathname : '/forecast'}`,
      ogType: 'website',
    });
  }, []);

  const votedCount = Object.keys(userVotes).length;
  const voted = Object.entries(userVotes).flatMap(([id, vote]) => {
    const event = events.find(e => e.id === id || e.slug === id);
    return event ? [{ event, vote }] : [];
  });
  const judged = voted.filter(({ event }) => event.resolvedChoice);
  const correct = judged.filter(({ event, vote }) => event.resolvedChoice === vote).length;
  const accuracy = judged.length > 0 ? Math.round((correct / judged.length) * 100) : null;
  const current = calculateUserRank(votedCount);

  const share = () => postOnX([
    `未来レーダーで${votedCount}問を予想しました。`,
    ...(accuracy !== null ? [`決着した${judged.length}問のうち${correct}問が的中（${accuracy}%）`] : []),
    `いまのランクは「${current.title}」`,
    '#未来レーダー',
  ].join('\n'), 'https://mirairadar.com/');

  return (
    <>
      <header className="page-head">
        <h1>自分の予想</h1>
        <dl className="stats">
          <div><dt>予想した問い</dt><dd>{votedCount}<small>問</small></dd></div>
          <div><dt>的中率</dt><dd>{accuracy === null ? <small>結果待ち</small> : <>{accuracy}<small>%（{judged.length}問中{correct}問）</small></>}</dd></div>
          <div><dt>連続日数</dt><dd>{votedCount > 0 ? streak.currentStreak : 0}<small>日（最高{votedCount > 0 ? streak.maxStreak : 0}日）</small></dd></div>
        </dl>
        <p className="fine">この記録は、お使いのブラウザの中だけに保存されています。</p>
      </header>

      <section className="band">
        <h2>予想した問い</h2>
        {voted.length === 0 ? (
          <>
            <p className="lead">まだ予想した問いがありません。気になる問いにYESかNOで答えると、ここに並びます。</p>
            <div className="actions"><a className="pill" href="/#questions" onClick={navClick(onOpenQuestions)}>問いを見に行く</a></div>
          </>
        ) : (
          <>
            <ul className="log">
              {voted.map(({ event, vote }) => (
                <li key={event.id}>
                  <div>
                    <a href={`/market/${encodeURIComponent(event.slug || event.id)}`} onClick={navClick(() => onSelectEvent(event))}>{event.titleJa || event.title}</a>
                    <span>
                      {event.hasWorldOdds ? `世界は${positiveLabel(event)} ${event.worldProbYes}%、` : ''}
                      {event.japanVotes.total >= 3 ? `日本はYES ${event.japanVotes.percentYes}%（n=${event.japanVotes.total}）` : `日本は集計中（n=${event.japanVotes.total}）`}
                      {event.resolvedChoice && `。結果は${event.resolvedChoice}で、${event.resolvedChoice === vote ? '的中' : '外れ'}`}
                    </span>
                  </div>
                  <b className={`stamp ${vote.toLowerCase()}`}>{vote}</b>
                </li>
              ))}
            </ul>
            <div className="actions"><button className="pill" onClick={share}>記録をXで共有する</button></div>
          </>
        )}
      </section>

      <section className="band pink">
        <h2>いまのランクは<br />「{current.title}」</h2>
        <p className="lead">{current.description}</p>
        <div className="rank-now">
          <progress max={100} value={current.progressPercent} aria-label="次のランクまでの進み" />
          <p>{current.isMaxLevel ? '最高ランクです。' : `あと${current.nextLevelExp - current.currentExp}問で、次のランクに上がります。`}</p>
        </div>
        <ol className="ranks">
          {RANK_TIERS.map(tier => (
            <li key={tier.level} className={votedCount >= tier.minVotes ? 'done' : ''} aria-current={tier.level === current.level || undefined}>
              <b>{tier.level}</b>
              <div><h3>{tier.title}</h3><p>{tier.minVotes === 0 ? 'はじめの一歩' : `${tier.minVotes}問から`}</p></div>
            </li>
          ))}
        </ol>
        <p className="fine">全国ランキングは、アカウント機能と合わせて公開する予定です。</p>
      </section>
    </>
  );
};
