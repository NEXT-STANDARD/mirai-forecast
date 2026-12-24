import React, { useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import { CHALLENGE, type ChallengeQuestion, type Choice } from '../services/challengeService';
import { keepTogether } from './ChallengeArt';
import type { useChallenge } from '../utils/useChallenge';

interface ChallengeDialogProps {
  question: ChallengeQuestion;
  challenge: ReturnType<typeof useChallenge>;
  onAnswer: (choice: Choice) => void;
  onSkip: () => void;
  onClose: () => void;
}

/** トップの絵を選んだときに開く、1問ぶんの回答欄 */
export const ChallengeDialog: React.FC<ChallengeDialogProps> = ({ question, challenge, onAnswer, onSkip, onClose }) => {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  // 次の問いに切り替わったことを読み上げソフトとキーボード操作に伝える
  useEffect(() => { headingRef.current?.focus(); }, [question.id]);

  const given = challenge.answers[question.id];

  return (
    <dialog
      ref={dialogRef}
      className="ask"
      aria-labelledby="ask-title"
      onClose={onClose}
      onClick={e => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className="ask-body">
        <div className="ask-top">
          <span>答えた数 {challenge.answeredCount} / {CHALLENGE.questions.length}</span>
          <button className="ask-close" aria-label="閉じる" onClick={onClose}><X size={22} strokeWidth={3} /></button>
        </div>
        <h2 id="ask-title" ref={headingRef} tabIndex={-1}>{keepTogether(question.question)}</h2>
        <p>{question.context}</p>

        {given ? (
          <>
            <p className="ask-given">あなたの答えは <b className={`stamp ${given.toLowerCase()}`}>{given}</b></p>
            <a className="pill" href={`/market/${question.slug}`}>この問いのページを見る</a>
          </>
        ) : challenge.loadFailed ? (
          <div role="alert">
            <p>問いを読み込めませんでした。通信状況を確かめて、もう一度お試しください。</p>
            <button className="pill" onClick={challenge.loadQuestions}>もう一度読み込む</button>
          </div>
        ) : challenge.closed || (challenge.ready && !challenge.isOpen(question)) ? (
          <p className="ask-given">{challenge.closed ? '予想の受付は2027年1月31日で終わりました。' : 'この問いは、いま受け付けていません。'}</p>
        ) : (
          <>
            <div className="yesno">
              <button className="yes" disabled={!challenge.ready} onClick={() => onAnswer('YES')}>YES</button>
              <button className="no" disabled={!challenge.ready} onClick={() => onAnswer('NO')}>NO</button>
            </div>
            <p className="ask-note">{question.criterion}判定は{question.source}によります。答えは1問につき1回で、あとから変えられません。</p>
            <button className="textlink" onClick={onSkip}>この問いをとばす</button>
          </>
        )}
      </div>
    </dialog>
  );
};
