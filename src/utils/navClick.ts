import type React from 'react';

/** 画面内の遷移に置き換える。別タブで開く操作（Ctrl/⌘/Shift+クリック）はブラウザに任せる */
export const navClick = (go: () => void) => (e: React.MouseEvent) => {
  if (e.metaKey || e.ctrlKey || e.shiftKey) return;
  e.preventDefault();
  go();
};
