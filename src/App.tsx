import { useState, useEffect, useCallback, lazy, Suspense, useRef } from 'react';
import { Header } from './components/Header';
import { HomePage } from './components/HomePage';
import { ShareModal } from './components/ShareModal';
import { ComplianceBanner } from './components/ComplianceBanner';
import { ProposeTopicModal } from './components/ProposeTopicModal';
import { OnboardingModal } from './components/OnboardingModal';
import { EmbedModal } from './components/EmbedModal';
import { DataExportModal } from './components/DataExportModal';
import { TermsModal } from './components/TermsModal';

// トップ以外のページは、開いたときに読み込む
const LetterToMikePage = lazy(() => import('./components/LetterToMikePage').then(m => ({ default: m.LetterToMikePage })));
const AdminConsolePage = lazy(() => import('./components/AdminConsolePage').then(m => ({ default: m.AdminConsolePage })));
const AiConnectorPage = lazy(() => import('./components/AiConnectorPage').then(m => ({ default: m.AiConnectorPage })));
const DevelopersPage = lazy(() => import('./components/DevelopersPage').then(m => ({ default: m.DevelopersPage })));
const ForecastHubPage = lazy(() => import('./components/ForecastHubPage').then(m => ({ default: m.ForecastHubPage })));
const MarketDetailPage = lazy(() => import('./components/MarketDetailPage').then(m => ({ default: m.MarketDetailPage })));
const EmbedWidgetPage = lazy(() => import('./components/EmbedWidgetPage').then(m => ({ default: m.EmbedWidgetPage })));
const GuideDetailPage = lazy(() => import('./components/GuideDetailPage').then(m => ({ default: m.GuideDetailPage })));
const AboutPage = lazy(() => import('./components/AboutPage').then(m => ({ default: m.AboutPage })));
const TrackRecordPage = lazy(() => import('./components/TrackRecordPage').then(m => ({ default: m.TrackRecordPage })));
const EmbedGuidePage = lazy(() => import('./components/EmbedGuidePage').then(m => ({ default: m.EmbedGuidePage })));
const CreatorsPage = lazy(() => import('./components/CreatorsPage').then(m => ({ default: m.CreatorsPage })));
const ChallengePage = lazy(() => import('./components/ChallengePage').then(m => ({ default: m.ChallengePage })));
import { INITIAL_EVENTS } from './data/initialEvents';
import { fetchLivePolymarketMarkets, syncVotesFromSupabase } from './services/polymarketService';
import { submitVote, type VoteOutcome } from './services/supabaseClient';
import { CHALLENGE } from './services/challengeService';
import { cyberSound } from './utils/cyberSound';
import type { MarketItem, CategoryType, StreakData } from './types';

const currentPath = (): string => window.location.pathname.replace(/\/+$/, '') || '/';

const Loading = () => <p className="play-loading" role="status">読み込み中…</p>;

