import { useState, useEffect, useCallback, lazy, Suspense, useRef } from 'react';
import { Header } from './components/Header';
import { TradingTerminal } from './components/TradingTerminal';
import { MobileStickyVoteBar } from './components/MobileStickyVoteBar';
import { EventModal } from './components/EventModal';
import { OgpPreviewModal } from './components/OgpPreviewModal';
import { ComplianceBanner } from './components/ComplianceBanner';
import { ProposeTopicModal } from './components/ProposeTopicModal';
import { SpreadRankingSection } from './components/SpreadRankingSection';
import { FeaturedHeroSection } from './components/FeaturedHeroSection';
import { AllMarketsGrid } from './components/AllMarketsGrid';
import { OnboardingModal } from './components/OnboardingModal';
import { EmbedModal } from './components/EmbedModal';
import { DataExportModal } from './components/DataExportModal';
import { PwaInstallBanner } from './components/PwaInstallBanner';
import { TermsModal } from './components/TermsModal';
import { InfographicStudioModal } from './components/InfographicStudioModal';

// 🚀 コードスプリッティング（初期ロード爆速化）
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
import { ChallengeBanner } from './components/ChallengeBanner';
import { cyberSound } from './utils/cyberSound';
import type { MarketItem, CategoryType, StreakData } from './types';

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

  const [selectedCategory, setSelectedCategory] = useState<CategoryType>('trending');
  const [events, setEvents] = useState<MarketItem[]>(INITIAL_EVENTS);
  const [selectedModalEvent, setSelectedModalEvent] = useState<MarketItem | null>(null);
  const [selectedShareEvent, setSelectedShareEvent] = useState<MarketItem | null>(null);
  const [selectedEmbedEvent, setSelectedEmbedEvent] = useState<MarketItem | null>(null);
  const [selectedDataExportEvent, setSelectedDataExportEvent] = useState<MarketItem | null>(null);
  const [selectedInfographicEvent, setSelectedInfographicEvent] = useState<MarketItem | null>(null);
  const [isProposeModalOpen, setIsProposeModalOpen] = useState(false);
  const [isTermsOpen, setIsTermsOpen] = useState(false);
  const [termsTab, setTermsTab] = useState<'terms' | 'privacy'>('terms');
  
  // 🎍 予想チャレンジ。開いているかは state に持たず、描画のたびに URL から決める。
  //   他ページを開く処理は必ず pushState するので、各 handleOpen* に「閉じる」を足す必要がない
  const isChallengeOpen = typeof window !== 'undefined'
    && (window.location.pathname.replace(/\/+$/, '') || '/') === CHALLENGE.path;
  const [, rerenderOnNavigation] = useState(0);
  useEffect(() => {
    const onPopState = () => rerenderOnNavigation(n => n + 1);
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);
  const handleOpenChallenge = () => {
    window.history.pushState({}, '', CHALLENGE.path);
    rerenderOnNavigation(n => n + 1);
    window.scrollTo({ top: 0 });
  };

  // 初回オンボーディング表示判定
  const [isOnboardingOpen, setIsOnboardingOpen] = useState(() => {
    try {
      return !localStorage.getItem('mirairadar_onboarded');
    } catch {
      return false;
    }
  });
  
  // 📖 ガイド記事ページルーティング (/guide/:slug) - 末尾スラッシュ完全耐性
  const [guideSlug, setGuideSlug] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    const cleanPath = window.location.pathname.replace(/\/+$/, '') || '/';
    const match = cleanPath.match(/^\/guide\/(.+)$/);
    return match ? decodeURIComponent(match[1]) : null;
  });

  // 個別銘柄ページルーティング (/market/:slug or /market/:id) - 末尾スラッシュ完全耐性
  const [detailMarketId, setDetailMarketId] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    const cleanPath = window.location.pathname.replace(/\/+$/, '') || '/';
    const match = cleanPath.match(/^\/market\/(.+)$/);
    return match ? decodeURIComponent(match[1]) : null;
  });

  const isLocalhost = typeof window !== 'undefined' && (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');

  // 🏆 予報士ハブ個別ページルーティング (/forecast, /profile, /rankings)
  const [isForecastHubOpen, setIsForecastHubOpen] = useState(() => {
    if (typeof window === 'undefined') return false;
    const cleanPath = window.location.pathname.replace(/\/+$/, '') || '/';
    return (
      cleanPath === '/forecast' ||
      cleanPath === '/profile' ||
      cleanPath === '/rankings'
    );
  });

  // 🏛️ 公式「About Us（私たちについて）」ページルーティング (/about) - 末尾スラッシュ完全耐性
  const [isAboutPageOpen, setIsAboutPageOpen] = useState(() => {
    if (typeof window === 'undefined') return false;
    const cleanPath = window.location.pathname.replace(/\/+$/, '') || '/';
    return cleanPath === '/about';
  });

  // 🎯 的中トラックレコード (/track-record) - 末尾スラッシュ完全耐性
  const [isTrackRecordOpen, setIsTrackRecordOpen] = useState(() => {
    if (typeof window === 'undefined') return false;
    const cleanPath = window.location.pathname.replace(/\/+$/, '') || '/';
    return cleanPath === '/track-record';
  });

  // 🔌 メディア・ブログ向け 埋め込み配給ガイド (/embed-guide, /widgets) - 末尾スラッシュ完全耐性
  const [isEmbedGuideOpen, setIsEmbedGuideOpen] = useState(() => {
    if (typeof window === 'undefined') return false;
    const cleanPath = window.location.pathname.replace(/\/+$/, '') || '/';
    return cleanPath === '/embed-guide' || cleanPath === '/widgets';
  });

  // 🎓 公認クリエイター制度 ＆ 独自銘柄申請 (/creators, /creator-program) - 末尾スラッシュ完全耐性
  const [isCreatorsOpen, setIsCreatorsOpen] = useState(() => {
    if (typeof window === 'undefined') return false;
    const cleanPath = window.location.pathname.replace(/\/+$/, '') || '/';
    return cleanPath === '/creators' || cleanPath === '/creator-program';
  });

  // 本番環境で /admin にアクセスされた場合は即座にトップページへ自動リダイレクト
  useEffect(() => {
    if (!isLocalhost && typeof window !== 'undefined' && (window.location.pathname.replace(/\/+$/, '') || '/') === '/admin') {
      window.history.replaceState({}, '', '/');
    }
  }, [isLocalhost]);

  const [isLetterPageOpen, setIsLetterPageOpen] = useState(() => {
    if (typeof window === 'undefined') return false;
    return (window.location.pathname.replace(/\/+$/, '') || '/') === '/letter-to-mike';
  });
  const [isAiConnectorOpen, setIsAiConnectorOpen] = useState(() => {
    if (typeof window === 'undefined') return false;
    const cleanPath = window.location.pathname.replace(/\/+$/, '') || '/';
    return cleanPath === '/ai-connector';
  });
  const [isDevelopersOpen, setIsDevelopersOpen] = useState(() => {
    if (typeof window === 'undefined') return false;
    const cleanPath = window.location.pathname.replace(/\/+$/, '') || '/';
    return cleanPath === '/developers';
  });
  const [isAdminOpen, setIsAdminOpen] = useState(() => {
    if (typeof window === 'undefined') return false;
    return isLocalhost && (window.location.pathname.replace(/\/+$/, '') || '/') === '/admin';
  });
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
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [activeTopicId, setActiveTopicId] = useState<string | null>(null);

  // URL 履歴管理
  const handleOpenAbout = () => {
    setDetailMarketId(null);
    setGuideSlug(null);
    setIsAdminOpen(false);
    setIsLetterPageOpen(false);
    setIsAiConnectorOpen(false);
    setIsForecastHubOpen(false);
    setIsAboutPageOpen(true);
    setIsTrackRecordOpen(false);
    setIsEmbedGuideOpen(false);
    setIsCreatorsOpen(false);
    window.history.pushState({}, '', '/about');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleCloseAbout = () => {
    setIsAboutPageOpen(false);
    setIsTrackRecordOpen(false);
    setIsEmbedGuideOpen(false);
    setIsCreatorsOpen(false);
    window.history.pushState({}, '', '/');
  };

  const handleOpenTrackRecord = () => {
    setDetailMarketId(null);
    setGuideSlug(null);
    setIsAdminOpen(false);
    setIsLetterPageOpen(false);
    setIsAiConnectorOpen(false);
    setIsForecastHubOpen(false);
    setIsAboutPageOpen(false);
    setIsTrackRecordOpen(true);
    setIsEmbedGuideOpen(false);
    setIsCreatorsOpen(false);
    window.history.pushState({}, '', '/track-record');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleCloseTrackRecord = () => {
    setIsTrackRecordOpen(false);
    window.history.pushState({}, '', '/');
  };

  const handleOpenEmbedGuide = () => {
    setDetailMarketId(null);
    setGuideSlug(null);
    setIsAdminOpen(false);
    setIsLetterPageOpen(false);
    setIsAiConnectorOpen(false);
    setIsForecastHubOpen(false);
    setIsAboutPageOpen(false);
    setIsTrackRecordOpen(false);
    setIsEmbedGuideOpen(true);
    setIsCreatorsOpen(false);
    window.history.pushState({}, '', '/embed-guide');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleCloseEmbedGuide = () => {
    setIsEmbedGuideOpen(false);
    window.history.pushState({}, '', '/');
  };

  const handleOpenCreators = () => {
    setDetailMarketId(null);
    setGuideSlug(null);
    setIsAdminOpen(false);
    setIsLetterPageOpen(false);
    setIsAiConnectorOpen(false);
    setIsForecastHubOpen(false);
    setIsAboutPageOpen(false);
    setIsTrackRecordOpen(false);
    setIsEmbedGuideOpen(false);
    setIsCreatorsOpen(true);
    window.history.pushState({}, '', '/creators');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleCloseCreators = () => {
    setIsCreatorsOpen(false);
    window.history.pushState({}, '', '/');
  };

  const handleOpenMarketDetail = (market: MarketItem) => {
    setIsAboutPageOpen(false);
    setIsTrackRecordOpen(false);
    setIsEmbedGuideOpen(false);
    setIsCreatorsOpen(false);
    setIsAiConnectorOpen(false);
    setIsForecastHubOpen(false);
    setIsAdminOpen(false);
    setIsLetterPageOpen(false);
    setGuideSlug(null);
    setDetailMarketId(market.slug || market.id);
    window.history.pushState({}, '', `/market/${encodeURIComponent(market.slug || market.id)}`);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleCloseMarketDetail = () => {
    setDetailMarketId(null);
    window.history.pushState({}, '', '/');
  };

  const handleOpenGuide = (slug: string = 'polymarket-japan') => {
    setDetailMarketId(null);
    setIsAboutPageOpen(false);
    setIsTrackRecordOpen(false);
    setIsEmbedGuideOpen(false);
    setIsCreatorsOpen(false);
    setIsAdminOpen(false);
    setIsLetterPageOpen(false);
    setIsAiConnectorOpen(false);
    setIsForecastHubOpen(false);
    setGuideSlug(slug);
    window.history.pushState({}, '', `/guide/${encodeURIComponent(slug)}`);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleCloseGuide = () => {
    setGuideSlug(null);
    window.history.pushState({}, '', '/');
  };

  const handleOpenLetter = () => {
    setDetailMarketId(null);
    setGuideSlug(null);
    setIsAboutPageOpen(false);
    setIsTrackRecordOpen(false);
    setIsEmbedGuideOpen(false);
    setIsCreatorsOpen(false);
    setIsAdminOpen(false);
    setIsAiConnectorOpen(false);
    setIsForecastHubOpen(false);
    setIsLetterPageOpen(true);
    window.history.pushState({}, '', '/letter-to-mike');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleCloseLetter = () => {
    setIsLetterPageOpen(false);
    window.history.pushState({}, '', '/');
  };

  const handleOpenForecastHub = () => {
    setDetailMarketId(null);
    setGuideSlug(null);
    setIsAboutPageOpen(false);
    setIsTrackRecordOpen(false);
    setIsEmbedGuideOpen(false);
    setIsCreatorsOpen(false);
    setIsAdminOpen(false);
    setIsLetterPageOpen(false);
    setIsAiConnectorOpen(false);
    setIsForecastHubOpen(true);
    window.history.pushState({}, '', '/forecast');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleCloseForecastHub = () => {
    setIsForecastHubOpen(false);
    window.history.pushState({}, '', '/');
  };

  const handleOpenAdmin = () => {
    setDetailMarketId(null);
    setGuideSlug(null);
    setIsAboutPageOpen(false);
    setIsTrackRecordOpen(false);
    setIsEmbedGuideOpen(false);
    setIsCreatorsOpen(false);
    setIsLetterPageOpen(false);
    setIsAiConnectorOpen(false);
    setIsForecastHubOpen(false);
    setIsAdminOpen(true);
    window.history.pushState({}, '', '/admin');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleCloseAdmin = () => {
    setIsAdminOpen(false);
    window.history.pushState({}, '', '/');
  };

  const handleOpenAiConnector = () => {
    setDetailMarketId(null);
    setGuideSlug(null);
    setIsAboutPageOpen(false);
    setIsTrackRecordOpen(false);
    setIsEmbedGuideOpen(false);
    setIsCreatorsOpen(false);
    setIsAdminOpen(false);
    setIsLetterPageOpen(false);
    setIsForecastHubOpen(false);
    setIsDevelopersOpen(false);
    setIsAiConnectorOpen(true);
    window.history.pushState({}, '', '/ai-connector');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleCloseAiConnector = () => {
    setIsAiConnectorOpen(false);
    window.history.pushState({}, '', '/');
  };

  const handleOpenDevelopers = () => {
    setDetailMarketId(null);
    setGuideSlug(null);
    setIsAboutPageOpen(false);
    setIsTrackRecordOpen(false);
    setIsEmbedGuideOpen(false);
    setIsCreatorsOpen(false);
    setIsAdminOpen(false);
    setIsLetterPageOpen(false);
    setIsForecastHubOpen(false);
    setIsAiConnectorOpen(false);
    setIsDevelopersOpen(true);
    window.history.pushState({}, '', '/developers');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleCloseDevelopers = () => {
    setIsDevelopersOpen(false);
    window.history.pushState({}, '', '/');
  };

  const handleGoHome = () => {
    setDetailMarketId(null);
    setGuideSlug(null);
    setIsAboutPageOpen(false);
    setIsTrackRecordOpen(false);
    setIsEmbedGuideOpen(false);
    setIsCreatorsOpen(false);
    setIsLetterPageOpen(false);
    setIsAdminOpen(false);
    setIsAiConnectorOpen(false);
    setIsDevelopersOpen(false);
    setIsForecastHubOpen(false);
    setSelectedCategory('trending');
    setActiveTopicId(null);
    window.history.pushState({}, '', '/');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // ブラウザの戻る・進む (popstate) の監視
  useEffect(() => {
    const handlePopState = () => {
      const rawPath = window.location.pathname;
      const path = rawPath.replace(/\/+$/, '') || '/';
      if (path === '/' || path === '') {
        setIsAboutPageOpen(false);
        setIsTrackRecordOpen(false);
        setIsEmbedGuideOpen(false);
        setIsCreatorsOpen(false);
        setIsAdminOpen(false);
        setIsLetterPageOpen(false);
        setIsAiConnectorOpen(false);
        setIsForecastHubOpen(false);
        setDetailMarketId(null);
        setGuideSlug(null);
      } else if (path === '/about') {
        setIsAboutPageOpen(true);
        setIsTrackRecordOpen(false);
        setIsEmbedGuideOpen(false);
        setIsCreatorsOpen(false);
        setIsAdminOpen(false);
        setIsLetterPageOpen(false);
        setIsAiConnectorOpen(false);
        setIsForecastHubOpen(false);
        setDetailMarketId(null);
        setGuideSlug(null);
      } else if (path === '/track-record') {
        setIsTrackRecordOpen(true);
        setIsAboutPageOpen(false);
        setIsEmbedGuideOpen(false);
        setIsCreatorsOpen(false);
        setIsAdminOpen(false);
        setIsLetterPageOpen(false);
        setIsAiConnectorOpen(false);
        setIsForecastHubOpen(false);
        setDetailMarketId(null);
        setGuideSlug(null);
      } else if (path === '/embed-guide' || path === '/widgets') {
        setIsEmbedGuideOpen(true);
        setIsAboutPageOpen(false);
        setIsTrackRecordOpen(false);
        setIsCreatorsOpen(false);
        setIsAdminOpen(false);
        setIsLetterPageOpen(false);
        setIsAiConnectorOpen(false);
        setIsForecastHubOpen(false);
        setDetailMarketId(null);
        setGuideSlug(null);
      } else if (path === '/creators' || path === '/creator-program') {
        setIsCreatorsOpen(true);
        setIsAboutPageOpen(false);
        setIsTrackRecordOpen(false);
        setIsEmbedGuideOpen(false);
        setIsAdminOpen(false);
        setIsLetterPageOpen(false);
        setIsAiConnectorOpen(false);
        setIsForecastHubOpen(false);
        setDetailMarketId(null);
        setGuideSlug(null);
      } else if (path === '/admin') {
        if (isLocalhost) {
          setIsAboutPageOpen(false);
          setIsTrackRecordOpen(false);
          setIsEmbedGuideOpen(false);
          setIsCreatorsOpen(false);
          setIsAdminOpen(true);
          setIsLetterPageOpen(false);
          setIsAiConnectorOpen(false);
          setIsForecastHubOpen(false);
          setDetailMarketId(null);
          setGuideSlug(null);
        } else {
          window.history.replaceState({}, '', '/');
          setIsAboutPageOpen(false);
          setIsTrackRecordOpen(false);
          setIsEmbedGuideOpen(false);
          setIsCreatorsOpen(false);
          setIsAdminOpen(false);
          setIsLetterPageOpen(false);
          setIsAiConnectorOpen(false);
          setIsForecastHubOpen(false);
          setDetailMarketId(null);
          setGuideSlug(null);
        }
      } else if (path === '/letter-to-mike') {
        setIsAboutPageOpen(false);
        setIsTrackRecordOpen(false);
        setIsEmbedGuideOpen(false);
        setIsCreatorsOpen(false);
        setIsAdminOpen(false);
        setIsLetterPageOpen(true);
        setIsAiConnectorOpen(false);
        setIsForecastHubOpen(false);
        setDetailMarketId(null);
        setGuideSlug(null);
      } else if (path === '/ai-connector') {
        setIsAboutPageOpen(false);
        setIsTrackRecordOpen(false);
        setIsEmbedGuideOpen(false);
        setIsCreatorsOpen(false);
        setIsAdminOpen(false);
        setIsLetterPageOpen(false);
        setIsDevelopersOpen(false);
        setIsAiConnectorOpen(true);
        setIsForecastHubOpen(false);
        setDetailMarketId(null);
        setGuideSlug(null);
      } else if (path === '/developers') {
        setIsAboutPageOpen(false);
        setIsTrackRecordOpen(false);
        setIsEmbedGuideOpen(false);
        setIsCreatorsOpen(false);
        setIsAdminOpen(false);
        setIsLetterPageOpen(false);
        setIsAiConnectorOpen(false);
        setIsDevelopersOpen(true);
        setIsForecastHubOpen(false);
        setDetailMarketId(null);
        setGuideSlug(null);
      } else if (path === '/forecast' || path === '/profile' || path === '/rankings') {
        setIsAboutPageOpen(false);
        setIsTrackRecordOpen(false);
        setIsEmbedGuideOpen(false);
        setIsCreatorsOpen(false);
        setIsAdminOpen(false);
        setIsLetterPageOpen(false);
        setIsAiConnectorOpen(false);
        setIsForecastHubOpen(true);
        setDetailMarketId(null);
        setGuideSlug(null);
      } else {
        const guideMatch = path.match(/^\/guide\/(.+)$/);
        if (guideMatch) {
          setGuideSlug(decodeURIComponent(guideMatch[1]));
          setDetailMarketId(null);
          setIsAboutPageOpen(false);
          setIsTrackRecordOpen(false);
          setIsEmbedGuideOpen(false);
          setIsCreatorsOpen(false);
          setIsAdminOpen(false);
          setIsLetterPageOpen(false);
          setIsAiConnectorOpen(false);
          setIsForecastHubOpen(false);
          return;
        }

        const match = path.match(/^\/market\/(.+)$/);
        if (match) {
          setDetailMarketId(decodeURIComponent(match[1]));
          setGuideSlug(null);
          setIsAboutPageOpen(false);
          setIsTrackRecordOpen(false);
          setIsEmbedGuideOpen(false);
          setIsCreatorsOpen(false);
          setIsAdminOpen(false);
          setIsLetterPageOpen(false);
          setIsAiConnectorOpen(false);
          setIsForecastHubOpen(false);
        } else {
          setDetailMarketId(null);
          setGuideSlug(null);
          setIsAboutPageOpen(false);
          setIsTrackRecordOpen(false);
          setIsEmbedGuideOpen(false);
          setIsCreatorsOpen(false);
          setIsAdminOpen(false);
          setIsLetterPageOpen(false);
          setIsAiConnectorOpen(false);
          setIsForecastHubOpen(false);
        }
      }
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [isLocalhost]);

  // 管理者ショートカット (ローカル環境でのみ有効: Cmd + Shift + A)
  useEffect(() => {
    if (!isLocalhost) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.shiftKey && (e.key === 'a' || e.key === 'A')) {
        e.preventDefault();
        setIsAdminOpen(prev => {
          const next = !prev;
          window.history.pushState({}, '', next ? '/admin' : '/');
          return next;
        });
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isLocalhost]);

  // 1. Polymarket API ＆ Supabase データの完全自動同期
  const loadMarketData = useCallback(async () => {
    setIsRefreshing(true);
    try {
      const liveItems = await fetchLivePolymarketMarkets();
      const baseItems = liveItems.length > 0 ? liveItems : INITIAL_EVENTS;
      
      // Supabaseの投票データを合成
      const synced = await syncVotesFromSupabase(baseItems);
      setEvents(synced);

      // URLルーティングチェック
      const pathname = window.location.pathname;
      if (pathname === '/admin') {
        setIsAdminOpen(true);
      } else if (pathname === '/letter-to-mike') {
        setIsLetterPageOpen(true);
      } else if (pathname.startsWith('/topic/')) {
        const targetSlug = pathname.replace('/topic/', '').trim();
        const matched = synced.find(e => e.slug === targetSlug || e.id === targetSlug);
        if (matched) {
          setActiveTopicId(matched.id);
        }
      }
    } catch (err) {
      console.error('Error loading market data:', err);
    } finally {
      setIsRefreshing(false);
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

  // カテゴリー別フィルタリング（🔥人気急上昇対応）
  const filteredEvents = listedEvents.filter((m) => {
    if (selectedCategory === 'all') return true;
    if (selectedCategory === 'trending') {
      return m.isTrending || m.volume24hUsd > 80000 || Math.abs(m.probChange24h) >= 6;
    }
    return m.category === selectedCategory;
  });

  // 3. 実データ集計（掲載中の銘柄のみ）
  const totalVolume = listedEvents.reduce((sum, item) => sum + item.totalVolumeUsd, 0);
  const totalMarketsCount = listedEvents.length;
  const totalJapanVotes = listedEvents.reduce((sum, item) => sum + item.japanVotes.total, 0);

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

  const currentFocusedEvent = listedEvents.find(e => e.id === activeTopicId) || filteredEvents[0] || listedEvents[0];

  return (
    <div className="min-h-screen bg-primary pb-36 md:pb-12">
      <Header
        selectedCategory={selectedCategory}
        // チャレンジ中は一覧が無く、押しても何も起きないので絞り込みを出さない
        onSelectCategory={isChallengeOpen ? undefined : setSelectedCategory}
        onRefresh={loadMarketData}
        isRefreshing={isRefreshing}
        totalVolume={totalVolume}
        totalMarketsCount={totalMarketsCount}
        totalJapanVotes={totalJapanVotes}
        onOpenLetter={handleOpenLetter}
        onOpenGuide={handleOpenGuide}
        onOpenAbout={handleOpenAbout}
        onOpenTrackRecord={handleOpenTrackRecord}
        onGoHome={handleGoHome}
        onOpenPropose={() => setIsProposeModalOpen(true)}
        onOpenMyForecast={handleOpenForecastHub}
        onOpenOnboarding={() => setIsOnboardingOpen(true)}
        onOpenAiConnector={handleOpenAiConnector}
        userVotesCount={Object.keys(userVotes).length}
        streakDays={streak.currentStreak}
        resolvedNotificationsCount={resolvedNotificationsCount}
      />

      {isChallengeOpen ? (
        <Suspense fallback={<div className="container main-content py-16 text-center text-cyan-400 text-xs">読み込み中…</div>}>
          <main className="container main-content">
            <ChallengePage userVotes={userVotes} onVote={handleVote} onBack={handleGoHome} />
          </main>
        </Suspense>
      ) : isAdminOpen && isLocalhost ? (
        <Suspense fallback={<div className="container main-content py-16 text-center text-cyan-400 font-mono text-xs">⚡ LOADING MISSION CONTROL...</div>}>
          <main className="container main-content">
            <AdminConsolePage
              onBack={handleCloseAdmin}
              events={events}
              onRefreshMarkets={loadMarketData}
            />
          </main>
        </Suspense>
      ) : isAboutPageOpen ? (
        <Suspense fallback={<div className="container main-content py-16 text-center text-cyan-400 font-mono text-xs">⚡ LOADING ABOUT...</div>}>
          <main className="container main-content">
            <AboutPage
              onBack={handleCloseAbout}
              onOpenProposeModal={() => setIsProposeModalOpen(true)}
            />
          </main>
        </Suspense>
      ) : isTrackRecordOpen ? (
        <Suspense fallback={<div className="container main-content py-16 text-center text-cyan-400 font-mono text-xs">⚡ LOADING TRACK RECORD...</div>}>
          <main className="container main-content">
            <TrackRecordPage onBack={handleCloseTrackRecord} />
          </main>
        </Suspense>
      ) : guideSlug ? (
        <Suspense fallback={<div className="container main-content py-16 text-center text-cyan-400 font-mono text-xs">⚡ LOADING GUIDE...</div>}>
          <main className="container main-content">
            <GuideDetailPage
              slug={guideSlug}
              allEvents={listedEvents}
              onSelectEvent={(ev) => handleOpenMarketDetail(ev)}
              onBack={handleCloseGuide}
            />
          </main>
        </Suspense>
      ) : isLetterPageOpen ? (
        <Suspense fallback={<div className="container main-content py-16 text-center text-cyan-400 font-mono text-xs">⚡ LOADING PROTOCOL...</div>}>
          <main className="container main-content">
            <LetterToMikePage onBack={handleCloseLetter} />
          </main>
        </Suspense>
      ) : isAiConnectorOpen ? (
        <Suspense fallback={<div className="container main-content py-16 text-center text-cyan-400 font-mono text-xs">⚡ LOADING CONNECTOR...</div>}>
          <main className="container main-content">
            <AiConnectorPage 
              onBack={handleCloseAiConnector} 
              onOpenDevelopers={handleOpenDevelopers}
            />
          </main>
        </Suspense>
      ) : isDevelopersOpen ? (
        <Suspense fallback={<div className="container main-content py-16 text-center text-cyan-400 font-mono text-xs">⚡ LOADING DEVELOPERS API...</div>}>
          <main className="container main-content">
            <DevelopersPage 
              onBack={handleCloseDevelopers} 
              onOpenAiConnector={handleOpenAiConnector}
            />
          </main>
        </Suspense>
      ) : isEmbedGuideOpen ? (
        <Suspense fallback={<div className="container main-content py-16 text-center text-cyan-400 font-mono text-xs">⚡ LOADING EMBED GUIDE...</div>}>
          <main className="container main-content">
            <EmbedGuidePage
              onBack={handleCloseEmbedGuide}
              events={events}
              onSelectEvent={handleOpenMarketDetail}
            />
          </main>
        </Suspense>
      ) : isCreatorsOpen ? (
        <Suspense fallback={<div className="container main-content py-16 text-center text-cyan-400 font-mono text-xs">⚡ LOADING CREATORS PROGRAM...</div>}>
          <main className="container main-content">
            <CreatorsPage
              onBack={handleCloseCreators}
              onOpenPropose={() => setIsProposeModalOpen(true)}
            />
          </main>
        </Suspense>
      ) : isForecastHubOpen ? (
        <Suspense fallback={<div className="container main-content py-16 text-center text-cyan-400 font-mono text-xs">⚡ LOADING HUB...</div>}>
          <main className="container main-content">
            <ForecastHubPage
              userVotes={userVotes}
              events={events}
              streak={streak}
              onBack={handleCloseForecastHub}
              onSelectEvent={(ev) => handleOpenMarketDetail(ev)}
            />
          </main>
        </Suspense>
      ) : detailMarketId && events.find(e => e.id === detailMarketId || e.slug === detailMarketId) ? (
        <Suspense fallback={<div className="container main-content py-16 text-center text-cyan-400 font-mono text-xs">⚡ LOADING MARKET...</div>}>
          <main className="container main-content">
            <MarketDetailPage
              item={events.find(e => e.id === detailMarketId || e.slug === detailMarketId)!}
              allEvents={listedEvents}
              userVote={userVotes[events.find(e => e.id === detailMarketId || e.slug === detailMarketId)!.id] || null}
              onVote={handleVote}
              onOpenShare={(event) => setSelectedShareEvent(event)}
              onOpenEmbed={(event) => setSelectedEmbedEvent(event)}
              onOpenDataExport={(event) => setSelectedDataExportEvent(event)}
              onOpenInfographicStudio={(event) => setSelectedInfographicEvent(event)}
              onBack={handleCloseMarketDetail}
              onSelectRelatedEvent={handleOpenMarketDetail}
              onOpenGuide={handleOpenGuide}
            />
          </main>
        </Suspense>
      ) : (
        <>
          <main className="container main-content">
            {/* N-59: トップページに h1 が無く、最初の見出しが銘柄タイトルの h2 だった。
                視覚的にはヘッダーがブランドを担っているので、意味だけを補う。 */}
            <h1 className="page-heading-sr">
              未来レーダー ｜ 世界の集合知（Polymarket）と日本の世論を並べて見る
            </h1>

            <ChallengeBanner userVotes={userVotes} onOpen={handleOpenChallenge} />

            {/* 証券会社風 プロトレーディングターミナル */}
            <TradingTerminal
              events={filteredEvents}
              userVotes={userVotes}
              onVote={handleVote}
              onOpenModal={(event) => setSelectedModalEvent(event)}
              onOpenShare={(event) => setSelectedShareEvent(event)}
              activeEventId={activeTopicId}
              onOpenPropose={() => setIsProposeModalOpen(true)}
              onOpenDetail={handleOpenMarketDetail}
            />

            {/* 🎬 注目のシネマティック・オラクル（Featured Hero Cards） */}
            <FeaturedHeroSection
              events={listedEvents}
              userVotes={userVotes}
              onSelectEvent={handleOpenMarketDetail}
            />

            {/* ⚡ 注目の世論スプレッド乖離ランキング（キラー第1弾） */}
            <SpreadRankingSection
              events={listedEvents}
              userVotes={userVotes}
              onVote={handleVote}
              onSelectEvent={handleOpenMarketDetail}
              onOpenDetail={handleOpenMarketDetail}
              onOpenShare={(event) => setSelectedShareEvent(event)}
            />

            {/* 🎴 すべての観測銘柄（全銘柄カードグリッド ＆ 即時投票） */}
            <AllMarketsGrid
              events={listedEvents}
              userVotes={userVotes}
              selectedCategory={selectedCategory}
              onSelectCategory={setSelectedCategory}
              onVote={handleVote}
              onSelectEvent={handleOpenMarketDetail}
              onOpenDetail={handleOpenMarketDetail}
            />
          </main>

          {/* モバイル用 固定フローティング投票バー */}
          {currentFocusedEvent && (
            <MobileStickyVoteBar
              event={currentFocusedEvent}
              userVote={userVotes[currentFocusedEvent.id] || null}
              onVote={handleVote}
              onOpenShare={(event) => setSelectedShareEvent(event)}
            />
          )}
        </>
      )}

      {/* ユーザー提案モーダル */}
      <ProposeTopicModal
        isOpen={isProposeModalOpen}
        onClose={() => setIsProposeModalOpen(false)}
        onOpenCreators={handleOpenCreators}
      />

      {/* 詳細分析モーダル */}
      <EventModal
        item={selectedModalEvent}
        onClose={() => setSelectedModalEvent(null)}
        userVote={selectedModalEvent ? userVotes[selectedModalEvent.id] || null : null}
        onVote={handleVote}
        onOpenShare={(item) => {
          setSelectedModalEvent(null);
          setSelectedShareEvent(item);
        }}
      />

      {/* X シェアモーダル */}
      <OgpPreviewModal
        item={selectedShareEvent}
        onClose={() => setSelectedShareEvent(null)}
        userVote={selectedShareEvent ? userVotes[selectedShareEvent.id] || null : null}
      />

      {/* </> 記事・ブログ埋め込みウィジェットモーダル */}
      <EmbedModal
        item={selectedEmbedEvent}
        onClose={() => setSelectedEmbedEvent(null)}
        onOpenEmbedGuide={handleOpenEmbedGuide}
      />

      {/* 📊 金融オルタナティブデータ取得ハブ (CSV / WebMCP / JSON) */}
      <DataExportModal
        item={selectedDataExportEvent}
        onClose={() => setSelectedDataExportEvent(null)}
        onOpenAiConnector={handleOpenAiConnector}
      />

      {/* 🎨 𝕏速報インフォグラフィック・スタジオ */}
      <InfographicStudioModal
        item={selectedInfographicEvent}
        onClose={() => setSelectedInfographicEvent(null)}
      />



      {/* 🌟 初見オンボーディング・クイックガイドモーダル */}
      <OnboardingModal
        isOpen={isOnboardingOpen && !isChallengeOpen}
        onClose={() => setIsOnboardingOpen(false)}
        onStartPredicting={() => {
          setIsOnboardingOpen(false);
          const topEvent = events.find((e) => e.isTrending) || events[0];
          if (topEvent) {
            setActiveTopicId(topEvent.id);
            setSelectedCategory('all');
          }
        }}
      />

      <ComplianceBanner
        onOpenAbout={handleOpenAbout}
        onOpenAiConnector={handleOpenAiConnector}
        onOpenDevelopers={handleOpenDevelopers}
        onOpenEmbedGuide={handleOpenEmbedGuide}
        onOpenCreators={handleOpenCreators}
        onOpenTerms={() => {
          setTermsTab('terms');
          setIsTermsOpen(true);
        }}
        onOpenPrivacy={() => {
          setTermsTab('privacy');
          setIsTermsOpen(true);
        }}
      />

      {/* ⚖️ 利用規約 ＆ プライバシーポリシーモーダル */}
      <TermsModal
        isOpen={isTermsOpen}
        onClose={() => setIsTermsOpen(false)}
        initialTab={termsTab}
      />

      {/* 📱 PWA インストール ＆ WebPush 的中通知バナー */}
      {!isChallengeOpen && <PwaInstallBanner />}

      {/* ローカル開発用/管理者用 司令室アクセスボタン (開発環境またはキーボードショートカットで表示) */}
      {import.meta.env.DEV && !isAdminOpen && (
        <button
          onClick={handleOpenAdmin}
          className="fixed bottom-2 left-2 z-50 text-[10px] font-mono font-bold bg-slate-900/90 text-amber-400/80 hover:text-amber-300 border border-amber-500/30 px-2 py-1 rounded shadow-lg backdrop-blur"
          title="未来レーダー 司令室（Admin Console）"
        >
          ⚡ MISSION CONTROL
        </button>
      )}
    </div>
  );
}

export default App;
