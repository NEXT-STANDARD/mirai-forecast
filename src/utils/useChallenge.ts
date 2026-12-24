import { useCallback, useEffect, useMemo, useState } from 'react';
import { submitVote, type VoteOutcome } from '../services/supabaseClient';
import { CHALLENGE, fetchOpenQuestionIds, isEntryClosed, type ChallengeQuestion, type Choice } from '../services/challengeService';

// 送信に失敗した票。画面では投票済みになるので、再読み込みしても送り直せるように残す
const UNSENT_KEY = 'mirairadar_challenge_unsent';
const loadUnsent = (): Record<string, Choice> => {
  try {
    return JSON.parse(localStorage.getItem(UNSENT_KEY) || '{}') || {};
  } catch {
    return {};
  }
};

const saveUnsent = (votes: Record<string, Choice>) => {
  try {
    localStorage.setItem(UNSENT_KEY, JSON.stringify(votes));
  } catch { /* 保存できない環境では、この画面を開いている間だけ送り直せる */ }
};

/** 予想チャレンジの受付・回答・再送。トップと /challenge-2027 で同じ状態を使う */
export function useChallenge(
  userVotes: Record<string, Choice>,
  onVote: (id: string, choice: Choice) => Promise<VoteOutcome>
) {
  const [openIds, setOpenIds] = useState<Set<string> | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [unsent, setUnsent] = useState<Record<string, Choice>>(loadUnsent);
  const [pending, setPending] = useState(0);
  const [resending, setResending] = useState(false);
  const closed = isEntryClosed();

  const answers = useMemo(
    () => Object.fromEntries(
      CHALLENGE.questions.flatMap(q => (userVotes[q.id] ? [[q.id, userVotes[q.id]]] : []))
    ) as Record<string, Choice>,
    [userVotes]
  );

  const loadQuestions = useCallback(() => {
    setLoadFailed(false);
    fetchOpenQuestionIds()
      .then(ids => (ids ? setOpenIds(ids) : setLoadFailed(true)))
      .catch(() => setLoadFailed(true));
  }, []);
  useEffect(loadQuestions, [loadQuestions]);

  /** いま新しく答えられる設問か（締切・DB 未登録・回答済みを除く） */
  const isOpen = (item: ChallengeQuestion): boolean => {
    const isExpired = Boolean(item.isExpired || (item.endDate && new Date(item.endDate).getTime() < Date.now()));
    return !closed && !isExpired && !answers[item.id] && Boolean(openIds?.has(item.id));
  };

  const answer = async (question: ChallengeQuestion, choice: Choice) => {
    setPending(n => n + 1);
    const outcome = await onVote(question.id, choice);
    if (outcome === 'failed') {
      // 送信中に別の画面へ移ることがあるので、state の反映を待たずに書き残す
      const next = { ...loadUnsent(), [question.id]: choice };
      saveUnsent(next);
      setUnsent(next);
    }
    setPending(n => n - 1);
  };

  const resend = async () => {
    setResending(true);
    for (const [id, choice] of Object.entries(unsent)) {
      if ((await submitVote(id, choice)) !== 'failed') {
        const next = Object.fromEntries(Object.entries(loadUnsent()).filter(([key]) => key !== id));
        saveUnsent(next);
        setUnsent(next);
      }
    }
    setResending(false);
  };

  return {
    answers, answeredCount: Object.keys(answers).length, closed, isOpen,
    ready: openIds !== null, loadFailed, loadQuestions,
    answer, pending, unsent, unsentCount: Object.keys(unsent).length, resend, resending,
  };
}
