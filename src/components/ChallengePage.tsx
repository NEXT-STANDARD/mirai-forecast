import React, { useEffect, useMemo, useRef, useState } from 'react';
import { applySeoMetadata } from '../utils/seoHelper';
import { renderChallengeCard, cardToFile } from '../utils/challengeCard';
import { submitVote, type VoteOutcome } from '../services/supabaseClient';
import {
  CHALLENGE, decodeAnswers, encodeAnswers, fetchOpenQuestionIds, fetchTallies, isEntryClosed,
  type ChallengeQuestion, type Choice, type Tally,
} from '../services/challengeService';
import './challenge.css';

interface ChallengePageProps {
  userVotes: Record<string, Choice>;
  onVote: (id: string, choice: Choice) => Promise<VoteOutcome>;
  onBack: () => void;
}

// 送信に失敗した票。画面では投票済みになるので、再読み込みしても送り直せるように残す
const UNSENT_KEY = 'mirairadar_challenge_unsent';
const loadUnsent = (): Record<string, Choice> => {
  try {
    return JSON.parse(localStorage.getItem(UNSENT_KEY) || '{}') || {};
  } catch {
    return {};
  }
};

const canAnswer = (item: ChallengeQuestion, openIds: Set<string>): boolean => {
  const isExpired = Boolean(item.isExpired || (item.endDate && new Date(item.endDate).getTime() < Date.now()));
  return !isExpired && openIds.has(item.id);
};

