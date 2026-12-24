import React, { useEffect, useState } from 'react';
import { Menu, X } from 'lucide-react';
import { Logo } from './Logo';
import { navClick } from '../utils/navClick';

interface HeaderProps {
  onGoHome: () => void;
  onOpenQuestions: () => void;
  onOpenGuide: (slug?: string) => void;
  onOpenAbout: () => void;
  onOpenTrackRecord: () => void;
  onOpenPropose: () => void;
  onOpenMyForecast: () => void;
  userVotesCount: number;
  resolvedNotificationsCount: number;
}

export const Header: React.FC<HeaderProps> = ({
  onGoHome,
  onOpenQuestions,
  onOpenGuide,
  onOpenAbout,
  onOpenTrackRecord,
  onOpenPropose,
  onOpenMyForecast,
  userVotesCount,
  resolvedNotificationsCount,
}) => {
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  useEffect(() => {
    if (!isMenuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => { if (e.key === 'Escape') setIsMenuOpen(false); };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isMenuOpen]);

  const go = (open: () => void) => navClick(() => { setIsMenuOpen(false); open(); });

  return (
    <header className="site-header">
      <Logo onGoHome={() => { setIsMenuOpen(false); onGoHome(); }} />
      <button
        className="site-menu-button"
        aria-expanded={isMenuOpen}
        aria-controls="site-nav"
        aria-label={isMenuOpen ? 'メニューを閉じる' : 'メニューを開く'}
        onClick={() => setIsMenuOpen(open => !open)}
      >
        {isMenuOpen ? <X size={26} strokeWidth={3} /> : <Menu size={26} strokeWidth={3} />}
      </button>
      <nav id="site-nav" className={`site-nav ${isMenuOpen ? 'is-open' : ''}`} aria-label="メイン">
        <a href="/#questions" onClick={go(onOpenQuestions)}>いまの問い</a>
        <a href="/track-record" onClick={go(onOpenTrackRecord)}>的中記録</a>
        <a href="/guide/polymarket-japan" onClick={go(() => onOpenGuide('polymarket-japan'))}>Polymarket解説</a>
        <a href="/about" onClick={go(onOpenAbout)}>このサイトについて</a>
        <a href="/forecast" onClick={go(onOpenMyForecast)}>
          自分の予想{userVotesCount > 0 && `（${userVotesCount}）`}
          {resolvedNotificationsCount > 0 && <span className="site-nav-new">結果あり</span>}
        </a>
        <button onClick={() => { setIsMenuOpen(false); onOpenPropose(); }}>問いを提案</button>
      </nav>
    </header>
  );
};
