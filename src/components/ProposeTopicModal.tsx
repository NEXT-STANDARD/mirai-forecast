import React, { useState } from 'react';
import { supabase } from '../services/supabaseClient';
import type { CategoryType } from '../types';
import { plainLabel } from '../utils/format';
import { navClick } from '../utils/navClick';
import { Modal } from './Modal';
import { sendAdminNotification } from '../services/notificationService';

const CATEGORY_LABELS: Record<string, string> = {
  economy: '📊 経済・金利・暗号資産',
  tech: '⚡ AI・テック',
  politics: '🌐 国際・社会',
  sports: '⚾ スポーツ',
  entertainment: '🎬 エンタメ・カルチャー',
};

interface ProposeTopicModalProps {
  onClose: () => void;
  onOpenCreators: () => void;
}

export const ProposeTopicModal: React.FC<ProposeTopicModalProps> = ({ onClose, onOpenCreators }) => {
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<CategoryType>('economy');
  const [oracleUrl, setOracleUrl] = useState('');
  const [reason, setReason] = useState('');
  const [contributor, setContributor] = useState('');

  // 3大コンプライアンスチェック
  const [agreeElectionLaw, setAgreeElectionLaw] = useState(false);
  const [agreeNonGambling, setAgreeNonGambling] = useState(false);
  const [agreeNoDefamation, setAgreeNoDefamation] = useState(false);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const isFormValid =
    title.trim().length >= 8 &&
    reason.trim().length >= 10 &&
    agreeElectionLaw &&
    agreeNonGambling &&
    agreeNoDefamation;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isFormValid || isSubmitting) return;

    setIsSubmitting(true);
    setErrorMsg('');

    // タイトル末尾が「〜か？」で終わっているか整形
    let formattedTitle = title.trim();
    if (!formattedTitle.endsWith('か？') && !formattedTitle.endsWith('か?')) {
      if (formattedTitle.endsWith('か')) {
        formattedTitle += '？';
      } else {
        formattedTitle += 'か？';
      }
    }

    const newRecord = {
      id: `prop-${Date.now()}`,
      slug: `user-topic-${Date.now()}`,
      title_ja: formattedTitle,
      title_en: formattedTitle,
      question_ja: formattedTitle,
      question_en: `【ユーザー提案】提案者: ${contributor.trim() || '匿名'}${oracleUrl.trim() ? ` ｜ 判定オラクル: ${oracleUrl.trim()}` : ''} ｜ 背景: ${reason.trim()}`,
      category,
      category_label: CATEGORY_LABELS[category] || '💡 ユーザー提案',
      icon_url: '',
      end_date: `${new Date().getFullYear() + 1}-12-31`, // 仮の期日。審査で決める
      is_active: false, // ⭐️ 審査前は非公開（運営が承認すると公開）
      updated_at: new Date().toISOString(),
    };

    try {
      if (supabase) {
        const { error } = await supabase.from('events').insert(newRecord);
        if (error) throw error;
      }

      // 管理者へ即時メール通知（バックグラウンド非同期）
      sendAdminNotification({
        type: 'user_proposal',
        applicantName: contributor.trim() || '匿名',
        title: formattedTitle,
        oracleUrl: oracleUrl.trim(),
        reason: reason.trim(),
        category: CATEGORY_LABELS[category] || category,
        id: newRecord.id,
      }).catch((err) => console.warn('Notification dispatch warning:', err));

      setIsSuccess(true);
    } catch (err: any) {
      console.error('Failed to submit proposal:', err);
      setErrorMsg('送信に失敗しました。しばらく経ってから再度お試しください。');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isSuccess) {
    return (
      <Modal title="提案を受け付けました" onClose={onClose}>
        <p>ありがとうございます。運営が内容を審査し、承認されるとサイトに掲載されます。</p>
        <button className="pill" onClick={onClose}>閉じる</button>
      </Modal>
    );
  }

  return (
    <Modal title="問いを提案する" onClose={onClose} wide>
      <p>みんなに予想してほしい「まだ決まっていない未来のこと」を教えてください。審査を通ると、サイトに掲載されます。</p>
      <form className="form" onSubmit={handleSubmit}>
        <label className="field full"><span>問い（必須。YESかNOで答えられる「〜か？」の形）</span>
          <input type="text" placeholder="例：大谷翔平は今季60本塁打に到達するか？" value={title} onChange={e => setTitle(e.target.value)} maxLength={60} required />
        </label>
        <div className="field full" role="group" aria-label="分類"><span>分類</span>
          <div className="kinds">
            {Object.entries(CATEGORY_LABELS).map(([id, label]) => (
              <button type="button" key={id} aria-pressed={category === id} onClick={() => setCategory(id as CategoryType)}>{plainLabel(label)}</button>
            ))}
          </div>
        </div>
        <label className="field full"><span>気になる理由（必須、10文字以上）</span>
          <textarea rows={3} placeholder="例：直近の量産ペースがすさまじく、残り試合数と過去の記録からファンの間で意見が分かれているため。" value={reason} onChange={e => setReason(e.target.value)} maxLength={200} required />
        </label>
        <label className="field full"><span>結果を確かめられる公式発表のURL（推奨）</span>
          <input type="url" placeholder="例：https://www.mlb.com/stats" value={oracleUrl} onChange={e => setOracleUrl(e.target.value)} />
        </label>
        <label className="field full"><span>お名前またはXのアカウント名（任意。入力すると公開されます）</span>
          <input type="text" placeholder="例：@user_name" value={contributor} onChange={e => setContributor(e.target.value)} maxLength={30} />
        </label>
        <fieldset className="checks full">
          <legend>確認（すべて必須）</legend>
          <label><input type="checkbox" checked={agreeElectionLaw} onChange={e => setAgreeElectionLaw(e.target.checked)} />
            <span><strong>公職選挙法の遵守</strong>　日本国内の選挙期間中における特定候補者や政党の当選予測・人気投票ではありません（公職選挙法第138条の3に抵触する内容は採用しません）。</span></label>
          <label><input type="checkbox" checked={agreeNonGambling} onChange={e => setAgreeNonGambling(e.target.checked)} />
            <span><strong>賭けではないこと</strong>　本提案は金銭・財物を賭ける目的ではなく、完全無料の客観的な集合知・世論調査を目的とするものです。</span></label>
          <label><input type="checkbox" checked={agreeNoDefamation} onChange={e => setAgreeNoDefamation(e.target.checked)} />
            <span><strong>誹謗中傷・虚偽の禁止</strong>　個人への名誉毀損、差別、ハラスメント、または悪意ある虚偽情報の流布を目的とした内容ではありません。</span></label>
        </fieldset>
        {errorMsg && <p className="callout warning full" role="alert">{errorMsg}</p>}
        <button type="submit" className="pill full" disabled={!isFormValid || isSubmitting}>{isSubmitting ? '送信中…' : '同意して審査に出す'}</button>
      </form>
      <p className="ask-note">専門家の方には<a href="/creators" onClick={navClick(() => { onClose(); onOpenCreators(); })}>公認クリエイター制度</a>もあります。</p>
    </Modal>
  );
};
