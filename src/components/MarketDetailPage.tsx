import React, { useState, useEffect, useRef } from 'react';
import { positiveLabel, negativeLabel, subjectNote, framingOf, positiveSideName, negativeSideName } from '../utils/probabilityLabel';
import { 
  ArrowLeft, 
  Sparkles, 
  MessageSquare, 
  Calendar, 
  ShieldCheck, 
  Clock,
  FileText,
  Layers,
  ChevronRight,
  Flame,
  Share2,
  Code2,
  Download,
  Award,
  ExternalLink
} from 'lucide-react';
import { MainTradingChart } from './MainTradingChart';
import { OrderBookConsensus } from './OrderBookConsensus';
import { NativeSponsorCard } from './NativeSponsorCard';
import type { MarketItem } from '../types';
import { CHALLENGE, findChallengeQuestion } from '../services/challengeService';
import { applySeoMetadata } from '../utils/seoHelper';
import { isDomesticEvent } from '../utils/polymarketOddsResolver';

// AR-32: コメントは保存されず（画面の状態に積むだけ）、再読み込みで消えるので、保存の仕組みができるまで欄を出さない
const COMMENTS_ENABLED = false;

/** AR-9: 国内独自の問いを誰が立てたか。ID の接頭辞で分かる（council=生成AIの案、proposal=利用者の提案） */
const domesticOriginNote = (id: string): string => {
  if (id.startsWith('council-')) return '生成AIが案を作り、運営が審査して掲載した問いです。';
  if (id.startsWith('proposal-')) return '利用者から提案され、運営が審査して掲載した問いです。';
  return '未来レーダーの運営が立てた問いです。';
};

interface MarketDetailPageProps {
  item: MarketItem;
  allEvents: MarketItem[];
  userVote: 'YES' | 'NO' | null;
  onVote: (eventId: string, choice: 'YES' | 'NO') => void;
  onOpenShare: (item: MarketItem) => void;
  onOpenEmbed?: (item: MarketItem) => void;
  onOpenDataExport?: (item: MarketItem) => void;
  onOpenInfographicStudio?: (item: MarketItem) => void;
  onBack: () => void;
  onSelectRelatedEvent: (item: MarketItem) => void;
  onOpenGuide?: (slug?: string) => void;
}

