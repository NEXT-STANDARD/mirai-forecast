import React, { useEffect } from 'react';
import type { MarketItem } from '../types';
import { CHALLENGE, findChallengeQuestion } from '../services/challengeService';
import { positiveLabel, negativeLabel, subjectNote, framingOf, positiveSideName, negativeSideName } from '../utils/probabilityLabel';
import { isDomesticEvent } from '../utils/polymarketOddsResolver';
import { applySeoMetadata } from '../utils/seoHelper';
import { formatDate, formatUsd, plainLabel } from '../utils/format';
import { navClick } from '../utils/navClick';
import { CHALLENGE_ART, ChallengeArt, keepTogether } from './ChallengeArt';
import { NativeSponsorCard } from './NativeSponsorCard';
import { OddsChart } from './OddsChart';
import { VotePanel } from './VotePanel';

/** 分類ごとの面の色。予想チャレンジの問いは、絵に合わせた色を使う */
const CATEGORY_TONE: Record<string, string> = {
  economy: 'green', tech: 'sky', politics: 'red', sports: 'yellow', entertainment: 'pink',
};

/** AR-9: 国内独自の問いを誰が立てたか。ID の接頭辞で分かる（council=生成AIの案、proposal=利用者の提案） */
const domesticOriginNote = (id: string): string => {
  if (id.startsWith('council-')) return '生成AIが案を作り、運営が審査して掲載した問いです。';
  if (id.startsWith('proposal-')) return '利用者から提案され、運営が審査して掲載した問いです。';
  return '未来レーダーの運営が立てた問いです。';
};

/** 提案された問いは、提案者の情報が question に書かれている */
const proposerOf = (question = '') => {
  const match = question.match(/【(ユーザー提案|公認クリエイター申請|独自銘柄提案|クリエイター提案)】(.*)/);
  if (!match) return null;
  const pick = (key: string) => match[2].match(new RegExp(`${key}:\\s*([^\\s｜|]+)`))?.[1];
  const profileUrl = pick('実績URL');
  return {
    name: pick('申請者') || pick('提案者') || 'コミュニティ観測者',
    expertise: pick('専門領域'),
    profileUrl: profileUrl && /^https?:\/\//.test(profileUrl) ? profileUrl : undefined,
    isCreator: match[1] === '公認クリエイター申請' || match[1] === 'クリエイター提案',
  };
};

interface MarketDetailPageProps {
  item: MarketItem;
  allEvents: MarketItem[];
  userVote: 'YES' | 'NO' | null;
  onVote: (eventId: string, choice: 'YES' | 'NO') => void;
  onOpenShare: (item: MarketItem) => void;
  onOpenEmbed: (item: MarketItem) => void;
  onOpenDataExport: (item: MarketItem) => void;
  onSelectRelatedEvent: (item: MarketItem) => void;
  onOpenGuide: () => void;
}

