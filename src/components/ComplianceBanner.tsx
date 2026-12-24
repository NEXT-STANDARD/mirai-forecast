import React, { useState } from 'react';
import { cyberSound } from '../utils/cyberSound';
import { navClick } from '../utils/navClick';

interface ComplianceBannerProps {
  onOpenTerms: () => void;
  onOpenPrivacy: () => void;
  onOpenAbout: () => void;
  onOpenEmbedGuide: () => void;
  onOpenCreators: () => void;
  onOpenAiConnector: () => void;
  onOpenDevelopers: () => void;
  onOpenLetter: () => void;
  onOpenOnboarding: () => void;
}

export const ComplianceBanner: React.FC<ComplianceBannerProps> = ({
  onOpenTerms,
  onOpenPrivacy,
  onOpenAbout,
  onOpenEmbedGuide,
  onOpenCreators,
  onOpenAiConnector,
  onOpenDevelopers,
  onOpenLetter,
  onOpenOnboarding,
}) => {
  const [isMuted, setIsMuted] = useState(() => cyberSound.getIsMuted());

  return (
    <footer id="compliance-footer" className="site-footer">
      <h2 className="site-footer-title">コンプライアンス及び利用規約に関する重要事項</h2>
      <p>未来レーダー（MiraiRadar.com）は、世界の分散型市場データを中立的に報道・分析するオルタナティブデータ＆世論調査メディアです。</p>
      <dl className="site-footer-notes">
        <div>
          <dt>賭博行為の完全排除（刑法185条・186条遵守）</dt>
          <dd>当サイト内では、有償・無償を問わずベッティング（賭け）機能は一切提供していません。金銭や換金性のあるポイントのやり取りは一切発生しません。</dd>
        </div>
        <div>
          <dt>世論調査（アンケート）の性質</dt>
          <dd>当サイト内の投票機能は、Yahoo!ニュース等の意識調査と同様の、財産的価値を伴わない完全無料のオピニオン集計です。</dd>
        </div>
        <div>
          <dt>データの引用元と免責事項</dt>
          <dd>世界の確率はPolymarketの公開APIより取得した統計値であり、将来の結果を保証するものではありません。投資判断等の最終決定はご自身の責任で行ってください。</dd>
        </div>
      </dl>
      <nav className="site-footer-links" aria-label="フッター">
        <a href="/about" onClick={navClick(onOpenAbout)}>未来レーダーについて</a>
        <button onClick={onOpenOnboarding}>使い方</button>
        <a href="/embed-guide" onClick={navClick(onOpenEmbedGuide)}>ウィジェット埋め込み</a>
        <a href="/ai-connector" onClick={navClick(onOpenAiConnector)}>AI連携・WebMCP</a>
        <a href="/developers" onClick={navClick(onOpenDevelopers)}>開発者向けAPI</a>
        <a href="/creators" onClick={navClick(onOpenCreators)}>公認クリエイター</a>
        <a href="/letter-to-mike" onClick={navClick(onOpenLetter)}>Polymarketへの公開書簡</a>
        <button onClick={onOpenTerms}>利用規約</button>
        <button onClick={onOpenPrivacy}>プライバシーポリシー</button>
        <button aria-pressed={!isMuted} onClick={() => setIsMuted(cyberSound.toggleMute())}>
          投票の音：{isMuted ? 'なし' : 'あり'}
        </button>
      </nav>
      <div className="site-footer-name" aria-hidden="true">未来レーダー</div>
      <small>© 2026 未来レーダー (MiraiRadar.com) ｜ 運営：ＤＥＬＩＣＩＯＵＳ株式会社（届出電気通信事業者：Ａ－０８－２４２３７）</small>
    </footer>
  );
};
