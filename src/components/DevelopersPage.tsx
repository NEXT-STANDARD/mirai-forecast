import React, { useEffect, useState } from 'react';
import { applySeoMetadata } from '../utils/seoHelper';
import { navClick } from '../utils/navClick';
import { CopyButton } from './CopyButton';

const CURL = `# 全掲載銘柄の世論スプレッド・オッズ一覧を取得
curl -s -X GET "https://mirairadar.com/api/mcp" \\
  -H "Accept: application/json"

# 特定銘柄（スラグ指定）の詳細データを取得
curl -s -X POST "https://mirairadar.com/api/mcp" \\
  -H "Content-Type: application/json" \\
  -d '{
    "jsonrpc": "2.0",
    "method": "tools/call",
    "params": {
      "name": "get_market_detail",
      "arguments": {
        "slug": "council-economy-1787785544563"
      }
    },
    "id": 1
  }'`;

const TYPESCRIPT = `// TypeScript / Node.js でのデータ取得例
interface SnapshotEvent {
  id: string;
  slug: string;
  titleJa: string;
  category: string;
  endDate: string | null;
  world: { hasOdds: boolean; probYes: number | null; subject: string | null };
  japan: { n: number; probYes: number | null; note?: string };
  gapPct: number | null;
  url: string;
}

async function fetchMiraiMarkets(): Promise<SnapshotEvent[]> {
  const res = await fetch('https://mirairadar.com/data/mcp_snapshot.json');
  if (!res.ok) throw new Error('Failed to fetch snapshot');
  const data = await res.json();
  return data.events;
}

fetchMiraiMarkets().then(events => {
  console.log(\`取得件数: \${events.length}件\`);
  const topGaps = events
    .filter(e => e.gapPct !== null)
    .sort((a, b) => (b.gapPct ?? 0) - (a.gapPct ?? 0));
  console.log('最大世論乖離:', topGaps[0]);
});`;

const PYTHON = `import requests

# 1. 未来レーダーのオープンJSONスナップショットを取得
url = "https://mirairadar.com/data/mcp_snapshot.json"
response = requests.get(url)
data = response.json()

events = data.get("events", [])
print(f"取得銘柄数: {len(events)}件")

# 2. 世界オッズと日本世論の乖離が大きい上位3件を抽出
valid_gaps = [e for e in events if e.get("gapPct") is not None]
sorted_gaps = sorted(valid_gaps, key=lambda x: x["gapPct"], reverse=True)

for i, ev in enumerate(sorted_gaps[:3], 1):
    print(f"[{i}] {ev['titleJa']}")
    print(f"    世界確率: {ev['world']['probYes']}% vs 日本世論: {ev['japan']['probYes']}% (乖離: {ev['gapPct']}pt)")
    print(f"    URL: {ev['url']}")`;

const SAMPLES = { cURL: CURL, TypeScript: TYPESCRIPT, Python: PYTHON };
type Language = keyof typeof SAMPLES;

const ENDPOINTS = [
  {
    method: 'GET',
    url: 'https://mirairadar.com/data/mcp_snapshot.json',
    note: '掲載中のすべての問いの、世界の予想、日本の予想、その差をまとめたJSON。',
  },
  {
    method: 'POST / GET',
    url: 'https://mirairadar.com/api/mcp',
    note: 'JSON-RPC 2.0 / WebMCP に沿った対話型のAPI。Claude Desktop や Cursor、自作のAIエージェントから呼び出せます。',
  },
];

const FIELDS = [
  ['id', 'string', '問いの識別子'],
  ['slug', 'string', 'URLに使う名前（/market/{slug}）'],
  ['titleJa', 'string', '問いの日本語の題名'],
  ['world.probYes', 'number | null', 'Polymarket の確率（0〜100）'],
  ['japan.probYes', 'number | null', '日本の投票で YES と答えた割合（n<3 のときは null）'],
  ['gapPct', 'number | null', '世界と日本の差の絶対値（|world - japan|）'],
];

export const DevelopersPage: React.FC<{ onOpenAiConnector: () => void }> = ({ onOpenAiConnector }) => {
  const [language, setLanguage] = useState<Language>('cURL');

  useEffect(() => {
    applySeoMetadata({
      title: '開発者向けオープンAPI ＆ WebMCP仕様書 ｜ 未来レーダー',
      description: '未来レーダーの予測市場データREST/JSON APIドキュメント。Polymarket世界オッズと日本世論スプレッドのオープン取得仕様、TypeScript型定義、コード例。',
      canonicalUrl: 'https://mirairadar.com/developers',
      ogType: 'article',
    });
  }, []);

  return (
    <>
      <header className="page-head ink">
        <h1>予想のデータを、<br />どうぞ。</h1>
        <p>世界の予想（Polymarket）と日本のみんなの予想を、JSONで取得できます。登録もAPIキーも要りません。</p>
      </header>

      <section className="band">
        <h2>取得先</h2>
        <ul className="endpoints">
          {ENDPOINTS.map(({ method, url, note }) => (
            <li key={url}>
              <div><p><b>{method}</b> <code>{url}</code></p><p>{note}</p></div>
              <CopyButton text={url}>URLをコピー</CopyButton>
            </li>
          ))}
        </ul>
      </section>

      <section className="band yellow">
        <h2>コードの例</h2>
        <div className="kinds" role="group" aria-label="言語">
          {(Object.keys(SAMPLES) as Language[]).map(name => (
            <button key={name} aria-pressed={language === name} onClick={() => setLanguage(name)}>{name}</button>
          ))}
        </div>
        <pre className="code" tabIndex={0}>{SAMPLES[language]}</pre>
        <div className="actions"><CopyButton className="pill" text={SAMPLES[language]}>コードをコピー</CopyButton></div>
      </section>

      <section className="band">
        <h2>データの中身</h2>
        <div className="table" tabIndex={0} role="region" aria-label="データの項目">
          <table>
            <thead><tr><th>項目</th><th>型</th><th>説明</th></tr></thead>
            <tbody>
              {FIELDS.map(([name, type, note]) => <tr key={name}><td><code>{name}</code></td><td><code>{type}</code></td><td>{note}</td></tr>)}
            </tbody>
          </table>
        </div>
      </section>

      <section className="band sky">
        <h2>数字の約束</h2>
        <div className="columns three">
          <div><h3>無いものは無いと返す</h3><p>日本の投票が3票未満の問いは確率を出さず「集計中」とします。世界の予想が無い問いに、50%のような仮の値は入れません。</p></div>
          <div><h3>キーは要らない</h3><p>個人の開発や調査では、登録なしですぐにGETできます。</p></div>
          <div><h3>近くから届く</h3><p>Cloudflare の配信網から返します。同じデータは300秒のあいだ使い回されます。</p></div>
        </div>
        <div className="actions"><a className="pill" href="/ai-connector" onClick={navClick(onOpenAiConnector)}>AIとつなぐ方法を見る</a></div>
      </section>
    </>
  );
};