export const MarketDetailPage: React.FC<MarketDetailPageProps> = ({
  item, allEvents, userVote, onVote, onOpenShare, onOpenEmbed, onOpenDataExport, onSelectRelatedEvent, onOpenGuide,
}) => {
  const hasConsensus = item.japanVotes.total >= 3;
  const isDomestic = isDomesticEvent(item.id);
  // Phase 2-A: 観測対象外（is_listed=false）。決着でも削除でもないので、
  // ページは残して noindex + 告知だけを出す。
  const isDelisted = item.isListed === false;
  const challengeQuestion = findChallengeQuestion(item.id);
  const proposer = proposerOf(item.question);
  const insight = item.aiInsight;
  const endDate = item.endDate ? item.endDate.split('T')[0] : '未定';

  // SEO: カノニカル正規化URL・メタタグ・JSON-LD構造化データの動的最適化
  useEffect(() => {
    const slug = item.slug || item.id;
    const canonicalUrl = `https://mirairadar.com/market/${encodeURIComponent(slug)}`;
    // N-61: 既定値をそのまま出さない。
    //   hasWorldOdds が false のとき worldProbYes は 50、n<3 のとき percentYes は 50 という
    //   既定値になる。プリレンダーはこれを抑制しているのに、
    //   ここでの上書きが「世界オッズ YES 50% vs 日本世論 YES 50%」に塗り替えていた（本番実測）。
    //   description は og:description と JSON-LD の両方に入るので、機械可読な面が嘘をつく。
    const worldPhrase = item.hasWorldOdds
      ? `世界オッズ ${positiveLabel(item)} ${item.worldProbYes}%`
      : '世界オッズ 取得なし（取引量僅少）';
    const japanPhrase = hasConsensus
      ? `日本世論 YES ${item.japanVotes.percentYes}%（n=${item.japanVotes.total}）`
      : `日本世論 集計中（n=${item.japanVotes.total}）`;
    const description = `【${worldPhrase} vs ${japanPhrase}】${item.titleJa}。世界のリアルマネー確率と日本のリアルタイム世論を徹底分析・比較。`;

    applySeoMetadata({
      title: `${item.titleJa} ｜ 未来レーダー（MiraiRadar）`,
      description,
      canonicalUrl,
      ogType: 'article',
      noindex: item.isListed === false,
      jsonLd: {
        "@context": "https://schema.org",
        "@type": "ItemPage",
        "name": item.titleJa,
        "description": description,
        "url": canonicalUrl,
        "mainEntity": {
          "@type": "Question",
          "name": isDomesticEvent(item.id) ? item.titleJa : (item.question || item.titleJa),
          "suggestedAnswer": [
            {
              "@type": "Answer",
              "text": `世界のスマートマネー予測（Polymarket）: ${worldPhrase}`
            },
            {
              "@type": "Answer",
              "text": `日本の生活者世論コンセンサス: ${japanPhrase}`
            }
          ]
        }
      }
    });

    return () => {
      // トップページ復帰時のカノニカルリセット
      applySeoMetadata({
        title: '未来レーダー (MiraiRadar) | 世界の集合知（Polymarket） × 日本の世論',
        description: '世界最大の予測市場（Polymarket）のリアルマネー確率と、日本のリアルタイム世論を比較・可視化する金融インテリジェンスメディア「未来レーダー（mirairadar.com）」。登録不要・1秒直感投票で世論解禁。',
        canonicalUrl: 'https://mirairadar.com/',
        ogType: 'website'
      });
    };
  }, [item]);

  // 同じ分類の問いを先に、足りなければ人気の問いで3件にする
  const related = allEvents
    .filter(e => e.id !== item.id && (e.category === item.category || e.isTrending))
    .sort((a, b) => Number(b.category === item.category) - Number(a.category === item.category))
    .slice(0, 3);

  const field = CHALLENGE_ART[item.id]?.field;

  return (
    <>
      <header className={`detail-head ${field ? '' : CATEGORY_TONE[item.category] || 'yellow'}`} style={field ? { background: field } : undefined}>
        <div className="detail-question">
          {field && <div className="detail-art"><ChallengeArt id={item.id} /></div>}
          <p className="tile-meta">{plainLabel(item.categoryLabel)}　{formatDate(item.endDate)}まで</p>
          <h1>{keepTogether(item.titleJa)}</h1>
          {!isDomestic && !proposer && item.question && item.question !== item.titleJa && <p lang="en">{item.question}</p>}
          {item.hasWorldOdds ? (
            <div className="detail-odds">
              <b>{item.worldProbYes}%</b>
              <span>
                世界の予想：{positiveLabel(item)}（{negativeLabel(item)}は{100 - item.worldProbYes}%）
                {subjectNote(item) && <><br />{subjectNote(item)}</>}
                {item.totalVolumeUsd > 0 && <><br />Polymarket の取引高 {formatUsd(item.totalVolumeUsd)}（24時間で {formatUsd(item.volume24hUsd || 0)}）</>}
              </span>
            </div>
          ) : (
            <p className="detail-nodds">{isDomestic || item.originType === 'domestic_poll' ? '日本だけの問いです' : '世界の予想は、取引が少ないため取得できていません'}</p>
          )}
        </div>
        <VotePanel event={item} userVote={userVote} onVote={onVote} onOpenShare={onOpenShare} />
      </header>

      {isDelisted && (
        <div className="strip" role="note">
          {challengeQuestion ? (
            <p>2027年予想チャレンジの1問です。<a href={CHALLENGE.path}>10問に答えて予想カードをつくる</a></p>
          ) : (
            <p>
              <b>【観測対象外】</b>この銘柄は現在、未来レーダーの定点観測（厳選20銘柄）の対象外です。
              決着した、という意味ではありません。記録のためページは残しています。
            </p>
          )}
        </div>
      )}

      {item.hasWorldOdds && (
        <section className="band">
          <h2>世界の予想の動き</h2>
          <OddsChart tokenId={item.clobTokenId} label={positiveLabel(item)} />
        </section>
      )}

      {/* AR-9: 事前に用意した解説がある銘柄だけ */}
      {insight && (
        <section className="band yellow">
          <h2>なぜ、この数字なのか</h2>
          <div className="columns">
            <div><h3>いまの見方</h3><p>{insight.summaryJa}</p></div>
            <div><h3>主な理由</h3><p>{insight.whyMovedJa}</p></div>
          </div>
          {insight.bullCaseJa && insight.bearCaseJa && (
            <div className="sides">
              <div className="yes">
                <h3>{positiveSideName(item)}と見る理由</h3>
                <p>{insight.bullCaseJa}</p>
              </div>
              <div className="no">
                <h3>{negativeSideName(item)}と見る理由</h3>
                <p>{insight.bearCaseJa}</p>
              </div>
            </div>
          )}
          {insight.debateSummaryJa && <div className="prose"><h3>分かれ目はどこか</h3><p>{insight.debateSummaryJa}</p></div>}
          {insight.keyCatalysts?.length > 0 && (
            <div className="prose">
              <h3>次に動きそうな日</h3>
              <ul>{insight.keyCatalysts.map(c => <li key={c}>{c}</li>)}</ul>
            </div>
          )}
          <p className="fine">AI が事前に作った解説です。{insight.lastUpdated && `（${insight.lastUpdated}）`}</p>
        </section>
      )}

      <NativeSponsorCard item={item} />

      <section className="band">
        <div className="prose">
          {/* AR-9・AR-10: UMA の説明は Polymarket の銘柄にだけ出す。国内独自の銘柄には判定の仕組みが無いので、無いと書く */}
          {isDomestic ? (
            <>
              <h2>この問いについて</h2>
              <p>
                {domesticOriginNote(String(item.id))}世界の予測市場（Polymarket）には対応する市場が無いため、世界の確率はありません。
                表示しているのは、このサイトで集めた日本の投票の集計だけです。
              </p>
              <h3>結果の判定</h3>
              <p>
                {challengeQuestion
                  ? `${challengeQuestion.criterion}判定は${challengeQuestion.source}によります。結果は予想チャレンジのページで発表します。`
                  : `締切（${endDate}）の後に結果を判定して記録する仕組みは、いまはありません。締切を過ぎると投票の受付を終えます。`}
              </p>
              <p>投票は無料で、金銭や換金できるものは賭けていません。</p>
            </>
          ) : (
            <>
              <h2>どうなったら決着か</h2>
              <p>
                {subjectNote(item)
                  ? `締切日（${endDate}）までに「${item.question}」の結果が確定します。表示している確率は「${framingOf(item).subject}」が結果になる確率で、この市場は YES/NO の二値ではありません。`
                  : `締切日（${endDate}）までに「${item.question}」が起きたと確認されれば YES、そうでなければ NO として判定されます。`}
              </p>
              <h3>正式なルールと情報源</h3>
              <p>
                正式な判定条件と情報源は、Polymarket の市場ページに書かれたものに従います。結果は Polymarket が UMA Optimistic Oracle の手続きで確定し、未来レーダーは判定に関わりません。
              </p>
              <p>未来レーダーでの投票は無料で、金銭や換金できるものは賭けていません。Polymarket の確率は閲覧用に表示しているだけです。</p>
            </>
          )}
          {proposer && (
            <>
              <h3>{proposer.isCreator ? 'この問いを立てた公認クリエイター' : 'この問いの提案者'}</h3>
              <p>
                {proposer.name}{proposer.expertise && `（${proposer.expertise}）`}
                {proposer.profileUrl && <>　<a href={proposer.profileUrl} target="_blank" rel="noopener noreferrer">プロフィール</a></>}
              </p>
            </>
          )}
          <p><a href="/guide/polymarket-japan" onClick={navClick(onOpenGuide)}>Polymarket は日本から使える？ 規制と日本語での見方を読む</a></p>
        </div>
        <div className="actions">
          <button className="pill" onClick={() => onOpenShare(item)}>この問いを共有する</button>
          <button className="pill line" onClick={() => onOpenEmbed(item)}>記事に埋め込む</button>
          <button className="pill line" onClick={() => onOpenDataExport(item)}>データを取得</button>
        </div>
      </section>

      {related.length > 0 && (
        <section className="questions">
          <div className="questions-head"><h2>ほかの問いも、<br />予想してみる</h2></div>
          <div className="tiles even">
            {related.map(rel => (
              <article key={rel.id} className="tile">
                <p className="tile-meta">{plainLabel(rel.categoryLabel)}　{formatDate(rel.endDate)}まで</p>
                <h3>
                  <a href={`/market/${encodeURIComponent(rel.slug || rel.id)}`} onClick={navClick(() => onSelectRelatedEvent(rel))}>{rel.titleJa}</a>
                </h3>
                <div className="tile-odds">
                  {rel.hasWorldOdds === false ? <span>日本だけの問いです</span> : <><span>世界の予想{framingOf(rel).subject && `（${framingOf(rel).subject}）`}</span><b>{rel.worldProbYes}%</b></>}
                </div>
              </article>
            ))}
          </div>
        </section>
      )}
    </>
  );
};