export function App() {
  // 🔌 外部メディア・ブログ用 /embed/:slug ルーティング
  const embedSlug = typeof window !== 'undefined' && window.location.pathname.startsWith('/embed/')
    ? window.location.pathname.replace(/^\/embed\//, '')
    : null;

  if (embedSlug) {
    return (
      <Suspense fallback={<div className="p-8 text-center text-cyan-400 font-mono text-xs">⚡ LOADING EMBED...</div>}>
        <EmbedWidgetPage slugOrId={decodeURIComponent(embedSlug)} />
      </Suspense>
    );
  }

  const [selectedCategory, setSelectedCategory] = useState<CategoryType>('all');
  const [events, setEvents] = useState<MarketItem[]>(INITIAL_EVENTS);
  /** 開いている小窓。問いについての小窓は、30秒ごとの更新が映るように ID だけを持つ */
  const [modal, setModal] = useState<
    | { kind: 'share' | 'embed' | 'data'; id: string }
    | { kind: 'propose' | 'howto' | 'terms' | 'privacy' }
    | null
  >(null);
  const closeModal = () => setModal(null);

  // 開いているページは URL だけで決める。末尾のスラッシュは無視する
  const [path, setPath] = useState(currentPath);
  useEffect(() => {
    const onPopState = () => { setModal(null); setPath(currentPath()); };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);
  const navigate = (to: string) => {
    window.history.pushState({}, '', to);
    setPath(currentPath());
    window.scrollTo({ top: 0 });
  };
  const openMarket = (market: MarketItem) => navigate(`/market/${encodeURIComponent(market.slug || market.id)}`);
  const goHome = () => { setSelectedCategory('all'); navigate('/'); };
  const openQuestions = () => {
    if (path !== '/') navigate('/');
    requestAnimationFrame(() => document.getElementById('questions')?.scrollIntoView());
  };

  const isLocalhost = (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');

  // 管理画面は手元だけ。本番で /admin を開いたらトップへ
  useEffect(() => {
    if (path !== '/admin' || isLocalhost) return;
    window.history.replaceState({}, '', '/');
    setPath('/');
  }, [path, isLocalhost]);

  // N-54: 連打をレンダーをまたがずに止めるための同期ガード
  const votedGuardRef = useRef<Record<string, boolean>>({});
  const [userVotes, setUserVotes] = useState<Record<string, 'YES' | 'NO'>>(() => {
    try {
      const saved = localStorage.getItem('mirairadar_user_votes');
      if (!saved) return {};
      // AR-13: 詳細ページの投票は choice の位置に銘柄IDを入れていたため、
      //   { 銘柄ID: 銘柄ID } が保存され、その銘柄に二度と投票できなくなっていた。
      //   YES/NO 以外の値はここで捨て、投票できる状態に戻す。
      const parsed: unknown = JSON.parse(saved);
      if (!parsed || typeof parsed !== 'object') return {};
      return Object.fromEntries(
        Object.entries(parsed as Record<string, unknown>).filter(
          (entry): entry is [string, 'YES' | 'NO'] => entry[1] === 'YES' || entry[1] === 'NO'
        )
      );
    } catch {
      return {};
    }
  });
  const [streak, setStreak] = useState<StreakData>(() => {
    try {
      const saved = localStorage.getItem('mirairadar_streak');
      if (saved) return JSON.parse(saved);
    } catch {}
    return {
      currentStreak: 1,
      lastVoteDate: new Date().toISOString().split('T')[0],
      maxStreak: 1,
      totalVotedDays: 1,
    };
  });
  // 初回の取得が終わったか。終わるまでは、銘柄ページの URL でトップを出さない
  const [hasLoaded, setHasLoaded] = useState(false);

  // 管理者ショートカット (ローカル環境でのみ有効: Cmd + Shift + A)
  useEffect(() => {
    if (!isLocalhost) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.shiftKey && (e.key === 'a' || e.key === 'A')) {
        e.preventDefault();
        const next = currentPath() === '/admin' ? '/' : '/admin';
        window.history.pushState({}, '', next);
        setPath(next);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isLocalhost]);

  // 1. Polymarket API ＆ Supabase データの完全自動同期
  const loadMarketData = useCallback(async () => {
    try {
      const liveItems = await fetchLivePolymarketMarkets();
      const baseItems = liveItems.length > 0 ? liveItems : INITIAL_EVENTS;
      
      // Supabaseの投票データを合成
      const synced = await syncVotesFromSupabase(baseItems);
      setEvents(synced);

      // 旧URL /topic/ は、いまは問いのページが同じ役割を持つ
      const topic = currentPath().match(/^\/topic\/(.+)$/);
      const matched = topic && synced.find(e => e.slug === topic[1] || e.id === topic[1]);
      if (matched) {
        window.history.replaceState({}, '', `/market/${encodeURIComponent(matched.slug || matched.id)}`);
        setPath(currentPath());
      }
    } catch (err) {
      console.error('Error loading market data:', err);
    } finally {
      setHasLoaded(true);
    }
  }, []);

  // 初回マウント時 ＆ 30秒ごとの自動ポーリング更新（バックグラウンド時は自動休止で負荷軽減）
  useEffect(() => {
    loadMarketData();

    const interval = setInterval(() => {
      if (typeof document !== 'undefined' && !document.hidden) {
        loadMarketData();
      }
    }, 30000);

    const handleVisibilityChange = () => {
      if (typeof document !== 'undefined' && !document.hidden) {
        loadMarketData();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [loadMarketData]);

  // 2. 掲載面（一覧・ランキング・統計）は is_listed の銘柄だけで構成する (Phase 2-A)。
  //    events 全体は詳細ページの解決に残す：観測対象外の銘柄も 404 にはしない。
  const listedEvents = events.filter((m) => m.isListed !== false);

  const handleVote = (eventId: string, choice: 'YES' | 'NO'): Promise<VoteOutcome> => {
    // N-54: 1銘柄につき1票。
    //   japan_vote_logs には利用者を識別する列が無く、重複を後から取り除けない。
    //   ボタン側には disabled が無いため、連打・YES→NO の切替がそのまま
    //   行数として積み上がっていた（実データ48件中に2.2秒差のYES→YESが1組）。
    //   投票ボタンは6コンポーネントから呼ばれるので、各所ではなく
    //   唯一の絞り込み点であるここで止める。
    //   state だけで判定すると、同一レンダー内の連打は両方とも
    //   古い userVotes を見て通り抜ける。ref で同期的に塞ぐ。
    if (userVotes[eventId] || votedGuardRef.current[eventId]) return Promise.resolve('duplicate');
    votedGuardRef.current[eventId] = true;

    // 🔊 サイバーパンク電子音 ＆ 触覚フィードバック
    cyberSound.playVote(choice);
    if (typeof window !== 'undefined' && 'vibrate' in navigator) {
      navigator.vibrate(choice === 'YES' ? [25, 30, 35] : [40, 20]);
    }

    setUserVotes(prev => {
      const next = { ...prev, [eventId]: choice };
      try {
        localStorage.setItem('mirairadar_user_votes', JSON.stringify(next));
      } catch {}
      return next;
    });

    // ストリーク日数の更新
    setStreak(prev => {
      const today = new Date().toISOString().split('T')[0];
      if (prev.lastVoteDate === today) {
        return prev;
      }

      const lastDate = new Date(prev.lastVoteDate);
      const currentDate = new Date(today);
      const diffTime = Math.abs(currentDate.getTime() - lastDate.getTime());
      const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

      let nextStreak = 1;
      if (diffDays === 1) {
        nextStreak = prev.currentStreak + 1;
      }

      const next: StreakData = {
        currentStreak: nextStreak,
        lastVoteDate: today,
        maxStreak: Math.max(prev.maxStreak, nextStreak),
        totalVotedDays: prev.totalVotedDays + 1,
      };

      try {
        localStorage.setItem('mirairadar_streak', JSON.stringify(next));
      } catch {}
      return next;
    });

    // ローカルステートを即時更新
    setEvents(prev => prev.map(item => {
      if (item.id === eventId) {
        const yesAdd = choice === 'YES' ? 1 : 0;
        const noAdd = choice === 'NO' ? 1 : 0;
        const newYes = item.japanVotes.yes + yesAdd;
        const newNo = item.japanVotes.no + noAdd;
        const newTotal = newYes + newNo;
        return {
          ...item,
          japanVotes: {
            yes: newYes,
            no: newNo,
            total: newTotal,
            percentYes: Math.round((newYes / newTotal) * 100),
          }
        };
      }
      return item;
    }));

    // Supabaseへ非同期送信
    return submitVote(eventId, choice);
  };

  // 投票した銘柄のうち結果確定している件数
  const resolvedNotificationsCount = Object.keys(userVotes).filter(id => {
    const ev = events.find(e => e.id === id || e.slug === id);
    return ev && Boolean(ev.resolvedChoice);
  }).length;

  const marketId = path.startsWith('/market/') ? decodeURIComponent(path.slice('/market/'.length)) : null;
  const market = marketId ? events.find(e => e.id === marketId || e.slug === marketId) : undefined;
  const modalEvent = modal && 'id' in modal ? events.find(e => e.id === modal.id) : undefined;

  const renderPage = () => {
    if (path === CHALLENGE.path) return <ChallengePage userVotes={userVotes} onVote={handleVote} onBack={goHome} />;
    if (market) {
      return (
        <MarketDetailPage
          item={market}
          allEvents={listedEvents}
          userVote={userVotes[market.id] || null}
          onVote={handleVote}
          onOpenShare={event => setModal({ kind: 'share', id: event.id })}
          onOpenEmbed={event => setModal({ kind: 'embed', id: event.id })}
          onOpenDataExport={event => setModal({ kind: 'data', id: event.id })}
          onSelectRelatedEvent={openMarket}
          onOpenGuide={() => navigate('/guide/polymarket-japan')}
        />
      );
    }
    if (marketId && !hasLoaded) return <Loading />;
    if (path.startsWith('/guide/')) return <GuideDetailPage allEvents={listedEvents} onSelectEvent={openMarket} />;
    switch (path) {
      case '/about': return <AboutPage onOpenPropose={() => setModal({ kind: 'propose' })} />;
      case '/track-record': return <TrackRecordPage />;
      case '/letter-to-mike': return <LetterToMikePage />;
      case '/ai-connector': return <AiConnectorPage onOpenDevelopers={() => navigate('/developers')} />;
      case '/developers': return <DevelopersPage onOpenAiConnector={() => navigate('/ai-connector')} />;
      case '/embed-guide':
      case '/widgets': return <EmbedGuidePage events={listedEvents} />;
      case '/creators':
      case '/creator-program': return <CreatorsPage onOpenPropose={() => setModal({ kind: 'propose' })} />;
      case '/forecast':
      case '/profile':
      case '/rankings':
        return <ForecastHubPage userVotes={userVotes} events={events} streak={streak} onOpenQuestions={openQuestions} onSelectEvent={openMarket} />;
      default:
        return (
          <HomePage
            events={listedEvents}
            userVotes={userVotes}
            onVote={handleVote}
            selectedCategory={selectedCategory}
            onSelectCategory={setSelectedCategory}
            onOpenDetail={openMarket}
            onOpenChallenge={() => navigate(CHALLENGE.path)}
            onOpenTrackRecord={() => navigate('/track-record')}
          />
        );
    }
  };

  // 管理画面は運営が手元で使う道具なので、旧来の見た目のまま残す
  if (path === '/admin' && isLocalhost) {
    return (
      <Suspense fallback={null}>
        <main className="container main-content">
          <AdminConsolePage onBack={goHome} events={events} onRefreshMarkets={loadMarketData} />
        </main>
      </Suspense>
    );
  }

  return (
    <div className="site-new">
      <Header
        onGoHome={goHome}
        onOpenQuestions={openQuestions}
        onOpenGuide={() => navigate('/guide/polymarket-japan')}
        onOpenAbout={() => navigate('/about')}
        onOpenTrackRecord={() => navigate('/track-record')}
        onOpenPropose={() => setModal({ kind: 'propose' })}
        onOpenMyForecast={() => navigate('/forecast')}
        userVotesCount={Object.keys(userVotes).length}
        resolvedNotificationsCount={resolvedNotificationsCount}
      />

      <main><Suspense fallback={<Loading />}>{renderPage()}</Suspense></main>

      {modal?.kind === 'propose' && <ProposeTopicModal onClose={closeModal} onOpenCreators={() => navigate('/creators')} />}
      {modal?.kind === 'share' && modalEvent && <ShareModal item={modalEvent} userVote={userVotes[modalEvent.id] || null} onClose={closeModal} />}
      {modal?.kind === 'embed' && modalEvent && <EmbedModal item={modalEvent} onClose={closeModal} />}
      {modal?.kind === 'data' && modalEvent && <DataExportModal item={modalEvent} onClose={closeModal} />}
      {modal?.kind === 'howto' && <OnboardingModal onClose={closeModal} onStart={() => { closeModal(); openQuestions(); }} />}
      {(modal?.kind === 'terms' || modal?.kind === 'privacy') && <TermsModal initialTab={modal.kind} onClose={closeModal} />}

      <ComplianceBanner
        onOpenAbout={() => navigate('/about')}
        onOpenAiConnector={() => navigate('/ai-connector')}
        onOpenDevelopers={() => navigate('/developers')}
        onOpenEmbedGuide={() => navigate('/embed-guide')}
        onOpenCreators={() => navigate('/creators')}
        onOpenLetter={() => navigate('/letter-to-mike')}
        onOpenOnboarding={() => setModal({ kind: 'howto' })}
        onOpenTerms={() => setModal({ kind: 'terms' })}
        onOpenPrivacy={() => setModal({ kind: 'privacy' })}
      />
      {import.meta.env.DEV && <button className="textlink" onClick={() => navigate('/admin')}>管理画面を開く（手元だけに表示）</button>}
    </div>
  );
}

export default App;
