import React, { useEffect, useState } from 'react';
import { applySeoMetadata } from '../utils/seoHelper';
import { postOnX } from '../utils/postOnX';

const JAPANESE = (
  <>
    <p><strong>拝啓 マイク・エイドリン様、そしてPolymarketチームの皆様へ</strong></p>
    <p>私は、日本発の予測市場・世論データプラットフォーム<strong>「未来レーダー（MiraiRadar.com）」</strong>を創設・開発しております、<strong>霧島フェニックス</strong>と申します。</p>
    <p>まず初めに、Polymarketという世界最高峰の予測市場インフラを創り上げ、APIをオープンに提供してくださっていることに、心からの深い敬意と感謝を申し上げます。</p>
    <h2>1. 日本進出への共感と、立ちはだかる「強固な法的障壁」</h2>
    <p>Polymarketが日本市場を成長機会と捉え、マイク様を日本代表に任命して本格的なアプローチを開始されたニュースを拝見し、私自身、胸を熱くしております。</p>
    <p>しかし同時に、日本の現行法（刑法における賭博規制や金融商品取引法）がもたらす「極めて厚く険しい壁」と、そのジレンマの大きさにも深く共感しております。日本国内から金銭を投じる取引が規制されている現状において、日本の一般市民に予測市場の真の価値を届けることは容易ではありません。</p>
    <h2>2. 未来レーダーの使命：完全合法・無料の「集合知インターフェース」</h2>
    <p>私たち未来レーダーは、日本の法規制を100%遵守し、賭博性を完全に排除した<strong>「完全無料の世論調査・市場観測プラットフォーム」</strong>として設計されています。</p>
    <p>Polymarket上の世界最高峰のリアルマネー予測データをお借りし、日本のユーザーが金銭リスクを一切負わずに直感を投票できる仕組み（ブラインド世論調査）を提供することで、<strong>「世界のお金 vs 日本の世論」</strong>のスプレッドを可視化しています。</p>
    <p>私たちはPolymarketと敵対する存在ではなく、むしろ<strong>「日本市場において予測市場という概念の価値を啓蒙し、土壌を耕すパートナー」</strong>でありたいと考えています。</p>
    <h2>3. オープンな協力の申し出（Open Collaboration）</h2>
    <p>現在、日本市場の開拓にあたって、敵も味方もありません。私たちは同じ「集合知の未来を日本に切り拓く」という巨大な挑戦の途上にいます。</p>
    <p>もし、日本国内での啓蒙活動、ローカライズの知見、データ連携、コミュニティ形成など、私たちが協力できることがあれば、何でも喜んで力を尽くします。</p>
    <p>この手紙がマイク様、そしてPolymarketチームの皆様に届くことを心より願っております。いつでもお気軽にご連絡いただけますと幸いです。</p>
    <p>敬具</p>
    <p><strong>霧島フェニックス（Phoenix Kirishima）</strong></p>
    <p>Founder & Developer, 未来レーダー（MiraiRadar.com）</p>
    <p>Official X: <a href="https://x.com/MiraiRadar" target="_blank" rel="noreferrer">@MiraiRadar</a> ｜ Website: <a href="https://mirairadar.com">mirairadar.com</a></p>
  </>
);

