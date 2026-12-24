import React from 'react';
import confetti from 'canvas-confetti';
import type { MarketItem } from '../types';
import { formatDate } from '../utils/format';
import { framingOf, positiveLabel } from '../utils/probabilityLabel';

interface VotePanelProps {
  event: MarketItem;
  userVote: 'YES' | 'NO' | null;
  onVote: (eventId: string, choice: 'YES' | 'NO') => void;
  onOpenShare: (event: MarketItem) => void;
}

/** 問いのページの投票欄。日本の結果は、投票した人と、受付が終わった問いでだけ見せる */
export const VotePanel: React.FC<VotePanelProps> = ({ event, userVote, onVote, onOpenShare }) => {
  const isExpired = Boolean(event.isExpired || (event.endDate && new Date(event.endDate).getTime() < Date.now()));
  const hasEnoughVotes = event.japanVotes.total >= 3;
  const { total, percentYes } = event.japanVotes;
  // 選択肢が3つ以上ある市場の本命の確率は、日本の YES と同じものを測っていないので差を出さない
  const canCompare = event.hasWorldOdds && hasEnoughVotes && framingOf(event).kind === 'yes';
  const gap = Math.abs(event.worldProbYes - percentYes);

  const vote = (choice: 'YES' | 'NO') => {
    onVote(event.id, choice);
    confetti({
      particleCount: 60, spread: 70, origin: { y: 0.6 }, disableForReducedMotion: true,
      colors: ['#2146ff', '#d62f15', '#ffa8cf', '#8fd8ff', '#ffffff'],
    });
  };

  if (!userVote && !isExpired) {
    if (event.isElectionBlackout) {
      return (
        <section className="vote">
          <h2>いまは投票を休んでいます</h2>
          <p>選挙公示から投開票までの期間中のため、公職選挙法第138条の3に沿って、新しい投票の受付を止めています。世界の予想（Polymarket）は見られます。</p>
        </section>
      );
    }
    return (
      <section className="vote">
        <h2>あなたの予想は？</h2>
        <div className="yesno">
          <button className="yes" onClick={() => vote('YES')}>YES</button>
          <button className="no" onClick={() => vote('NO')}>NO</button>
        </div>
        <p>投票すると、日本のみんなの予想（いま{total}票）が見られます。無料、登録不要。お金は賭けません。</p>
      </section>
    );
  }

  return (
    <section className="vote" aria-live="polite">
      {userVote ? (
        <h2>あなたの予想は <b className={`stamp ${userVote.toLowerCase()}`}>{userVote}</b></h2>
      ) : (
        <>
          <h2>投票の受付は終わりました</h2>
          <p>{formatDate(event.endDate)}で締め切りました。ここまでの集計は、これからも見られます。</p>
        </>
      )}
      <dl className="versus">
        {event.hasWorldOdds && (
          <div>
            <dt>世界 {positiveLabel(event)}</dt>
            <dd>{event.worldProbYes}%</dd>
            <progress max={100} value={event.worldProbYes} aria-hidden="true" />
          </div>
        )}
        <div className="japan">
          <dt>日本 YES</dt>
          <dd>{hasEnoughVotes ? <>{percentYes}%<small>（n={total}）</small></> : <small>集計中（n={total}、3票から表示）</small>}</dd>
          {hasEnoughVotes && <progress max={100} value={percentYes} aria-hidden="true" />}
        </div>
      </dl>
      {canCompare && <p>{gap === 0 ? '世界と日本の予想は、ぴったり同じです。' : `世界と日本の予想は、${gap}ポイント離れています。`}</p>}
      <button className="pill" onClick={() => onOpenShare(event)}>{userVote ? '予想を共有する' : 'この問いを共有する'}</button>
    </section>
  );
};
