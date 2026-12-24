import React from 'react';
import { CHALLENGE, isEntryClosed, type Choice } from '../services/challengeService';
import './challenge.css';

interface ChallengeBannerProps {
  userVotes: Record<string, Choice>;
  onOpen: () => void;
}

export const ChallengeBanner: React.FC<ChallengeBannerProps> = ({ userVotes, onOpen }) => {
  const total = CHALLENGE.questions.length;
  const answered = CHALLENGE.questions.filter(q => userVotes[q.id]).length;
  if (isEntryClosed() && answered === 0) return null;

  const action = answered === total || isEntryClosed()
    ? '予想カードを見る'
    : answered > 0 ? `続きから（残り${total - answered}問）` : '10問に答える';

  return (
    <a
      href={CHALLENGE.path}
      className="challenge-banner"
      onClick={e => {
        if (e.metaKey || e.ctrlKey || e.shiftKey) return;
        e.preventDefault();
        onOpen();
      }}
    >
      <span className="challenge-banner-copy">
        <strong>2027年、何が起きる？</strong>
        <span>10問に答えると、自分の予想カードができます。</span>
      </span>
      <span className="challenge-banner-action">{action}</span>
    </a>
  );
};