const ENGLISH = (
  <>
    <p><strong>Dear Mike Eidlin and the Polymarket Team,</strong></p>
    <p>My name is <strong>Phoenix Kirishima</strong>, founder and developer of <strong>MiraiRadar (MiraiRadar.com)</strong>, a Japan-based prediction market intelligence and public consensus platform.</p>
    <p>First and foremost, I would like to express my deepest respect and gratitude to the Polymarket team for building the world's leading prediction market infrastructure and generously providing open API access.</p>
    <h2>1. Deep Empathy with Japan's Legal & Regulatory Barriers</h2>
    <p>We were thrilled to learn that Polymarket has recognized Japan as a vital growth frontier and appointed you as the country representative to spearhead initiatives here.</p>
    <p>At the same time, we deeply empathize with the formidable legal hurdles under Japan's Penal Code (gambling regulations) and Financial Instruments and Exchange Act. Delivering the true utility of prediction markets in a jurisdiction where wagering real funds is restricted is a profound challenge.</p>
    <h2>2. Our Mission: 100% Legal, Free-to-Participate Public Consensus</h2>
    <p>MiraiRadar was purpose-built to navigate these exact legal realities. We operate a <strong>100% free, non-wagering public consensus platform</strong> that pairs Polymarket's global real-money odds with Japanese sentiment.</p>
    <p>By enabling everyday Japanese citizens to participate in blind sentiment voting without financial risk, we visualize the dynamic spread between <em>"Global Smart Money"</em> and <em>"Japanese Consensus."</em></p>
    <p>We view ourselves not as competitors, but as allies cultivating fertile ground for prediction market literacy across Japan.</p>
    <h2>3. An Offer for Open Collaboration</h2>
    <p>In the grand mission of bringing collective intelligence to Japan, there are no adversaries—only shared builders.</p>
    <p>Whether it involves localized regulatory advocacy, data integration, community education, or cultural adaptation, our team is eager and ready to collaborate in any way possible.</p>
    <p>I sincerely hope this letter reaches you and the Polymarket team. Please feel free to reach out to us at any time.</p>
    <p>Warmest regards,</p>
    <p><strong>Phoenix Kirishima</strong></p>
    <p>Founder & Lead Developer, MiraiRadar (MiraiRadar.com)</p>
    <p>Official X: <a href="https://x.com/MiraiRadar" target="_blank" rel="noreferrer">@MiraiRadar</a> ｜ Website: <a href="https://mirairadar.com">mirairadar.com</a></p>
  </>
);

export const LetterToMikePage: React.FC = () => {
  const [lang, setLang] = useState<'ja' | 'en'>('ja');
  const isJapanese = lang === 'ja';

  useEffect(() => {
    applySeoMetadata({
      title: 'Polymarket Japan代表 Mike Eidlin氏への公開書簡 ｜ 未来レーダー創業者 霧島フェニックス',
      description: '未来レーダー創業者・霧島フェニックスからPolymarket Japan代表マイク・エイドリン氏へ。日本の法的課題を乗り越え健全な集合知社会を共創するための公開書簡。',
      canonicalUrl: 'https://mirairadar.com/letter-to-mike',
      ogType: 'article',
    });
  }, []);

  const share = () => postOnX(
    '【未来レーダー創業者・霧島フェニックスから Polymarket Japan 代表マイク・エイドリン氏への公開書簡】\n日本の集合知と法的課題を乗り越えるための感謝と協力の手紙。\n#未来レーダー #Polymarket',
    'https://mirairadar.com/letter-to-mike'
  );

  return (
    <article lang={lang}>
      <header className="page-head red article-head">
        <h1>
          {isJapanese
            ? 'Polymarket Japan 代表 マイク\u2060・\u2060エイドリン氏への公開書簡'
            : 'An Open Letter to Mike Eidlin, Lead of Polymarket Japan'}
        </h1>
        <p>
          {isJapanese
            ? '日本の集合知と予測市場の未来を切り拓くための、感謝とオープンな協力の申し出'
            : 'A message of gratitude, shared legal challenges, and open collaboration from Phoenix Kirishima'}
        </p>
        <div className="kinds" role="group" aria-label="言語 / Language">
          <button lang="ja" aria-pressed={isJapanese} onClick={() => setLang('ja')}>日本語</button>
          <button lang="en" aria-pressed={!isJapanese} onClick={() => setLang('en')}>English</button>
        </div>
      </header>
      <div className="band">
        <div className="prose">
          <p className="fine">
            From: 霧島フェニックス（Phoenix Kirishima） / MiraiRadar.com<br />
            To: マイク・エイドリン（Mike Eidlin） / Polymarket Japan<br />
            Date: 2026.08.18
          </p>
          {isJapanese ? JAPANESE : ENGLISH}
          <div className="actions">
            <button className="pill" onClick={share}>{isJapanese ? 'この書簡をXで共有する' : 'Share this letter on X'}</button>
          </div>
        </div>
      </div>
    </article>
  );
};
