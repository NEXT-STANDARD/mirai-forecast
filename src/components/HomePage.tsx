import React, { useEffect, useState } from 'react';
import type { CategoryType, MarketItem } from '../types';
import type { VoteOutcome } from '../services/supabaseClient';
import { CHALLENGE, type Choice } from '../services/challengeService';
import { applySeoMetadata } from '../utils/seoHelper';
import { useChallenge } from '../utils/useChallenge';
import { CHALLENGE_ART, ChallengeArt } from './ChallengeArt';
import { ChallengeDialog } from './ChallengeDialog';
import { AllMarketsGrid } from './AllMarketsGrid';
import { TrackRecordTeaser } from './TrackRecordTeaser';

interface HomePageProps {
  events: MarketItem[];
  userVotes: Record<string, Choice>;
  onVote: (id: string, choice: Choice) => Promise<VoteOutcome>;
  selectedCategory: CategoryType;
  onSelectCategory: (category: CategoryType) => void;
  onOpenDetail: (event: MarketItem) => void;
  onOpenChallenge: () => void;
  onOpenTrackRecord: () => void;
}

/** 縦長の画面の絵は、幅390・高さ810の下絵の中での位置。見出しより下の絵は、間に入るボタンの分だけ下げる */
const phoneTop = (percent: number) => {
  const top = `${(percent * 8.1 / 3.9).toFixed(1)}vw`;
  return percent < 18 ? top : `calc(${top} + var(--action))`;
};

const placement = ({ desk, phone, tilt }: { desk: number[]; phone: number[]; tilt: number }) => ({
  '--x': `${desk[0]}%`, '--y': `${desk[1]}%`, '--w': `${desk[2]}%`,
  '--mx': `${phone[0]}%`, '--my': phoneTop(phone[1]), '--mw': `${phone[2]}%`,
  '--tilt': `${tilt}deg`,
}) as React.CSSProperties;

export const HomePage: React.FC<HomePageProps> = ({
  events, userVotes, onVote, selectedCategory, onSelectCategory, onOpenDetail, onOpenChallenge, onOpenTrackRecord,
}) => {
  const challenge = useChallenge(userVotes, onVote);
  const [currentId, setCurrentId] = useState<string | null>(null);
  const [skipped, setSkipped] = useState<string[]>([]);

  useEffect(() => {
    if (window.location.hash === '#questions') document.getElementById('questions')?.scrollIntoView();
    // 見つからない銘柄の URL でもこの画面を出すので、canonical をトップへ向けるのは / のときだけ
    if (window.location.pathname !== '/') return;
    applySeoMetadata({
      title: 'Polymarketの予測確率を日本語で ｜ 未来レーダー（MiraiRadar）',
      description: '世界最大の予測市場 Polymarket のリアルマネー確率を日本語で。日本の生活者投票と並べて、世界と日本のズレを見られます。登録不要・無料。賭けはありません。',
      canonicalUrl: 'https://mirairadar.com/',
    });
  }, []);

  const questions = CHALLENGE.questions;
  const current = questions.find(q => q.id === currentId);
  const remaining = questions.filter(q => challenge.isOpen(q));

  /** いまの問いの次から順に、まだ答えていない問いを探す。無ければ予想カードへ */
  const goNext = async (fromId: string, passed: string[], sent?: Promise<void>) => {
    const start = questions.findIndex(q => q.id === fromId);
    const next = [...questions.slice(start + 1), ...questions.slice(0, start)]
      .find(q => challenge.isOpen(q) && !passed.includes(q.id));
    if (next) {
      setCurrentId(next.id);
      return;
    }
    setCurrentId(null);
    setSkipped([]);
    await sent;
    if (passed.length === 0) onOpenChallenge();
  };

  const start = () => {
    // 締切後や全問回答後は予想カードの画面が続きを案内する
    if (challenge.closed || (challenge.ready && remaining.length === 0)) return onOpenChallenge();
    setSkipped([]);
    setCurrentId((remaining[0] ?? questions.find(q => !challenge.answers[q.id]) ?? questions[0]).id);
  };

  const action = challenge.closed || challenge.answeredCount === questions.length
    ? '予想カードを見る'
    : challenge.answeredCount > 0 ? `続きから答える（残り${questions.length - challenge.answeredCount}問）` : '10問に答える';

  return (
    <>
      <section className="hero">
        <h1>2027年、<br />何が起きる？</h1>
        <p className="hero-lead">
          {challenge.closed
            ? '10問の予想は受付を終えました。答え合わせは2027年末です。'
            : '気になる絵を選んで、YESかNOで予想。10問そろうと、あなたの予想カードができます。'}
        </p>
        {questions.map(q => {
          const art = CHALLENGE_ART[q.id];
          const given = challenge.answers[q.id];
          if (!art) return null;
          return (
            <button
              key={q.id}
              className="hero-art"
              style={placement(art)}
              aria-label={`${art.label}。${q.question}${given ? `（回答済み：${given}）` : ''}`}
              onClick={() => { setSkipped([]); setCurrentId(q.id); }}
            >
              <ChallengeArt id={q.id} />
              {given && <span className={`stamp ${given.toLowerCase()}`}>{given}</span>}
            </button>
          );
        })}
        <div className="hero-action">
          <button className="pill big" onClick={start}>{action}</button>
          {challenge.unsentCount > 0 ? (
            <p role="alert">
              {challenge.unsentCount}問の答えを送信できませんでした。
              <button className="textlink" onClick={challenge.resend} disabled={challenge.resending}>
                {challenge.resending ? '送信中…' : 'もう一度送る'}
              </button>
            </p>
          ) : (
            <p>無料、登録不要。お金やポイントは賭けません。</p>
          )}
        </div>
      </section>

      {current && (
        <ChallengeDialog
          question={current}
          challenge={challenge}
          onAnswer={choice => {
            void goNext(current.id, skipped, challenge.answer(current, choice));
          }}
          onSkip={() => {
            const passed = [...skipped, current.id];
            setSkipped(passed);
            void goNext(current.id, passed);
          }}
          onClose={() => setCurrentId(null)}
        />
      )}

      <AllMarketsGrid
        events={events}
        userVotes={userVotes}
        selectedCategory={selectedCategory}
        onSelectCategory={onSelectCategory}
        onVote={onVote}
        onOpenDetail={onOpenDetail}
      />

      <TrackRecordTeaser onOpen={onOpenTrackRecord} />
    </>
  );
};