export const MarketDetailPage: React.FC<MarketDetailPageProps> = ({
  item,
  allEvents,
  userVote,
  onVote,
  onOpenShare,
  onOpenEmbed,
  onOpenDataExport,
  onOpenInfographicStudio,
  onBack,
  onSelectRelatedEvent,
  onOpenGuide,
}) => {
  const [commentInput, setCommentInput] = useState('');
  const [comments, setComments] = useState(item.comments || []);
  const hasConsensus = item.japanVotes.total >= 3;
  // Phase 2-A: 観測対象外（is_listed=false）。決着でも削除でもないので、
  // ページは残して noindex + 告知バナーだけを出す。
  const isDelisted = item.isListed === false;
  const challengeQuestion = findChallengeQuestion(item.id);

  // 銘柄ID/Slugの変更時（初回表示または別銘柄への切り替え時）のみ上部にスクロールする
  // 30秒ごとの自動ポーリング更新（データ最新化）で勝手にトップへ巻き戻されるUX阻害を完全防止
  const prevMarketKeyRef = useRef<string | null>(null);
  const currentMarketKey = item.slug || item.id;

  useEffect(() => {
    if (prevMarketKeyRef.current !== currentMarketKey) {
      prevMarketKeyRef.current = currentMarketKey;
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, [currentMarketKey]);

  // 🌐 SEO: カノニカル正規化URL・メタタグ・JSON-LD構造化データの動的最適化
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

  // コメント投稿
  const handleAddComment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentInput.trim()) return;

    const newComment = {
      id: `comm_${Date.now()}`,
      author: userVote ? `予報士（${userVote}支持）` : '未来ウォッチャー',
      avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=100&auto=format&fit=crop&q=80',
      vote: userVote || ('YES' as const),
      text: commentInput.trim(),
      createdAt: 'たった今',
      likes: 1,
    };

    setComments([newComment, ...comments]);
    setCommentInput('');
  };

  // 関連銘柄（同一カテゴリまたは人気銘柄から3件選定）
  const relatedMarkets = allEvents
    .filter((e) => e.id !== item.id && (e.category === item.category || e.isTrending))
    .slice(0, 3);

  // 世論ギャップ計算
  const gap = Math.abs(item.worldProbYes - item.japanVotes.percentYes);

  const formatCompactUsd = (val?: number) => {
    if (!val || val === 0) return '$0';
    if (val >= 1_000_000) {
      return `$${(val / 1_000_000).toFixed(1)}M`;
    }
    if (val >= 1_000) {
      return `$${Math.round(val / 1_000)}k`;
    }
    return `$${Math.round(val).toLocaleString()}`;
  };

  return (
    <div className="market-detail-container animate-fade-in">
      {isDelisted && (
        <div
          role="note"
          className="mb-4 rounded-lg border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm leading-relaxed text-amber-200"
        >
          {challengeQuestion ? (
            <>
              2027年予想チャレンジの1問です。
              <a href={CHALLENGE.path} className="ml-1 font-bold underline">10問に答えて予想カードをつくる</a>
            </>
          ) : (
            <>
              <strong>【観測対象外】</strong>
              この銘柄は現在、未来レーダーの定点観測（厳選20銘柄）の対象外です。
              決着した、という意味ではありません。記録のためページは残しています。
            </>
          )}
        </div>
      )}
      {/* パンくず ＆ 戻るバー */}
      <div className="market-detail-nav">
        <a 
          href="/"
          onClick={(e) => {
            e.preventDefault();
            onBack();
          }}
          className="btn-back-link no-underline cursor-pointer"
        >
          <ArrowLeft size={15} />
          <span>トップ・マーケット一覧へ戻る</span>
        </a>

        <div className="market-detail-nav-right">
          <div className="detail-meta-tags">
            <span className="detail-cat-badge">{item.categoryLabel}</span>
            {item.isTrending && (
              <span className="detail-hot-badge">
                <Flame size={12} className="fill-amber-400 text-amber-400" />
                HOT
              </span>
            )}
            <span className="detail-date-badge">
              <Calendar size={12} />
              締切: {(item.endDate || '').split('T')[0]}
            </span>
          </div>

          <div className="detail-top-action-group">
            {onOpenDataExport && (
              <button 
                onClick={() => onOpenDataExport(item)} 
                className="btn-market-data-trigger"
                title="Excel用CSVまたはAI連携(WebMCP)でデータを取得"
              >
                <Download size={13} className="text-amber-400" />
                <span>データ取得</span>
              </button>
            )}

            {onOpenEmbed && (
              <button 
                onClick={() => onOpenEmbed(item)} 
                className="btn-market-embed-trigger"
                title="ブログや記事にこの世論チャートを埋め込む"
              >
                <Code2 size={13} className="text-cyan-400" />
                <span>記事に埋め込む</span>
              </button>
            )}

            {onOpenInfographicStudio && (
              <button 
                onClick={() => onOpenInfographicStudio(item)} 
                className="btn-market-embed-trigger"
                title="X投稿用の高品質インフォグラフィック速報画像を生成"
                style={{ borderColor: 'rgba(245, 158, 11, 0.4)', color: '#fde68a' }}
              >
                <Sparkles size={13} className="text-amber-400" />
                <span>𝕏速報カード</span>
              </button>
            )}

            <button 
              onClick={() => onOpenShare(item)} 
              className="btn-market-share-trigger"
              title="X（Twitter）でシェア"
            >
              <Share2 size={13} />
              <span>Xでシェア</span>
            </button>
          </div>
        </div>
      </div>

      {/* 🎬 シネマティック・メインビジュアル（アイキャッチ） */}
      <div className="market-hero-visual-banner" role="img" aria-label={`${item.titleJa || item.title}の情景アイキャッチ`}>
        <img
          src={`/images/heroes/${item.slug || item.id}.png`}
          alt={`${item.titleJa || item.title}の情景アイキャッチ`}
          loading="lazy"
          onError={(e) => {
            const parent = (e.currentTarget as HTMLElement).closest('.market-hero-visual-banner');
            if (parent) (parent as HTMLElement).style.display = 'none';
          }}
          className="market-hero-visual-image"
        />
        <div className="market-hero-overlay">
          <div className="market-hero-tags">
            <span className="hero-badge-category font-mono">
              {item.category ? item.category.toUpperCase() : 'POLITICS'}
            </span>
            <span className="hero-badge-ai font-mono">
              <Sparkles size={12} className="text-amber-400" />
              <span>AI SCENIC INTEL</span>
            </span>
          </div>
          <div className="market-hero-headline">
            <div className="market-hero-odds-strip">
              {item.hasWorldOdds && (
                <div className="hero-odd-pill world">
                  <span className="pill-label">{positiveLabel(item)}:</span>
                  <span className="pill-val">{item.worldProbYes}%</span>
                  <span className="pill-sub">/ {negativeLabel(item)} {100 - item.worldProbYes}%</span>
                </div>
              )}
              {hasConsensus && (
                <div className="hero-odd-pill japan">
                  <span className="pill-label">🇯🇵 世論:</span>
                  <span className="pill-val">{item.japanVotes.percentYes}%</span>
                  <span className="pill-sub">(n={item.japanVotes.total})</span>
                </div>
              )}
              {item.hasWorldOdds && hasConsensus && (
                <div className="hero-odd-pill spread">
                  <span className="pill-label">⚡ 乖離:</span>
                  <span className="pill-val">{gap}% (n={item.japanVotes.total})</span>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* タイトルヘッダー */}
      <div className="market-detail-header-card">
        {(() => {
          const creatorMatch = item.question?.match(/【(ユーザー提案|公認クリエイター申請|独自銘柄提案|クリエイター提案)】(.*)/);
          if (!creatorMatch) {
            return (
              <div className="detail-title-block">
                <h1 className="detail-main-title">{item.titleJa}</h1>
                {/* AR-9: 国内銘柄の question には生成スクリプトのメモ（評議会のスコアや起案者）が入っているので出さない */}
                {!isDomesticEvent(item.id) && <p className="detail-sub-question">{item.question}</p>}
              </div>
            );
          }

          const typeName = creatorMatch[1];
          const rawText = creatorMatch[2] || '';
          const nameMatch = rawText.match(/申請者:\s*([^\s｜|]+)/) || rawText.match(/提案者:\s*([^\s｜|]+)/);
          const expertiseMatch = rawText.match(/専門領域:\s*([^\s｜|]+)/);
          const profileMatch = rawText.match(/実績URL:\s*([^\s｜|]+)/);

          const authorName = nameMatch ? nameMatch[1].trim() : 'コミュニティ観測者';
          const expertise = expertiseMatch ? expertiseMatch[1].trim() : '';
          const profileUrl = profileMatch ? profileMatch[1].trim() : '';
          const isCreator = typeName === '公認クリエイター申請' || typeName === 'クリエイター提案';

          return (
            <>
              <div className="detail-title-block">
                <h1 className="detail-main-title">{item.titleJa}</h1>
                <p className="detail-sub-question">{item.titleJa}</p>
              </div>

              <div className="my-3 p-4 rounded-xl bg-gradient-to-r from-[#0a182d] via-[#0e223f] to-[#0a182d] border border-cyan-500/40 shadow-lg flex items-center justify-between flex-wrap gap-4">
                <div className="flex items-center gap-3">
                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 shadow-inner ${
                    isCreator 
                      ? 'bg-amber-500/20 border border-amber-400/50 text-amber-400' 
                      : 'bg-cyan-500/20 border border-cyan-400/40 text-cyan-300'
                  }`}>
                    <Award size={20} />
                  </div>
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full border ${
                        isCreator
                          ? 'bg-amber-500/10 border-amber-400/40 text-amber-300'
                          : 'bg-cyan-950 border-cyan-400/30 text-cyan-300'
                      }`}>
                        {isCreator ? '🌟 公認インテリジェンス・クリエイター' : '💡 コミュニティ提案銘柄'}
                      </span>
                      {expertise && (
                        <span className="text-[11px] font-mono text-cyan-300/80 bg-cyan-950/60 px-2 py-0.5 rounded">
                          領域: {expertise}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2 pt-0.5">
                      <span className="text-sm font-bold text-white tracking-wide">発案者: {authorName}</span>
                      {profileUrl && (
                        <a
                          href={profileUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-xs text-cyan-400 hover:text-cyan-200 underline font-medium ml-1"
                        >
                          <span>公式プロフィール</span>
                          <ExternalLink size={11} />
                        </a>
                      )}
                    </div>
                  </div>
                </div>

                <button
                  onClick={() => onOpenShare(item)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-gradient-to-r from-cyan-600 to-sky-600 hover:from-cyan-500 hover:to-sky-500 text-white font-bold text-xs shadow-md transition cursor-pointer"
                >
                  <Share2 size={13} />
                  <span>この問いを拡散して世論を集める</span>
                </button>
              </div>
            </>
          );
        })()}

        <div className="detail-header-stats-row">
          <div className="header-stat-box">
            <span className="stat-sub">
              {item.originType === 'domestic_poll' ? '日本世論専用調査' : '世界オッズ (Polymarket)'}
            </span>
            {item.hasWorldOdds ? (
              <span className="stat-main text-cyan-400">
                {positiveLabel(item)} {item.worldProbYes}%
                <span className="stat-sub-prob"> / {negativeLabel(item)} {100 - item.worldProbYes}%</span>
                {subjectNote(item) && (
                  <span className="stat-subject-note">{subjectNote(item)}</span>
                )}
              </span>
            ) : item.originType === 'domestic_poll' ? (
              <span className="stat-main text-slate-300 text-sm font-medium">
                独自世論調査 <span className="stat-sub-prob">（世界オッズなし）</span>
              </span>
            ) : (
              <span className="stat-main text-slate-400 text-sm font-medium">
                取得なし <span className="stat-sub-prob">（取引量僅少）</span>
              </span>
            )}
          </div>

          <div className="header-stat-box">
            <span className="stat-sub">日本世論支持率</span>
            <span className="stat-main text-emerald-400">
              {hasConsensus ? `YES ${item.japanVotes.percentYes}%` : '集計中'}
              <span className="stat-sub-prob"> ({item.japanVotes.total}票)</span>
            </span>
          </div>

          <div className="header-stat-box">
            <span className="stat-sub">世論スプレッド (Gap)</span>
            {item.hasWorldOdds && hasConsensus ? (
              <span className="stat-main text-amber-400">
                ⚡ {gap}% 乖離 <span className="stat-sub-prob font-mono text-[11px]">(n={item.japanVotes.total})</span>
              </span>
            ) : item.hasWorldOdds ? (
              <span className="stat-main text-slate-400 text-sm flex items-center gap-1">
                <span>サンプル収集中</span>
                <span className="stat-sub-prob font-mono text-[11px]">(n={item.japanVotes.total})</span>
              </span>
            ) : (
              <span className="stat-main text-slate-400 text-sm flex items-center gap-1">
                <span>世論観測中</span>
                <span className="stat-sub-prob font-mono text-[11px]">(n={item.japanVotes.total})</span>
              </span>
            )}
          </div>

          <div className="header-stat-box">
            <span className="stat-sub">観測取引高 (24h / Total)</span>
            {item.hasWorldOdds && (item.volume24hUsd > 0 || item.totalVolumeUsd > 0) ? (
              <span className="stat-main text-slate-200" title={`24h: $${Math.round(item.volume24hUsd || 0).toLocaleString()} ｜ 累計: $${Math.round(item.totalVolumeUsd || 0).toLocaleString()}`}>
                {formatCompactUsd(item.volume24hUsd)} <span className="stat-sub-prob">/ {formatCompactUsd(item.totalVolumeUsd)}</span>
              </span>
            ) : (
              <span className="stat-main text-slate-400 text-sm">
                — <span className="stat-sub-prob">（取引データなし）</span>
              </span>
            )}
          </div>
        </div>

        {/* 📚 Polymarket日本解説ガイドへの導線バナー (P1-3) */}
        {onOpenGuide && (
          <div className="mt-3 pt-3 border-t border-cyan-950/80 flex flex-wrap items-center justify-between gap-2 text-xs bg-cyan-950/20 px-3 py-2 rounded-lg border border-cyan-900/40">
            <div className="flex items-center gap-2 text-cyan-300">
              <span className="text-sm">📖</span>
              <span>Polymarketは日本から使える？法規制と日本語での見方を解説</span>
            </div>
            <a
              href="/guide/polymarket-japan"
              onClick={(e) => {
                e.preventDefault();
                onOpenGuide('polymarket-japan');
              }}
              className="text-cyan-400 hover:text-cyan-200 font-mono font-bold flex items-center gap-1 hover:underline text-[11px] no-underline cursor-pointer"
            >
              <span>解説記事を読む</span>
              <ChevronRight size={12} />
            </a>
          </div>
        )}
      </div>

      {/* メイン 2カラムグリッド */}
      <div className="market-detail-grid">
        {/* 左カラム (65%): チャート ＆ AI深層分析 ＆ 判定ルール ＆ コメント */}
        <div className="detail-left-pane">
          {/* 大画面チャート */}
          <div className="detail-chart-wrapper">
            <MainTradingChart
              event={item}
              events={allEvents}
              onSelectEvent={onSelectRelatedEvent}
            />
          </div>

          {/* 💡 AI 解説（AR-9: 事前に用意したデータがある銘柄だけ。以前は固定文を「リアルタイム分析」として全銘柄に出していた） */}
          {item.aiInsight && (
          <div className="detail-section-card catalyst-card">
            <div className="section-card-header">
              <div className="flex items-center gap-2">
                <Sparkles size={16} className="text-cyan-400" />
                <h3 className="section-card-title">AI知性カタリスト分析</h3>
              </div>
              <span className="badge-ai-model">{item.aiInsight.lastUpdated || 'AI による事前の解説'}</span>
            </div>

            <div className="catalyst-content-body">
              {/* サマリー ＆ 主要因（2カラムグリッド） */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="catalyst-summary-box">
                  <h4 className="catalyst-summary-title flex items-center gap-1.5 text-cyan-300">
                    <span>💡</span>
                    <span>市場コンセンサス・心理サマリー</span>
                  </h4>
                  <p className="catalyst-summary-text">
                    {item.aiInsight.summaryJa}
                  </p>
                </div>

                <div className="catalyst-why-box">
                  <h4 className="catalyst-why-title flex items-center gap-1.5 text-amber-300">
                    <span>🔍</span>
                    <span>なぜこの確率・世論になっているのか（主要因）</span>
                  </h4>
                  <p className="catalyst-why-text">
                    {item.aiInsight.whyMovedJa}
                  </p>
                </div>
              </div>

              {/* ⚔️ 両論の対比（両方のデータがあるときだけ） */}
              {item.aiInsight.bullCaseJa && item.aiInsight.bearCaseJa && (
              <div className="ai-debate-section mt-3 pt-4 border-t border-slate-800/80">
                <div className="flex items-center justify-between gap-2 mb-3">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-amber-400 min-w-0 flex-wrap">
                    <span className="text-base flex-shrink-0">⚔️</span>
                    <span>AI知性ディベート：世界スマートマネー vs 慎重派の論拠対比</span>
                  </div>
                  <span className="debate-badge font-mono flex-shrink-0">BULL vs BEAR DEBATE</span>
                </div>

                <div className="debate-cards-grid">
                  {/* 🟢 YES派（実現・強気派）の論拠 */}
                  <div className="debate-card bull-card">
                    <div className="debate-card-header">
                      <span className="debate-tag-bull">🟢 {positiveSideName(item)}支持の主要論拠（強気派）</span>
                      <span className="debate-prob font-mono text-cyan-400">
                        {item.hasWorldOdds ? `世界 ${positiveLabel(item)} ${item.worldProbYes}%` : '実現・強気シナリオ'}
                      </span>
                    </div>
                    <p className="debate-card-text">
                      {item.aiInsight.bullCaseJa}
                    </p>
                  </div>

                  {/* 🔴 NO派（慎重・懐疑・リスク派）の論拠 */}
                  <div className="debate-card bear-card">
                    <div className="debate-card-header">
                      <span className="debate-tag-bear">🔴 {negativeSideName(item)}支持の主要論拠（慎重派）</span>
                      <span className="debate-prob font-mono text-rose-400">
                        {/* N-61: 強気側は hasWorldOdds でガードされているのに、
                            慎重側だけ既定値の 50 から「世界 NO 50%」を出していた。 */}
                        {item.hasWorldOdds ? `世界 ${negativeLabel(item)} ${100 - item.worldProbYes}%` : '慎重・リスクシナリオ'}
                      </span>
                    </div>
                    <p className="debate-card-text">
                      {item.aiInsight.bearCaseJa}
                    </p>
                  </div>
                </div>

                {/* ⚖️ 争点・対立軸の総括 */}
                {item.aiInsight.debateSummaryJa && (
                <div className="debate-summary-box mt-3">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-amber-300 mb-1">
                    <span>⚖️</span>
                    <span>最大の争点・勝負の分かれ目</span>
                  </div>
                  <p className="debate-summary-text">
                    {item.aiInsight.debateSummaryJa}
                  </p>
                </div>
                )}
              </div>
              )}

              {/* 🕒 次回注目カタリスト日程（確率変動トリガー） */}
              {item.aiInsight.keyCatalysts && item.aiInsight.keyCatalysts.length > 0 && (
                <div className="catalyst-timeline-block mt-5 pt-4 border-t border-slate-800/80">
                  <h4 className="catalyst-timeline-title mb-2.5">
                    <Clock size={15} className="text-amber-400 shrink-0" />
                    <span className="text-xs font-bold text-slate-200">次回注目カタリスト日程（確率変動トリガー）</span>
                  </h4>
                  <div className="catalyst-pills-list space-y-2">
                    {item.aiInsight.keyCatalysts.map((cat, idx) => (
                      <div key={idx} className="catalyst-timeline-item">
                        <div className="catalyst-dot"></div>
                        <span className="catalyst-text">{cat}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
          )}

          {/* 💎 Phase 3: コンテクスト連動型 ネイティブ・スポンサーシップ */}
          <NativeSponsorCard item={item} variant="detail" />

          {/* 📜 判定基準（AR-9・AR-10: UMA と汎用の情報源の定型文は、Polymarket の銘柄にだけ出す。
              国内独自の銘柄には判定の仕組みが無いので、無いと書く） */}
          {isDomesticEvent(item.id) ? (
          <div className="detail-section-card rules-card">
            <div className="section-card-header">
              <div className="flex items-center gap-2 min-w-0 flex-1 flex-wrap">
                <FileText className="text-cyan-400 w-5 h-5 flex-shrink-0" />
                <h3 className="section-card-title">この問いについて</h3>
              </div>
            </div>
            <div className="rules-content-body">
              <div className="rule-item">
                <p>
                  {domesticOriginNote(String(item.id))}世界の予測市場（Polymarket）には対応する市場が無いため、世界の確率はありません。
                  表示しているのは、このサイトで集めた日本の投票の集計だけです。
                </p>
              </div>
              <div className="rule-item">
                <strong>結果の判定:</strong>
                <p>
                  {challengeQuestion
                    ? `${challengeQuestion.criterion}判定は${challengeQuestion.source}によります。結果は予想チャレンジのページで発表します。`
                    : `締切（${item.endDate ? item.endDate.split('T')[0] : '未定'}）の後に結果を判定して記録する仕組みは、いまはありません。締切を過ぎると投票の受付を終えます。`}
                </p>
              </div>
              <div className="rule-compliance-note">
                <ShieldCheck size={14} className="text-emerald-400" />
                <span>
                  投票は無料で、金銭や換金できるものは賭けていません。
                </span>
              </div>
            </div>
          </div>
          ) : (
          <div className="detail-section-card rules-card">
            <div className="section-card-header">
              <div className="flex items-center gap-2 min-w-0 flex-1 flex-wrap">
                <FileText className="text-cyan-400 w-5 h-5 flex-shrink-0" />
                <h3 className="section-card-title">判定ルール（Polymarket）</h3>
              </div>
            </div>

            <div className="rules-content-body">
              <div className="rule-item">
                <strong>判定基準（要約）:</strong>
                <p>
                  {subjectNote(item)
                    ? `締切日（${item.endDate ? item.endDate.split('T')[0] : '未定'}）までに「${item.question}」の結果が確定します。表示している確率は「${framingOf(item).subject}」が結果になる確率で、この市場は YES/NO の二値ではありません。`
                    : `締切日（${item.endDate ? item.endDate.split('T')[0] : '未定'}）までに「${item.question}」が起きたと確認されれば YES、そうでなければ NO として判定されます。`}
                </p>
              </div>

              <div className="rule-item">
                <strong>正式なルールと情報源:</strong>
                <p>
                  正式な判定条件と情報源は、Polymarket の市場ページに書かれたものに従います。結果は Polymarket が UMA Optimistic Oracle の手続きで確定し、未来レーダーは判定に関わりません。
                </p>
              </div>

              <div className="rule-compliance-note">
                <ShieldCheck size={14} className="text-emerald-400" />
                <span>
                  未来レーダーでの投票は無料で、金銭や換金できるものは賭けていません。Polymarket の確率は閲覧用に表示しているだけです。
                </span>
              </div>
            </div>
          </div>
          )}

          {/* 💬 日本のコミュニティ議論 ＆ 直感コメント欄 */}
          {COMMENTS_ENABLED && (
          <div className="detail-section-card comments-card">
            <div className="section-card-header">
              <div className="flex items-center gap-2 min-w-0 flex-1 flex-wrap">
                <MessageSquare className="text-slate-300 w-5 h-5 flex-shrink-0" />
                <h3 className="section-card-title">国内コミュニティ議論 ＆ 予報士コメント ({comments.length}件)</h3>
              </div>
            </div>

            {/* コメント投稿フォーム */}
            <form onSubmit={handleAddComment} className="comment-post-form">
              <input
                type="text"
                value={commentInput}
                onChange={(e) => setCommentInput(e.target.value)}
                placeholder={userVote ? `[${userVote}支持] あなたの直感理由や注目ニュースを投稿...` : 'あなたの直感理由や見解を共有...'}
                className="comment-input-field"
              />
              <button type="submit" className="btn-comment-submit" disabled={!commentInput.trim()}>
                投稿する
              </button>
            </form>

            {/* コメントリスト */}
            <div className="comments-timeline-list">
              {comments.length === 0 ? (
                <div className="empty-comments-box">
                  <p>まだコメントがありません。最初の直感見解を投稿してみましょう！</p>
                </div>
              ) : (
                comments.map((comm) => (
                  <div key={comm.id} className="comment-card-item">
                    <div className="comment-author-row">
                      <div className="flex items-center gap-2">
                        <span className="comment-author-name">{comm.author}</span>
                        <span className={`comment-vote-tag ${comm.vote ? comm.vote.toLowerCase() : 'yes'}`}>
                          [{comm.vote || 'YES'}]
                        </span>
                      </div>
                      <span className="comment-time">{comm.createdAt}</span>
                    </div>
                    <p className="comment-text-content">{comm.text}</p>
                  </div>
                ))
              )}
            </div>
          </div>
          )}
        </div>

        {/* 右カラム (35%): 世論板 ＆ ワンクリック投票 ＆ Xシェア ＆ 関連銘柄 */}
        <div className="detail-right-pane">
          {/* 世論板情報 ＆ 証券風ワンクリック投票 */}
          <OrderBookConsensus
            event={item}
            userVote={userVote}
            // AR-13: OrderBookConsensus は onVote(event.id, choice) と2引数で呼ぶ。
            //   以前は1引数の関数を渡しており、choice の位置に銘柄IDが入って票が記録されなかった
            onVote={onVote}
            onOpenShare={() => onOpenShare(item)}
          />

          {/* 👥 関連する注目の未来銘柄 */}
          {relatedMarkets.length > 0 && (
            <div className="detail-section-card related-markets-card">
              <div className="section-card-header">
                <div className="flex items-center gap-2 min-w-0 flex-1 flex-wrap">
                  <Layers className="text-cyan-400 w-4 h-4 flex-shrink-0" />
                  <h4 className="section-card-title text-xs">関連する注目の未来銘柄</h4>
                </div>
              </div>

              <div className="related-markets-list">
                {relatedMarkets.map((rel) => (
                  <div
                    key={rel.id}
                    onClick={() => onSelectRelatedEvent(rel)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onSelectRelatedEvent(rel);
                      }
                    }}
                    tabIndex={0}
                    role="button"
                    aria-label={`${rel.titleJa}の詳細を見る`}
                    className="related-market-item"
                  >
                    <div className="related-info">
                      <span className="related-cat">{rel.categoryLabel.slice(0, 6)}</span>
                      <h5 className="related-title">{rel.titleJa}</h5>
                    </div>
                    <div className="related-prob text-cyan-400">
                      <span>{rel.worldProbYes}%</span>
                      <ChevronRight size={14} className="text-slate-500" />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
