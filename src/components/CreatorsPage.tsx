import React, { useState, useEffect } from 'react';
import { applySeoMetadata } from '../utils/seoHelper';
import { supabase } from '../services/supabaseClient';
import type { CategoryType } from '../types';
import { sendAdminNotification } from '../services/notificationService';

interface CreatorsPageProps {
  onOpenPropose: () => void;
}

export const CreatorsPage: React.FC<CreatorsPageProps> = ({ onOpenPropose }) => {
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<CategoryType>('economy');
  const [endDate, setEndDate] = useState('2026-12-31');
  const [oracleUrl, setOracleUrl] = useState('');
  const [reason, setReason] = useState('');
  const [contributor, setContributor] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [profileUrl, setProfileUrl] = useState('');
  const [expertise, setExpertise] = useState('');

  // 3大上場基準チェック
  const [agreeOracle, setAgreeOracle] = useState(false);
  const [agreeNeutrality, setAgreeNeutrality] = useState(false);
  const [agreeNoDefamation, setAgreeNoDefamation] = useState(false);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    applySeoMetadata({
      title: '公認クリエイター制度 ＆ 独自銘柄エコシステム ｜ 未来レーダー',
      description: '専門家・アナリスト・ジャーナリスト向け公認予測クリエイター制度と、独自銘柄の申請基準のご案内（申請の受付は現在停止中）。',
      canonicalUrl: 'https://mirairadar.com/creators',
      ogType: 'article',
    });
  }, []);

  // 申請はいま受け付けていない。申請者の氏名・メールが、誰でも読める events テーブル（question_en）に
  // 書き込まれる作りになっていたため（AR-31）。非公開の保存先と通知ができるまで止める
  const APPLICATIONS_OPEN = false;

  const isFormValid =
    APPLICATIONS_OPEN &&
    contributor.trim().length >= 2 &&
    contactEmail.trim().includes('@') &&
    profileUrl.trim().length >= 5 &&
    expertise.trim().length >= 2 &&
    title.trim().length >= 8 &&
    oracleUrl.trim().length >= 10 &&
    reason.trim().length >= 10 &&
    agreeOracle &&
    agreeNeutrality &&
    agreeNoDefamation;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isFormValid || isSubmitting) return;

    setIsSubmitting(true);
    setErrorMsg('');

    let formattedTitle = title.trim();
    if (!formattedTitle.endsWith('か？') && !formattedTitle.endsWith('か?')) {
      if (formattedTitle.endsWith('か')) {
        formattedTitle += '？';
      } else {
        formattedTitle += 'か？';
      }
    }

    const categoryLabels: Record<string, string> = {
      economy: '📊 経済・金利・暗号資産',
      tech: '⚡ AI・テック',
      politics: '🌐 国際・社会',
      sports: '⚾ スポーツ',
      entertainment: '🎬 エンタメ・カルチャー',
    };

    const newRecordId = `creator-app-${Date.now()}`;
    const newRecord = {
      id: newRecordId,
      slug: `creator-topic-${Date.now()}`,
      title_ja: formattedTitle,
      title_en: formattedTitle,
      question_ja: formattedTitle,
      question_en: `【公認クリエイター申請】申請者: ${contributor.trim()} ｜ メール: ${contactEmail.trim()} ｜ 専門領域: ${expertise.trim()} ｜ 実績URL: ${profileUrl.trim()} ｜ 判定オラクル: ${oracleUrl.trim()} ｜ 背景: ${reason.trim()}`,
      category,
      category_label: categoryLabels[category] || '🌟 公認クリエイター申請',
      icon_url: '',
      end_date: endDate || '2026-12-31',
      is_active: false, // 運営審査キューに格納
      updated_at: new Date().toISOString(),
    };

    try {
      if (supabase) {
        const { error } = await supabase.from('events').insert(newRecord);
        if (error) throw error;
      }

      // 管理者へ即時メール通知を送信（バックグラウンド非同期）
      sendAdminNotification({
        type: 'creator_application',
        applicantName: contributor.trim(),
        contactEmail: contactEmail.trim(),
        profileUrl: profileUrl.trim(),
        expertise: expertise.trim(),
        title: formattedTitle,
        oracleUrl: oracleUrl.trim(),
        reason: reason.trim(),
        category: categoryLabels[category] || category,
        id: newRecordId,
      }).catch((err) => console.warn('Notification dispatch warning:', err));

      setIsSuccess(true);
    } catch (err: any) {
      console.error('Failed to submit creator proposal:', err);
      setErrorMsg('申請の送信に失敗しました。しばらく経ってから再度お試しください。');
    } finally {
      setIsSubmitting(false);
    }
  };

  const resetForm = () => {
    setTitle('');
    setOracleUrl('');
    setReason('');
    setContributor('');
    setContactEmail('');
    setProfileUrl('');
    setExpertise('');
    setAgreeOracle(false);
    setAgreeNeutrality(false);
    setAgreeNoDefamation(false);
    setIsSuccess(false);
    setErrorMsg('');
  };

  return (
    <>
      <header className="page-head red">
        <h1>あなたの問いが、<br />日本の予想になる。</h1>
        <p>専門分野の研究者、ジャーナリスト、アナリストに問いを立ててもらい、世界と日本の見方の違いを見えるようにする「公認クリエイター制度」です。</p>
        <p><b>公認クリエイターの申請は、いま受け付けていません。</b>問いの提案は、どなたでもできます。</p>
        <button className="pill" onClick={onOpenPropose}>問いを提案する</button>
      </header>

      <section className="band">
        <h2>3つの参加のしかた</h2>
        <div className="columns three">
          <div>
            <h3>だれでも</h3>
            <p>登録不要、無料で問いを提案できます。運営の審査を通ると掲載されます。</p>
            <ul><li>採用時に提案者のお名前を表示</li><li>自分の問いをSNSで広められる</li></ul>
          </div>
          <div>
            <h3>認定クリエイター（審査制）</h3>
            <p>AI、経済、防衛、スポーツなど、特定の分野に詳しい方。月に最大5本の問いを立てられます。</p>
            <ul><li>認証グリーンバッジ</li><li>問いのページにお名前を掲載</li></ul>
          </div>
          <div>
            <h3>公認フェロー（招待制）</h3>
            <p>業界の第一人者として、問いを優先して掲載します。</p>
            <ul><li>優先審査</li><li>公式Xやメディアの特集に掲載</li></ul>
          </div>
        </div>
      </section>

      <section className="band sky">
        <h2>問いの審査基準</h2>
        <div className="columns three">
          <div><h3>公式の発表で確かめられる</h3><p>官公庁、公的機関、上場企業、主催者の発表など、期日が来たときに判定で争いにならない公式のURLを、あらかじめ指定してください。</p></div>
          <div><h3>事実を聞いている</h3><p>「〜は良い政策か？」のような主観的な誘導ではなく、「○年○月までに〜が成立するか？」という、YESかNOで決まる形にします。</p></div>
          <div><h3>人を傷つけない</h3><p>個人の名誉毀損、プライバシー侵害、生死に関わるゴシップ、公職選挙法違反を誘発するテーマは採用しません。</p></div>
        </div>
      </section>

      <section className="band">
        <h2>公認クリエイターの申請</h2>
        {isSuccess ? (
          <div className="prose" role="status">
            <h3>申請を受け付けました</h3>
            <p>実績のURLと問いを審査し、結果を <strong>{contactEmail}</strong> 宛にご連絡します。</p>
            <button type="button" className="pill line" onClick={resetForm}>続けて別の申請を送る</button>
          </div>
        ) : (
          <>
            {!APPLICATIONS_OPEN && (
              <p className="callout warning">
                公認クリエイターの申請は、現在受け付けていません。申請内容を安全に保管する仕組みを整えてから再開します。下のフォームは記入例としてご覧ください（送信はできません）。
              </p>
            )}
            <form className="form" onSubmit={handleSubmit}>
              <label className="field"><span>お名前または活動名（必須）</span>
                <input type="text" value={contributor} onChange={e => setContributor(e.target.value)} placeholder="例：山田 太郎 / @yamada_analyst" />
              </label>
              <label className="field"><span>メールアドレス（必須、審査結果の連絡用）</span>
                <input type="email" value={contactEmail} onChange={e => setContactEmail(e.target.value)} placeholder="例：creator@example.com" />
              </label>
              <label className="field"><span>実績やプロフィールのURL（必須。X、note、執筆記事など）</span>
                <input type="url" value={profileUrl} onChange={e => setProfileUrl(e.target.value)} placeholder="例：https://x.com/username" />
              </label>
              <label className="field"><span>主な専門領域（必須）</span>
                <input type="text" value={expertise} onChange={e => setExpertise(e.target.value)} placeholder="例：マクロ経済・金利政策" />
              </label>
              <label className="field full"><span>最初に立てたい問い（必須、8文字以上。「〜か？」の形）</span>
                <input type="text" value={title} onChange={e => setTitle(e.target.value)} placeholder="例：日銀の政策金利は、期日までに0.75%以上に引き上げられるか？" />
              </label>
              <label className="field"><span>分類</span>
                <select value={category} onChange={e => setCategory(e.target.value as CategoryType)}>
                  <option value="economy">経済・金利・暗号資産</option>
                  <option value="tech">AI・テック</option>
                  <option value="politics">国際・社会</option>
                  <option value="sports">スポーツ</option>
                  <option value="entertainment">エンタメ・カルチャー</option>
                </select>
              </label>
              <label className="field"><span>判定する期日</span>
                <input type="date" value={endDate} onChange={e => setEndDate(e.target.value)} />
              </label>
              <label className="field full"><span>判定に使う公式発表のURL（必須）</span>
                <input type="url" value={oracleUrl} onChange={e => setOracleUrl(e.target.value)} placeholder="例：https://www.boj.or.jp/mopo/mpmsche_min/index.htm" />
              </label>
              <label className="field full"><span>提案の理由と背景（必須、10文字以上）</span>
                <textarea rows={3} value={reason} onChange={e => setReason(e.target.value)} placeholder="なぜいま問うのか、世論や市場の見方がどう分かれているか" />
              </label>
              <fieldset className="checks full">
                <legend>審査基準への同意（すべて必須）</legend>
                <label><input type="checkbox" checked={agreeOracle} onChange={e => setAgreeOracle(e.target.checked)} />
                  <span><strong>客観的な判定への同意</strong>　指定した判定URLに基づき、主観的解釈や私的都合を排した客観的結果判定が行われることに同意します。</span></label>
                <label><input type="checkbox" checked={agreeNeutrality} onChange={e => setAgreeNeutrality(e.target.checked)} />
                  <span><strong>中立性・非賭博の誓約</strong>　本申請は金銭・財物を賭ける目的ではなく、完全無料の公共インテリジェンス・世論調査であり、公職選挙法等に違反しない中立な事実判定であることを誓約します。</span></label>
                <label><input type="checkbox" checked={agreeNoDefamation} onChange={e => setAgreeNoDefamation(e.target.checked)} />
                  <span><strong>非誹謗中傷・公共性の保証</strong>　特定個人の名誉を傷つける内容、私生活の暴露、および不当な差別の意図を含まない公共の問いであることを保証します。</span></label>
              </fieldset>
              {errorMsg && <p className="callout warning full" role="alert">{errorMsg}</p>}
              <button type="submit" className="pill full" disabled={!isFormValid || isSubmitting}>
                {!APPLICATIONS_OPEN ? '申請の受付は停止中です' : isSubmitting ? '送信中…' : '審査に申し込む'}
              </button>
            </form>
          </>
        )}
      </section>
    </>
  );
};
