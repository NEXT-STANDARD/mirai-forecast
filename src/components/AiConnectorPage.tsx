import React, { useEffect } from 'react';
import { MCP_CONFIG, MCP_URL } from '../content/mcpConfig';
import { applySeoMetadata } from '../utils/seoHelper';
import { navClick } from '../utils/navClick';
import { CopyButton } from './CopyButton';

const PROMPTS = [
  {
    title: '意見がいちばん割れている3問をまとめる',
    prompt: '未来レーダーのMCPツールを使って、現在「世界マネー（Polymarket）とお茶の間の日本世論」で最も意見が割れている注目テーマTOP3を抽出してください。それぞれのテーマについて、世界のYES確率と日本のYES支持率、および最大の対立争点を対比したブリーフィングレポートを作成してください。',
  },
  {
    title: '1つの問いの、両方の言い分を整理する',
    prompt: '未来レーダーの get_market_detail ツールを使って、日銀の政策金利またはAI規制に関する最新銘柄のデータを取得してください。YES派の主要論拠（強気要因）とNO派の主要論拠（リスク・懐疑要因）、および今後の確率急変トリガーとなる次回注目カタリスト日程を分かりやすく整理してください。',
  },
  {
    title: '言葉から関連する問いを探す',
    prompt: '未来レーダーの search_radar_topics ツールを使って「AI」または「日銀」に関連する掲載銘柄をすべて検索してください。各銘柄の締め切り日程、世界オッズ、日本世論のサンプル数（n）を一覧表にまとめ、投資家やビジネスリーダーが留意すべき示唆を解説してください。',
  },
];

export const AiConnectorPage: React.FC<{ onOpenDevelopers: () => void }> = ({ onOpenDevelopers }) => {
  useEffect(() => {
    applySeoMetadata({
      title: '生成AI連携・実戦プロンプト集 (Claude / Cursor / ChatGPT) ｜ 未来レーダー',
      description: 'Claude DesktopやCursor、ChatGPT等の生成AIに未来レーダーの予測市場データを接続し、世界オッズと日本世論の乖離を深掘り分析するプロンプト集。',
      canonicalUrl: 'https://mirairadar.com/ai-connector',
      ogType: 'article',
    });
  }, []);

  return (
    <>
      <header className="page-head green">
        <h1>AIに、世界と日本の<br />予想を読ませる。</h1>
        <p>Claude や Cursor などのAIから、世界の予想（Polymarket）と日本のみんなの予想を直接読み込めます。「いま意見が割れている問いは？」と聞くだけで、数字にもとづいた答えが返ってきます。</p>
      </header>

      <section className="band">
        <h2>つなぎ方</h2>
        <div className="columns">
          <div>
            <h3>Claude</h3>
            <p>設定の「コネクタ」で「カスタムコネクタを追加」を選び、このURLを貼ります。登録やキーは要りません。</p>
            <pre className="code" tabIndex={0}>{MCP_URL}</pre>
            <CopyButton className="pill" text={MCP_URL}>URLをコピー</CopyButton>
          </div>
          <div>
            <h3>Cursor など</h3>
            <p>MCPの設定ファイル（Cursor なら <code>mcp.json</code>）に、これを足します。</p>
            <pre className="code" tabIndex={0}>{MCP_CONFIG}</pre>
            <CopyButton className="pill" text={MCP_CONFIG}>設定をコピー</CopyButton>
          </div>
        </div>
        <p><a href="/developers" onClick={navClick(onOpenDevelopers)}>自分のプログラムから使うときの仕様を見る</a></p>
      </section>

      <section className="band sky">
        <h2>そのまま使える頼み方</h2>
        <div className="columns three">
          {PROMPTS.map(({ title, prompt }) => (
            <div key={title} className="prompt">
              <h3>{title}</h3>
              <p>{prompt}</p>
              <CopyButton text={prompt}>この文をコピー</CopyButton>
            </div>
          ))}
        </div>
      </section>

      <section className="band">
        <div className="prose">
          <h2>うまく使うコツ</h2>
          <h3>世界と日本のズレに注目する</h3>
          <p>AIに「なぜズレているのか」を考えさせると、海外の投資家と国内の生活者の見方の違いが見えてきます。</p>
          <h3>日程を並べてもらう</h3>
          <p>日銀の会合や決算日などの重要な日程をもとに、これから動きそうな問いのカレンダーを作らせることができます。</p>
          <h3>結論を誘導するものではありません</h3>
          <p>未来レーダーは、世界の予測市場の確率と日本の無料の投票を並べて公開する中立のメディアです。AIで使うときも、対立する論拠と確率の差を客観的に見るための材料としてお使いください。</p>
        </div>
      </section>
    </>
  );
};
