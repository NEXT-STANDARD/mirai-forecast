import { supabase } from './supabaseClient';
import challengeData from '../content/challenge2027.json';

export type Choice = 'YES' | 'NO';

export interface ChallengeQuestion {
  id: string;
  slug: string;
  short: string;
  question: string;
  categoryLabel: string;
  context: string;
  criterion: string;
  source: string;
  endDate: string;
  isExpired?: boolean;
  result: Choice | null;
}

export const CHALLENGE = {
  path: `/${challengeData.path}`,
  url: `https://mirairadar.com/${challengeData.path}`,
  entryDeadline: challengeData.entryDeadline,
  questions: challengeData.questions as ChallengeQuestion[],
};

export const findChallengeQuestion = (eventId: string): ChallengeQuestion | undefined =>
  CHALLENGE.questions.find(q => q.id === eventId);

export const isEntryClosed = (now = Date.now()): boolean =>
  now > new Date(CHALLENGE.entryDeadline).getTime();

/**
 * 投票を受け付けられる設問の ID を返す。取得できなければ null。
 *
 * japan_vote_logs.event_id は events への外部キーなので、DB に行の無い設問へ投票すると
 * 保存に失敗する。画面だけ「投票済み」になるのを防ぐため、開始前に必ず確かめる。
 */
export async function fetchOpenQuestionIds(): Promise<Set<string> | null> {
  const { data, error } = await supabase
    .from('events')
    .select('id')
    .in('id', CHALLENGE.questions.map(q => q.id))
    .eq('is_active', true);
  if (error || !data) return null;
  return new Set(data.map(row => String((row as { id: string }).id)));
}

export interface Tally { yes: number; total: number }

/** 設問ごとの集計。行を全部読むと API の行数上限で欠けるため、件数だけを数えさせる。 */
export async function fetchTallies(): Promise<Record<string, Tally>> {
  const count = async (id: string, choice?: Choice): Promise<number | null> => {
    let query = supabase
      .from('japan_vote_logs')
      .select('id', { count: 'exact', head: true })
      .eq('event_id', id);
    if (choice) query = query.eq('choice', choice);
    const { count: n, error } = await query;
    return error ? null : n;
  };
  const rows = await Promise.all(CHALLENGE.questions.map(async q => {
    const [yes, total] = await Promise.all([count(q.id, 'YES'), count(q.id)]);
    return [q.id, yes, total] as const;
  }));
  return Object.fromEntries(
    rows.flatMap(([id, yes, total]) => (yes === null || total === null ? [] : [[id, { yes, total }]]))
  );
}

/** 予想を共有URLに載せる形。設問順に Y / N / -（未回答）を並べる。 */
export const encodeAnswers = (answers: Record<string, Choice>): string =>
  CHALLENGE.questions.map(q => (answers[q.id] === 'YES' ? 'Y' : answers[q.id] === 'NO' ? 'N' : '-')).join('');

export const decodeAnswers = (raw: string | null): Record<string, Choice> | null => {
  if (!raw || raw.length !== CHALLENGE.questions.length || !/^[YN-]+$/.test(raw) || /^-+$/.test(raw)) return null;
  return Object.fromEntries(
    CHALLENGE.questions.flatMap((q, i) => (raw[i] === '-' ? [] : [[q.id, raw[i] === 'Y' ? 'YES' : 'NO']]))
  ) as Record<string, Choice>;
};
