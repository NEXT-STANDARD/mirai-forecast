import React from 'react';

interface LogoProps {
  onGoHome?: () => void;
}

/** レーダーの円と、これから来る方角を指す扇形 */
export const LogoMark: React.FC<{ size?: number }> = ({ size = 34 }) => (
  <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true">
    <circle cx="20" cy="20" r="20" fill="#17130a" />
    <path d="M20 20L33 7A18 18 0 0 1 38 20z" fill="#ff4a2e" />
    <circle cx="20" cy="20" r="5" fill="#ffd21a" />
  </svg>
);

export const Logo: React.FC<LogoProps> = ({ onGoHome }) => (
  <a
    href="/"
    className="site-logo"
    aria-label="未来レーダー トップページへ"
    onClick={e => {
      if (!onGoHome || e.metaKey || e.ctrlKey || e.shiftKey) return;
      e.preventDefault();
      onGoHome();
    }}
  >
    <LogoMark />
    <span>未来レーダー</span>
  </a>
);