export const ChallengePage: React.FC<ChallengePageProps> = ({ userVotes, onVote, onBack }) => {
  const [openIds, setOpenIds] = useState<Set<string> | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [started, setStarted] = useState(false);
  const [skipped, setSkipped] = useState<string[]>([]);
  const [tallies, setTallies] = useState<Record<string, Tally>>({});
  const [unsent, setUnsent] = useState<Record<string, Choice>>(loadUnsent);
  const [pending, setPending] = useState(0);
  const [resending, setResending] = useState(false);
  const [notice, setNotice] = useState('');
  const headingRef = useRef<HTMLHeadingElement>(null);

  const closed = isEntryClosed();
  const friend = useMemo(() => decodeAnswers(new URLSearchParams(window.location.search).get('a')), []);
  const answers = useMemo(
    () => Object.fromEntries(CHALLENGE.questions.flatMap(q => (userVotes[q.id] ? [[q.id, userVotes[q.id]]] : []))) as Record<string, Choice>,
    [userVotes]
  );
  const answeredCount = Object.keys(answers).length;
  const remaining = closed || !openIds
    ? []
    : CHALLENGE.questions.filter(q => !answers[q.id] && !skipped.includes(q.id) && canAnswer(q, openIds));
  const current = started ? remaining[0] : undefined;
  const hasMoreToAnswer = !closed && openIds !== null
    && CHALLENGE.questions.some(q => !answers[q.id] && canAnswer(q, openIds));
  const showResult = answeredCount > 0 && !current && (started || closed || (openIds !== null && !hasMoreToAnswer));

  const loadQuestions = () => {
    setLoadFailed(false);
    fetchOpenQuestionIds()
      .then(ids => (ids ? setOpenIds(ids) : setLoadFailed(true)))
      .catch(() => setLoadFailed(true));
  };

  useEffect(() => {
    applySeoMetadata({
      title: '2027年予想チャレンジ：10問でつくる、わたしの予想カード ｜ 未来レーダー',
      description: '大谷翔平のMVP、日経平均、猛暑、首相。2027年に起きることを10問、YESかNOで予想すると自分の予想カードができます。無料・登録不要。結果は年末に答え合わせ。',
      canonicalUrl: 'https://mirairadar.com/challenge-2027',
      ogImage: 'https://mirairadar.com/ogp-challenge-2027.png',
    });
    window.scrollTo({ top: 0 });
    loadQuestions();
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(UNSENT_KEY, JSON.stringify(unsent));
    } catch { /* 保存できない環境では、この画面を開いている間だけ送り直せる */ }
  }, [unsent]);

  // 票が届き終わってから数える。途中で数えると自分の票が入らない
  useEffect(() => {
    if (!showResult || pending > 0) return;
    let alive = true;
    fetchTallies().then(t => { if (alive) setTallies(t); }).catch(() => {});
    return () => { alive = false; };
  }, [showResult, pending, unsent]);

  // 設問が切り替わったことを読み上げソフトとキーボード操作に伝える
  useEffect(() => {
    if (started) headingRef.current?.focus();
  }, [current?.id, started, showResult]);

  const cardUrl = useMemo(
    () => (showResult ? renderChallengeCard(answers).toDataURL('image/png') : ''),
    [showResult, answers]
  );

  const answer = async (question: ChallengeQuestion, choice: Choice) => {
    setPending(n => n + 1);
    const outcome = await onVote(question.id, choice);
    if (outcome === 'failed') setUnsent(prev => ({ ...prev, [question.id]: choice }));
    setPending(n => n - 1);
  };

  const resend = async () => {
    setResending(true);
    for (const [id, choice] of Object.entries(unsent)) {
      if ((await submitVote(id, choice)) !== 'failed') {
        setUnsent(prev => Object.fromEntries(Object.entries(prev).filter(([key]) => key !== id)));
      }
    }
    setResending(false);
  };

  const shareUrl = `${CHALLENGE.url}?a=${encodeAnswers(answers)}`;
  const shareText = [
    '2027年に起きることを予想しました。',
    ...CHALLENGE.questions.filter(q => answers[q.id]).slice(0, 4).map(q => `・${q.short} → ${answers[q.id]}`),
    'あなたの予想は？',
    '#2027年予想',
  ].join('\n');

  const openX = () => window.open(
    `https://twitter.com/intent/tweet?text=${encodeURIComponent(shareText)}&url=${encodeURIComponent(shareUrl)}`,
    '_blank', 'noopener,noreferrer'
  );

  const shareWithImage = async () => {
    const file = await cardToFile(renderChallengeCard(answers));
    if (!file) return;
    try {
      await navigator.share({ files: [file], text: `${shareText}\n${shareUrl}` });
    } catch { /* 共有シートを閉じただけ */ }
  };
  const canShareImage = typeof navigator.canShare === 'function'
    && navigator.canShare({ files: [new File([''], 'card.png', { type: 'image/png' })] });

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setNotice('リンクをコピーしました');
    } catch {
      setNotice('コピーできませんでした');
    }
  };

  const compared = friend ? CHALLENGE.questions.filter(q => friend[q.id] && answers[q.id]) : [];
  const matched = compared.filter(q => friend![q.id] === answers[q.id]).length;
  const judged = CHALLENGE.questions.filter(q => q.result && answers[q.id]);
  const correct = judged.filter(q => q.result === answers[q.id]).length;

  if (current) {
    const number = CHALLENGE.questions.indexOf(current) + 1;
    return (
      <section className="challenge">
        <div className="challenge-progress">
          <span>第{number}問 / {CHALLENGE.questions.length}問</span>
          <progress max={CHALLENGE.questions.length} value={number - 1} aria-label="進み具合" />
        </div>
        <h1 ref={headingRef} tabIndex={-1} className="challenge-question">{current.question}</h1>
        <p className="challenge-context">{current.context}</p>
        <div className="challenge-choices">
          <button className="challenge-yes" onClick={() => answer(current, 'YES')}>YES</button>
          <button className="challenge-no" onClick={() => answer(current, 'NO')}>NO</button>
        </div>
        <p className="challenge-criterion">{current.criterion}判定は{current.source}によります。</p>
        <button className="challenge-link" onClick={() => setSkipped(prev => [...prev, current.id])}>この問いをとばす</button>
        <p className="challenge-note">答えは1問につき1回です。あとから変えられません。</p>
      </section>
    );
  }

  if (showResult) {
    return (
      <section className="challenge challenge-wide">
        <h1 ref={headingRef} tabIndex={-1} className="challenge-title">
          {judged.length > 0 ? `${judged.length}問中${correct}問、的中` : '予想カードができました'}
        </h1>
        {friend && compared.length > 0 && (
          <p className="challenge-friend">友だちと{compared.length}問中{matched}問が同じ予想でした。</p>
        )}
        <img className="challenge-card" src={cardUrl} width={1200} height={675} alt="わたしの2027年予想カード" loading="lazy"
          onError={e => { e.currentTarget.style.display = 'none'; }} />
        <div className="challenge-actions">
          <button className="challenge-primary" onClick={openX}>Xに投稿する</button>
          {canShareImage && <button className="challenge-secondary" onClick={shareWithImage}>画像つきで共有</button>}
          <a className="challenge-secondary" href={cardUrl} download="mirairadar-2027.png">画像を保存</a>
          <button className="challenge-secondary" onClick={copyLink}>リンクをコピー</button>
        </div>
        <p className="challenge-note" role="status">{notice || '共有リンクには10問の答えが入ります。開いた人は、自分の答えと比べられます。'}</p>

        {Object.keys(unsent).length > 0 && (
          <div className="challenge-warning" role="alert">
            <p>{Object.keys(unsent).length}問の答えを送信できませんでした。集計にはまだ入っていません。</p>
            <button className="challenge-secondary" onClick={resend} disabled={resending}>
              {resending ? '送信中…' : 'もう一度送る'}
            </button>
          </div>
        )}

        <h2 className="challenge-subtitle">みんなの予想</h2>
        <ul className="challenge-results">
          {CHALLENGE.questions.map(q => {
            const tally = tallies[q.id];
            // 3票未満では割合を出さない（サイト全体と同じ基準）
            const percent = tally && tally.total >= 3 ? Math.round((tally.yes / tally.total) * 100) : null;
            return (
              <li key={q.id}>
                <span className={`challenge-badge ${(answers[q.id] || 'none').toLowerCase()}`}>{answers[q.id] || '未回答'}</span>
                <span className="challenge-result-body">
                  <a href={`/market/${q.slug}`}>{q.question}</a>
                  <span>
                    {percent === null
                      ? `集計中（${tally ? `${tally.total}票。` : ''}3票から割合を表示）`
                      : `YES ${percent}%（${tally.total}票）`}
                    {q.result && `　結果は${q.result}`}
                  </span>
                  {percent !== null && <progress max={100} value={percent} aria-label={`YES ${percent}%`} />}
                </span>
              </li>
            );
          })}
        </ul>
        <div className="challenge-actions">
          {hasMoreToAnswer && (
            <button className="challenge-primary" onClick={() => { setSkipped([]); setStarted(true); }}>とばした問いに答える</button>
          )}
          <button className="challenge-secondary" onClick={onBack}>ほかの問いを見る</button>
        </div>
      </section>
    );
  }

  return (
    <section className="challenge">
      <h1 className="challenge-title">2027年、何が起きる？</h1>
      <p className="challenge-lead">
        大谷翔平のMVP、日経平均、猛暑、首相。10の問いにYESかNOで答えると、自分の予想カードができます。
      </p>
      {friend && !closed && (
        <p className="challenge-friend">友だちの予想が届いています。答え終わると、いくつ同じだったか分かります。</p>
      )}
      {closed ? (
        <p className="challenge-context">予想の受付は2027年1月31日で終わりました。</p>
      ) : loadFailed ? (
        <div className="challenge-warning" role="alert">
          <p>問いを読み込めませんでした。通信状況を確かめて、もう一度お試しください。</p>
          <button className="challenge-secondary" onClick={loadQuestions}>もう一度読み込む</button>
        </div>
      ) : openIds && !hasMoreToAnswer ? (
        <p className="challenge-context">問いを準備しています。少し時間をおいて開き直してください。</p>
      ) : (
        <button className="challenge-primary challenge-start" disabled={!openIds} onClick={() => setStarted(true)}>
          {!openIds ? '読み込み中…' : answeredCount > 0 ? `続きから答える（残り${CHALLENGE.questions.length - answeredCount}問）` : '予想をはじめる'}
        </button>
      )}
      <p className="challenge-note">無料、登録不要。お金やポイントは賭けません。受付は2027年1月31日まで、答え合わせは年末です。</p>
      <button className="challenge-link" onClick={onBack}>トップへ戻る</button>
    </section>
  );
};
