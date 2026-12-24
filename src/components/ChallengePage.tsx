import React, { useEffect, useMemo, useRef, useState } from 'react';
import { applySeoMetadata } from '../utils/seoHelper';
import { renderChallengeCard, cardToFile } from '../utils/challengeCard';
import { useChallenge } from '../utils/useChallenge';
import type { VoteOutcome } from '../services/supabaseClient';
import { CHALLENGE, decodeAnswers, encodeAnswers, fetchTallies, type Choice, type Tally } from '../services/challengeService';
import { CHALLENGE_ART, ChallengeArt, keepTogether } from './ChallengeArt';

interface ChallengePageProps {
  userVotes: Record<string, Choice>;
  onVote: (id: string, choice: Choice) => Promise<VoteOutcome>;
  onBack: () => void;
}

export const ChallengePage: React.FC<ChallengePageProps> = ({ userVotes, onVote, onBack }) => {
  const challenge = useChallenge(userVotes, onVote);
  const { answers, answeredCount, closed, ready, pending, unsent } = challenge;
  const [started, setStarted] = useState(false);
  const [skipped, setSkipped] = useState<string[]>([]);
  const [tallies, setTallies] = useState<Record<string, Tally>>({});
  const [card, setCard] = useState<{ url: string; file: File | null } | null>(null);
  const [notice, setNotice] = useState('');
  const headingRef = useRef<HTMLHeadingElement>(null);

  const friend = useMemo(() => decodeAnswers(new URLSearchParams(window.location.search).get('a')), []);
  const open = CHALLENGE.questions.filter(q => challenge.isOpen(q));
  const current = started ? open.find(q => !skipped.includes(q.id)) : undefined;
  const hasMoreToAnswer = open.length > 0;
  const showResult = answeredCount > 0 && !current && (
    started || closed || answeredCount === CHALLENGE.questions.length || (ready && !hasMoreToAnswer)
  );

  useEffect(() => {
    applySeoMetadata({
      title: '2027年予想チャレンジ：10問でつくる、わたしの予想カード ｜ 未来レーダー',
      description: '大谷翔平のMVP、日経平均、猛暑、首相。2027年に起きることを10問、YESかNOで予想すると自分の予想カードができます。無料・登録不要。結果は年末に答え合わせ。',
      canonicalUrl: 'https://mirairadar.com/challenge-2027',
      ogImage: 'https://mirairadar.com/ogp-challenge-2027.png',
    });
    window.scrollTo({ top: 0 });
  }, []);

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

  // 共有シートは押した直後にしか開けないので、画像はボタンを押される前に作っておく
  useEffect(() => {
    if (!showResult) return;
    let alive = true;
    renderChallengeCard(answers).then(async canvas => {
      const file = await cardToFile(canvas);
      if (alive) setCard({ url: canvas.toDataURL('image/png'), file });
    });
    return () => { alive = false; };
  }, [showResult, answers]);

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
    if (!card?.file) return;
    try {
      await navigator.share({ files: [card.file], text: `${shareText}\n${shareUrl}` });
    } catch { /* 共有シートを閉じただけ */ }
  };
  const canShareImage = Boolean(card?.file) && typeof navigator.canShare === 'function'
    && navigator.canShare({ files: [card!.file!] });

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
      <section className="play" style={{ background: CHALLENGE_ART[current.id]?.field }}>
        <div className="play-progress">
          <span>第{number}問 / {CHALLENGE.questions.length}問</span>
          <progress max={CHALLENGE.questions.length} value={answeredCount} aria-label="答えた数" />
        </div>
        <div className="play-art" key={current.id}><ChallengeArt id={current.id} /></div>
        <div className="play-body">
          <h1 ref={headingRef} tabIndex={-1}>{keepTogether(current.question)}</h1>
          <p>{current.context}</p>
          <div className="yesno">
            <button className="yes" onClick={() => challenge.answer(current, 'YES')}>YES</button>
            <button className="no" onClick={() => challenge.answer(current, 'NO')}>NO</button>
          </div>
          <p className="ask-note">{current.criterion}判定は{current.source}によります。答えは1問につき1回で、あとから変えられません。</p>
          <button className="textlink" onClick={() => setSkipped(prev => [...prev, current.id])}>この問いをとばす</button>
        </div>
      </section>
    );
  }

  if (showResult) {
    return (
      <section className="result">
        <h1 ref={headingRef} tabIndex={-1}>
          {judged.length > 0 ? `${judged.length}問中${correct}問、的中` : '予想カードができました'}
        </h1>
        {friend && compared.length > 0 && (
          <p className="friend">友だちと{compared.length}問中{matched}問が同じ予想でした。</p>
        )}
        <div className="result-card">
          {card ? (
            <img src={card.url} width={1200} height={675} alt="わたしの2027年予想カード" loading="lazy"
              onError={e => { e.currentTarget.style.display = 'none'; }} />
          ) : <p>カードを作っています…</p>}
        </div>
        <div className="result-actions">
          <button className="pill big" onClick={openX}>Xに投稿する</button>
          {canShareImage && <button className="pill line" onClick={shareWithImage}>画像つきで共有</button>}
          {card && <a className="pill line" href={card.url} download="mirairadar-2027.png">画像を保存</a>}
          <button className="pill line" onClick={copyLink}>リンクをコピー</button>
        </div>
        <p role="status">{notice || '共有リンクには10問の答えが入ります。開いた人は、自分の答えと比べられます。'}</p>

        {challenge.unsentCount > 0 && (
          <div className="notice" role="alert">
            <p>{challenge.unsentCount}問の答えを送信できませんでした。集計にはまだ入っていません。</p>
            <button className="pill" onClick={challenge.resend} disabled={challenge.resending}>
              {challenge.resending ? '送信中…' : 'もう一度送る'}
            </button>
          </div>
        )}

        <h2>みんなの予想</h2>
        <ul className="result-list">
          {CHALLENGE.questions.map(q => {
            const tally = tallies[q.id];
            // 3票未満では割合を出さない（サイト全体と同じ基準）
            const percent = tally && tally.total >= 3 ? Math.round((tally.yes / tally.total) * 100) : null;
            const given = answers[q.id];
            return (
              <li key={q.id}>
                <ChallengeArt id={q.id} />
                <div>
                  <a href={`/market/${q.slug}`}>{q.question}</a>
                  {percent !== null && <progress max={100} value={percent} aria-label={`YES ${percent}%`} />}
                  <span>
                    {percent === null
                      ? `集計中（${tally ? `${tally.total}票。` : ''}3票から割合を表示）`
                      : `YES ${percent}%（${tally.total}票）`}
                    {q.result && `　結果は${q.result}`}
                  </span>
                </div>
                <b className={`stamp ${given ? given.toLowerCase() : 'none'}`}>{given || '未回答'}</b>
              </li>
            );
          })}
        </ul>
        <div className="result-actions">
          {hasMoreToAnswer && (
            <button className="pill" onClick={() => { setSkipped([]); setStarted(true); }}>とばした問いに答える</button>
          )}
          <button className="pill line" onClick={onBack}>ほかの問いを見る</button>
        </div>
      </section>
    );
  }

  return (
    <section className="intro">
      <div className="intro-arts" aria-hidden="true">
        {CHALLENGE.questions.map(q => <ChallengeArt key={q.id} id={q.id} />)}
      </div>
      <h1>2027年、<br />何が起きる？</h1>
      <p>大谷翔平のMVP、日経平均、猛暑、首相。10の問いにYESかNOで答えると、自分の予想カードができます。</p>
      {friend && !closed && (
        <p className="friend">友だちの予想が届いています。答え終わると、いくつ同じだったか分かります。</p>
      )}
      {closed ? (
        <p><b>予想の受付は2027年1月31日で終わりました。</b></p>
      ) : challenge.loadFailed ? (
        <div className="notice" role="alert">
          <p>問いを読み込めませんでした。通信状況を確かめて、もう一度お試しください。</p>
          <button className="pill" onClick={challenge.loadQuestions}>もう一度読み込む</button>
        </div>
      ) : ready && !hasMoreToAnswer ? (
        <p><b>問いを準備しています。少し時間をおいて開き直してください。</b></p>
      ) : (
        <button className="pill big" disabled={!ready} onClick={() => setStarted(true)}>
          {!ready ? '読み込み中…' : answeredCount > 0 ? `続きから答える（残り${CHALLENGE.questions.length - answeredCount}問）` : '予想をはじめる'}
        </button>
      )}
      <p>無料、登録不要。お金やポイントは賭けません。受付は2027年1月31日まで、答え合わせは年末です。</p>
      <button className="textlink" onClick={onBack}>トップへ戻る</button>
    </section>
  );
};
