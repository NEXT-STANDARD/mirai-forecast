/**
 * 未来レーダー (MiraiRadar.com) - Polymarket ➔ Gemini 3.8 Flash 【深層個別カタリスト分析】 ➔ Supabase & JSON 自動同期
 */

import { createClient } from '@supabase/supabase-js';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

const envPath = path.join(ROOT, '.env');
const localEnv = {};
if (fs.existsSync(envPath)) {
  try {
    const content = fs.readFileSync(envPath, 'utf-8');
    content.split('\n').forEach(line => {
      const [k, ...v] = line.split('=');
      if (k && !k.startsWith('#')) {
        localEnv[k.trim()] = v.join('=').trim();
      }
    });
  } catch {}
}

// --dry-run: DB書き込み・ファイル書き込み・Gemini 呼び出しを一切行わず、選定結果だけを表示する。
// （当初はDB書き込みしか止めておらず、生成ファイルを書き換えてビルドを壊した）
// フィルタを変えたときに、本番データを触らずに効果を確認するために使う。
const DRY_RUN = process.argv.includes('--dry-run');
// AR-5: dry-run でも Gemini を呼び、DB には書かずに「何が公開に反転するか」を一覧にする（課金あり）
const DRY_RUN_WITH_GEMINI = DRY_RUN && process.argv.includes('--with-gemini');

const supabaseUrl = process.env.VITE_SUPABASE_URL || localEnv.VITE_SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || localEnv.SUPABASE_SERVICE_ROLE_KEY || process.env.VITE_SUPABASE_ANON_KEY || localEnv.VITE_SUPABASE_ANON_KEY;
const geminiApiKey = process.env.GEMINI_API_KEY || localEnv.GEMINI_API_KEY;

if (!supabaseUrl || !supabaseKey) {
  console.error('Supabase credentials missing, skipping sync');
  process.exit(0);
}

// 使用中の鍵のロールを検証する。
// anon に落ちると RLS が書き込みを黙って捨て、「成功したのに0件」という失敗の仕方をするため、ここで止める。
const supabaseKeyRole = (() => {
  try {
    const payload = supabaseKey.split('.')[1];
    return JSON.parse(Buffer.from(payload, 'base64').toString()).role || 'unknown';
  } catch {
    return 'unknown';
  }
})();

if (supabaseKeyRole !== 'service_role') {
  console.error(`Supabase key role is "${supabaseKeyRole}", expected "service_role".`);
  console.error('SUPABASE_SERVICE_ROLE_KEY を .env または GitHub Actions Secrets に設定してください。');
  process.exit(1);
}

console.log(`Supabase auth role: ${supabaseKeyRole}`);

const supabase = createClient(supabaseUrl, supabaseKey);
const POLYMARKET_EVENTS_API = 'https://gamma-api.polymarket.com/events?limit=60&active=true&closed=false&order=volume24hr&ascending=false';
const INSIGHTS_JSON_PATH = path.join(process.cwd(), 'public', 'data', 'ai_insights.json');

const SENSITIVE_KEYWORDS = [
  'death', 'kill', 'assassinate', 'die', 'dead', 'casualty', 'suicide',
  'terror', 'attack', 'bomb', 'war casualty', 'shooting', 'arrest', 'crime'
];

const JAPAN_ELECTION_KEYWORDS = [
  'japan election', 'japanese prime minister', 'shugiin', 'sangiin', '衆議院', '参議院', '都知事選'
];

const IRRELEVANT_KEYWORDS = [
  'nfl', 'ncaa', 'wnba', 'lol', 'dota', 'esports', 'college football', 'college basketball',
  'cricket', 'nascar', 'mls', 'golf', 'pga', 'challenger', 'cs2', 'valorant',
  'touchdown', 'interception', 'rebound', 'quarterback'
];

const J_RELEVANCE_BOOSTS = [
  { keywords: ['japan', 'japanese', 'ohtani', 'dodgers', 'sony', 'toyota', 'nintendo', 'boj', 'yen'], multiplier: 6.0 },
  { keywords: ['fed', 'rate cut', 'rate hike', 'interest rate', 'inflation', 'cpi', 'recession', 'bitcoin', 'btc', 'eth', 'crypto', 'dollar', 'gold', 's&p'], multiplier: 4.5 },
  { keywords: ['ai', 'openai', 'gpt', 'gpt-5', 'nvidia', 'musk', 'elon', 'tesla', 'apple', 'google', 'meta', 'spacex', 'starship', 'robot'], multiplier: 4.0 },
  { keywords: ['president', 'trump', 'harris', 'election', 'white house', 'china', 'taiwan', 'tariff', 'putin', 'ukraine'], multiplier: 3.5 },
  { keywords: ['world series', 'mlb', 'oscar', 'grammy', 'nobel', 'tiktok'], multiplier: 3.0 }
];

function calculateJRelevance(titleLower, volume24h) {
  let multiplier = 1.0;
  for (const boost of J_RELEVANCE_BOOSTS) {
    if (boost.keywords.some(kw => titleLower.includes(kw))) {
      multiplier = Math.max(multiplier, boost.multiplier);
    }
  }
  return volume24h * multiplier;
}

const kw = (words) => new RegExp(`\\b(?:${words.join('|')})\\b`, 'i');
const KEYWORD_CATEGORY_RULES = [
  ['politics', kw(['elections?', 'president(?:ial)?', 'prime minister', 'minister', 'senate', 'house', 'congress', 'parliament', 'war', 'treaty', 'china', 'russia', 'putin', 'iran', 'israel', 'ceasefire', 'hormuz', 'governor', 'nominee', 'democrats?', 'republicans?', 'taiwan', 'ukraine'])],
  ['tech', kw(['ai', 'gpt', 'openai', 'spacex', 'nvidia', 'apple', 'tech', 'nintendo', 'switch'])],
  ['sports', kw(["ballon d'or", 'ohtani', 'dodgers', 'cardinals', 'orioles', 'epl', 'champions league', 'uefa', 'psg', 'tennis', 'itf', 'atp', 'wta', 'mlb', 'nba', 'nfl', 'baseball', 'soccer', 'football', 'ufc', 'fight night', 'super bowl', 'world series', 'premier league'])],
  ['entertainment', kw(['ghibli', 'movie', 'anime', 'lol', 'league of legends', 'counter-strike', 'kespa', 'lck', 'esports?', 'box office', 'grammys?', 'oscars?'])],
];
const KEYWORD_CATEGORY_LABELS = {
  economy: '📊 経済・金利・暗号資産', politics: '🌐 国際・社会', tech: '⚡ AI・テック',
  sports: '⚾ スポーツ', entertainment: '🎬 エンタメ・カルチャー',
};

// 題名の本文（カテゴリ接頭辞を除いた部分）が日本語として成り立っているか（AR-5・N-41）
const CATEGORY_PREFIX_RE = /^(?:経済・市場予測|国際政治動向|AI・テック予測|エンタメ予測|スポーツ予測)[:：]\s*/;
const JP_RE = /[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff]/;
function isCleanJaTitle(title) {
  if (!title) return false;
  const body = String(title).replace(CATEGORY_PREFIX_RE, '');
  return JP_RE.test(body) && !body.includes('Will ') && !body.includes('Spread:');
}

async function generateInsightsWithGemini(items) {
  if (!geminiApiKey || items.length === 0) {
    return items.map(i => ({
      id: i.id,
      titleJa: i.rawQuestion,
      summaryJa: `世界の予測市場で24時間取引高 $${Math.round(i.volume24h).toLocaleString()} を記録中。`,
      whyMovedJa: `直近のニュース・指標発表を受けたスマートマネーのリアルタイム織り込み。`,
      keyCatalysts: ['重要公式発表・経済指標', '市場流動性の集中']
    }));
  }

  const prompt = `あなたは世界最高峰のマクロ経済・国際情勢ヘッジファンドのチーフストラテジスト（日本語）です。
以下のPolymarket予測市場のリアルタイムデータ一覧について、最新の確率（オッズ）水準と市場心理に完全に即した、切れ味鋭いプロフェッショナル分析を作成してください。

【厳格な指示】:
1. 「スマートマネーが集中」「大口取引の流入」といった抽象的な定型文は【完全使用禁止】。
2. そのトピック固有の具体的な人物名、経済指標名（CPI、PCE、NFP等）、政策、競合他社、地政学イベントを必ず盛り込むこと。
3. 日本語タイトル（titleJa）は、日本の読者がパッと見て1秒で理解でき、「YES/NO」で自然に答えられる魅力的な疑問文（〜か？）にすること。
4. 今後のオッズ変動を左右する「具体的な次回カタリスト（何月何日の何の発表/イベントか）」を2〜3個提示すること。

【入力データ一覧】:
${JSON.stringify(items.map(i => ({
  id: i.id,
  rawQuestion: i.rawQuestion,
  probYes: i.probYes,
  volume24hUsd: i.volume24h,
  category: i.catLabel
})), null, 2)}

以下のJSON配列形式のみを出力してください（Markdownのバッククォート不要）:
[
  {
    "id": "ID",
    "titleJa": "日本語疑問文タイトル（〜か？）",
    "summaryJa": "現在の確率水準に対する市場コンセンサス・心理（40〜60文字程度）",
    "whyMovedJa": "なぜこの確率になっているのかの具体的ファンダメンタルズ要因（60〜90文字程度）",
    "keyCatalysts": ["具体的な次回カタリスト1（日付や指標名）", "具体的な次回カタリスト2", "具体的な次回カタリスト3"]
  }
]`;

  try {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent?key=${geminiApiKey}`;
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { responseMimeType: "application/json" }
      })
    });

    if (!res.ok) throw new Error(`Gemini API responded with status ${res.status}`);
    const data = await res.json();
    const resultText = data.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!resultText) throw new Error('Empty Gemini response');

    return JSON.parse(resultText);
  } catch (err) {
    console.error('Gemini deep insight generation error:', err.message);
    return items.map(i => ({
      id: i.id,
      titleJa: i.rawQuestion,
      summaryJa: `世界の予測市場で24時間取引高 $${Math.round(i.volume24h).toLocaleString()} を記録中。`,
      whyMovedJa: `直近のニュース・指標発表を受けたスマートマネーのリアルタイム織り込み。`,
      keyCatalysts: ['重要公式発表・経済指標', '市場流動性の集中']
    }));
  }
}

import { resolvePolymarketOdds, matchTitledMarket, mostSplitMarket, deadlineOf } from './resolvePolymarketOdds.mjs';
import { SPORTS_QUOTA, SUBJECT_QUOTA, GLOBAL_QUOTA, subjectWords, curationReject, isSportsCandidate } from './curation_rules.mjs';

async function syncPolymarket() {
  console.log(`[${new Date().toISOString()}] Polymarket ➔ 【Gemini 3.8 Flash リアルタイム深層カタリスト分析】同期開始...`);

  try {
    // 1. Polymarket API から複数ページ (最大500件) を取得して全市場オッズを網羅
    const allEvents = [];
    const polyMap = new Map();

    for (const offset of [0, 100, 200, 300, 400]) {
      try {
        const pageUrl = `https://gamma-api.polymarket.com/events?limit=100&offset=${offset}&active=true&closed=false&order=volume24hr&ascending=false`;
        const res = await fetch(pageUrl);
        if (res.ok) {
          const pageData = await res.json();
          if (Array.isArray(pageData)) {
            allEvents.push(...pageData);
            pageData.forEach(ev => {
              polyMap.set(String(ev.id), ev);
              if (ev.slug) polyMap.set(ev.slug, ev);
            });
          }
        }
      } catch (err) {
        console.warn(`Polymarket API page offset ${offset} failed:`, err.message);
      }
    }

    if (allEvents.length === 0) throw new Error('No Polymarket events fetched');

    // 2. Supabase 上の既存イベントのステータス検査 ＆ 未取得数値ID銘柄の直接補完 (N-33 / N-36)
    const { data: dbRows } = await supabase.from('events').select('id, slug, title_ja, title_en, is_active').eq('is_active', true);
    if (dbRows && dbRows.length > 0) {
      for (const row of dbRows) {
        if (/^\d+$/.test(String(row.id))) {
          try {
            const res = await fetch(`https://gamma-api.polymarket.com/events/${row.id}`);
            if (res.ok) {
              const directEv = await res.json();
              // N-36: 決着済み/終了銘柄は即座にDBで非アクティブ化
              // HB-3: 完了ログは実際に書いた分岐の中でだけ出す（dry-run でログが嘘をつかないように）
              if (directEv.closed === true || directEv.active === false) {
                if (DRY_RUN) {
                  console.log(`🧪 [dry-run] 決着済み銘柄の非アクティブ化を省略: ${row.id} (${row.title_ja})`);
                } else {
                  console.log(`🔒 決着済み銘柄を非アクティブ化: ${row.id} (${row.title_ja})`);
                  await supabase.from('events').update({ is_active: false }).eq('id', row.id);
                }
                continue;
              }
              if (!polyMap.has(String(directEv.id)) && !polyMap.has(row.slug)) {
                allEvents.push(directEv);
                polyMap.set(String(directEv.id), directEv);
                if (directEv.slug) polyMap.set(directEv.slug, directEv);
              }
            }
          } catch (err) {
            // direct fetch error ignore
          }
        }
      }
    }

    // 全Polymarketオッズ辞書を構築 (IDとslug双方でルックアップ可能)
    const marketOddsStore = {};
    const dbRowMap = new Map((dbRows || []).map(r => [String(r.id), r]));

    polyMap.forEach((ev, key) => {
      const dbRow = dbRowMap.get(String(ev.id)) || (ev.slug ? dbRowMap.get(ev.slug) : null);
      const odds = resolvePolymarketOdds(ev, dbRow?.title_ja, dbRow?.title_en);
      if (odds) {
        marketOddsStore[key] = odds;
      }
    });

    // market_odds.json および marketOddsMaster.ts を出力
    // HB-3: 完了ログは実際に書いた分岐の中でだけ出す。dry-run は「何を書くか」を数えて報告する（作法11）
    const oddsJsonPath = path.join(ROOT, 'public', 'data', 'market_odds.json');
    const oddsTsPath = path.join(ROOT, 'src', 'data', 'marketOddsMaster.ts');
    const oddsTsContent = `// Polymarket リアルタイムオッズマスター (自動生成)\nexport const MARKET_ODDS_MASTER: Record<string, { probYes: number | null; hasWorldOdds?: boolean; isClosed?: boolean; volume24h: number; totalVolume: number; probChange24h?: number; clobTokenId?: string; isMultiChoice?: boolean; leaderName?: string | null; marketQuestion?: string | null; matchedLabel?: string | null; matchedMarketId?: string | null; outcomeSubject?: string | null }> = ${JSON.stringify(marketOddsStore, null, 2)};\n`;
    if (DRY_RUN) {
      console.log(`🧪 [dry-run] 市場オッズ辞書 (${Object.keys(marketOddsStore).length}エントリ) の書き込みを省略しました（書く予定: ${oddsJsonPath} ／ ${oddsTsPath}）`);
    } else {
      fs.writeFileSync(oddsJsonPath, JSON.stringify(marketOddsStore, null, 2), 'utf-8');
      console.log(`✅ ${oddsJsonPath} に市場オッズ辞書 (${Object.keys(marketOddsStore).length}エントリ) を保存完了`);
      fs.writeFileSync(oddsTsPath, oddsTsContent, 'utf-8');
    }


// N-64 の選定ルール本体は curation_rules.mjs に一元化した（絞り込みスクリプトと共有）

    // 翻訳ルールと TITLE_OVERRIDES が読む英語の問い（選定外の更新でも同じ形で作る）
    function rawQuestionOf(ev, market) {
      const q = market?.question || ev.title;
      return (market?.groupItemTitle && !q.includes(market.groupItemTitle))
        ? `${ev.title}: ${market.groupItemTitle}?`
        : q;
    }

    // 既存DBの日本語タイトル・カテゴリを先に読む（問う選択肢の決定、保持ガード、Gemini に送る行の絞り込みに使う）
    // N-20類似の件数上限破綻を防ぐため range(0, 9999) を明示
    const { data: existingRows } = await supabase.from('events').select('id, title_ja, title_en, category, is_active, is_listed').range(0, 9999);
    const existingMap = new Map((existingRows || []).map(r => [r.id, r]));

    const candidateList = [];
    const curationRejects = [];

    for (const ev of allEvents) {
      if (!ev.markets || !ev.markets[0]) continue;
      const odds = resolvePolymarketOdds(ev);
      if (!odds) continue;

      // 登録済みの行は、その行が問うている選択肢を見続ける。以前は常に先頭の選択肢の英語題名で上書きし、
      // 日本語の問いと違う選択肢の確率が付くことがあった。新しい行は、予想が最も割れている選択肢を問いにする
      const existing = existingMap.get(String(ev.id || ev.slug));
      const titled = existing?.title_en && ev.markets.length > 1
        ? matchTitledMarket(ev, existing.title_ja, existing.title_en).market
        : null;
      const market = titled || (existing ? ev.markets[0] : mostSplitMarket(ev));
      const titleLower = (ev.title + ' ' + (market.question || '')).toLowerCase();

      if (SENSITIVE_KEYWORDS.some(kw => titleLower.includes(kw))) continue;
      if (JAPAN_ELECTION_KEYWORDS.some(kw => titleLower.includes(kw))) continue;
      if (IRRELEVANT_KEYWORDS.some(kw => titleLower.includes(kw))) continue;

      // N-64: 読者が判断できない形の銘柄を弾く
      const rejectWhy = curationReject(ev, market);
      if (rejectWhy) {
        curationRejects.push(`${String(ev.title || '').slice(0, 46)} — ${rejectWhy}`);
        continue;
      }

      // 過去日付・締切切れ銘柄の同期を完全除外（過去を占う銘柄の混入防止）
      const nowMs = Date.now();
      const mEndDate = market.endDate || ev.endDate;
      if (mEndDate && new Date(mEndDate).getTime() <= nowMs) continue;

      let probYes = odds.probYes;
      if (market.outcomePrices) {
        try {
          const parsed = typeof market.outcomePrices === 'string' ? JSON.parse(market.outcomePrices) : market.outcomePrices;
          if (Array.isArray(parsed) && parsed[0]) probYes = Math.round(parseFloat(parsed[0]) * 100);
        } catch {}
      }

      // AR-20: 以前は includes の部分一致で、ai が said・Spain に、war が award に、sion が decision に当たった。
      //   語境界つきの正規表現で判定する。どれにも当たらないときは cat=null（判定なし）として、
      //   後段で「既定の economy」と「判定した economy」を区別できるようにする
      let cat = null;
      for (const [k, re] of KEYWORD_CATEGORY_RULES) {
        if (re.test(titleLower)) { cat = k; break; }
      }
      const catLabel = KEYWORD_CATEGORY_LABELS[cat || 'economy'];

      const volume24h = ev.volume24hr || 0;
      const jScore = calculateJRelevance(titleLower, volume24h);

      const rawQuestion = titled ? existing.title_en : rawQuestionOf(ev, market);

      const eventId = String(ev.id || ev.slug);

      candidateList.push({
        id: eventId,
        ev,
        market,
        rawQuestion,
        probYes,
        cat,
        catLabel,
        volume24h,
        score: jScore,
        isSports: isSportsCandidate(ev, market),
        subjectWords: subjectWords(ev),
      });
    }

    // 日本親和性スコア順で上位25件を厳選
    candidateList.sort((a, b) => b.score - a.score);

    // N-64: スポーツは上限3件まで。スコア上位から順に埋め、超えた分は落とす。
    let sportsTaken = 0;
    const topCandidates = [];
    const sportsDropped = [];
    const wordSeen = new Map();
    const subjectDropped = [];
    for (const c of candidateList) {
      if (topCandidates.length >= GLOBAL_QUOTA) break;
      if (c.isSports && sportsTaken >= SPORTS_QUOTA) { sportsDropped.push(c.rawQuestion.slice(0, 40)); continue; }

      // N-64: 同じ主体を何本も並べない。BTC価格だけで5/12件という状態を防ぐ。
      const hit = c.subjectWords.find(w => (wordSeen.get(w) || 0) >= SUBJECT_QUOTA);
      if (hit) { subjectDropped.push(`${hit}: ${c.rawQuestion.slice(0, 32)}`); continue; }

      c.subjectWords.forEach(w => wordSeen.set(w, (wordSeen.get(w) || 0) + 1));
      if (c.isSports) sportsTaken++;
      topCandidates.push(c);
    }

    if (curationRejects.length > 0) {
      console.log(`🧹 読者が判断できない形として除外: ${curationRejects.length}件`);
      curationRejects.slice(0, 6).forEach(r => console.log(`     - ${r}`));
      if (curationRejects.length > 6) console.log(`     … ほか${curationRejects.length - 6}件`);
    }
    console.log(`⚽ スポーツ枠: ${sportsTaken}/${SPORTS_QUOTA}件を採用${sportsDropped.length ? `（枠外で除外 ${sportsDropped.length}件）` : ''}`);
    console.log(`🎯 主体上限(${SUBJECT_QUOTA}件/主体): 採用${topCandidates.length}件${subjectDropped.length ? `（同一主体の重複で除外 ${subjectDropped.length}件）` : ''}`);

    // 訂正済みタイトル：保持ガードを越えて必ず適用される（誤訳の自己修復）
    // 値は文字列、rawQuestion を受け取って文字列を返す関数、
    // またはカテゴリも直すときの { title: 文字列か関数, category }
    // （保持ガードはカテゴリも凍結するので、題名だけ直しても誤ったカテゴリが残る）
    // 選定外の有効銘柄にも、下の「上位25件外の派生フィールド更新」で適用される
    const fedDecisionTitle = (meeting) => (raw) => {
      const m = /:\s*(?:(\d+)(\+?)\s*bps\s*(decrease|increase)|(No change))/i.exec(raw || '');
      if (!m) return `米FRB ${meeting}会合の政策金利決定`;
      if (m[4]) return `米FRBは${meeting}の会合で政策金利を据え置くか？`;
      const pct = Number(m[1]) / 100;
      return `米FRBは${meeting}の会合で${pct}%${m[2] ? '以上の' : 'の'}${/decrease/i.test(m[3]) ? '利下げ' : '利上げ'}を決定するか？`;
    };
    const TITLE_OVERRIDES = {
      // 英語は "…?: ↑ $150?" と特定の水準を問うのに、日本語が「到達水準予測」と
      // 一般化されており、その水準の確率が答えにならなくなっていた (N-38)
      '746379': (raw) => {
        const lvl = /:\s*([↑↓])\s*\$?([\d,]+)/.exec(raw || '');
        return lvl
          ? `2026年8月にWTI原油は${lvl[2]}ドル${lvl[1] === '↑' ? '以上に到達' : '以下に下落'}するか？`
          : '2026年8月 WTI原油先物価格の到達水準予測';
      },
      // テニス判定の Sion が Decision・recession に当たり「テニス公式戦／sports」で凍結されていた (AR-6)
      '606422': { title: fedDecisionTitle('2026年10月'), category: 'economy' },
      '770450': { title: fedDecisionTitle('2026年12月'), category: 'economy' },
      '770451': { title: fedDecisionTitle('2027年1月'), category: 'economy' },
      // 英語は 2027年6月30日までの退任を問うのに、日本語が「年内に」となっていた
      '330222': { title: 'ピート・ヘグセス氏は2027年6月末までに国防長官を退くか？', category: 'politics' },
      '48802': { title: '米国は2026年末までに景気後退（リセッション）入りするか？', category: 'economy' },
      // 「↓ 60,000」は dip to（下落）の問いなのに「到達するか」と訳され、向きが消えていた (AR-21)
      '89502': (raw) => {
        const lvl = /:\s*([↑↓])\s*\$?([\d,]+)/.exec(raw || '');
        if (!lvl) return 'ビットコイン 2026年の到達価格予測';
        return lvl[1] === '↓'
          ? `ビットコインは2026年中に${lvl[2]}ドルまで下落するか？`
          : `ビットコインは2026年中に${lvl[2]}ドルに到達するか？`;
      },
    };
    // 訂正があれば { titleJa, category }（category は指定が無ければ null）を返す
    function resolveOverride(id, raw) {
      const o = TITLE_OVERRIDES[String(id)];
      if (!o) return null;
      const title = (typeof o === 'object') ? o.title : o;
      return {
        titleJa: typeof title === 'function' ? title(raw) : title,
        category: (typeof o === 'object' && o.category) || null,
      };
    }


    // AR-5: Gemini に送るのは、題名を作る必要がある行だけ（訂正表にも無く、既存の題名も綺麗でない行）。
    //   AI 分析欄の出力は cron から戻らない（AR-25）ので、綺麗な題名を持つ行を毎回送っても使われない
    const needsTitle = topCandidates.filter(c => !resolveOverride(c.id, c.rawQuestion) && !isCleanJaTitle(existingMap.get(c.id)?.title_ja));
    const callGemini = needsTitle.length > 0 && (!DRY_RUN || DRY_RUN_WITH_GEMINI);
    console.log(`🤖 題名が必要な ${needsTitle.length}/${topCandidates.length}件 ${callGemini ? `を Gemini 3.8 Flash に送ります${geminiApiKey ? '' : '（鍵なし：英語のまま非公開になります）'}` : 'のため Gemini は呼びません'}`);
    const insights = callGemini ? await generateInsightsWithGemini(needsTitle) : [];
    if (DRY_RUN && !callGemini && needsTitle.length > 0) console.log('🧪 [dry-run] Gemini 呼び出しを省略しました（--with-gemini で実行）');
    const insightMap = new Map();
    const insightsJsonStore = {};

    function validateAndFilterCatalysts(catalysts, fallbackTopic = '') {
      const now = new Date();
      const currentYear = now.getFullYear();
      const currentMonth = now.getMonth() + 1; // 1-12

      if (!Array.isArray(catalysts) || catalysts.length === 0) {
        return [
          `${currentYear}年第4四半期 重要公式指標発表・動向レビュー`,
          `${currentYear + 1}年 政策動向および市場コンセンサス更新`
        ];
      }

      const validCatalysts = catalysts.filter(c => {
        if (typeof c !== 'string' || !c.trim()) return false;
        const s = c.trim();
        // 年月パターンを抽出（例: 2024年11月, 2025年9月, 2026年3月）
        const m = s.match(/(20\d{2})年\s*(\d{1,2})?月?/);
        if (!m) return true; // 年が明示されていない場合は保持
        
        const year = parseInt(m[1], 10);
        if (year < currentYear) return false; // 過去の年は破棄
        if (year === currentYear && m[2]) {
          const month = parseInt(m[2], 10);
          if (month < currentMonth) return false; // 今月より前の月は破棄
        }
        return true;
      });

      if (validCatalysts.length === 0) {
        return [
          `${currentYear}年${Math.min(currentMonth + 1, 12)}月 重要公式発表・指標動向`,
          `${currentYear + 1}年 政策決定および市場レビュー`
        ];
      }

      return validCatalysts;
    }

    insights.forEach(item => {
      insightMap.set(item.id, item);
      const validCatalysts = validateAndFilterCatalysts(item.keyCatalysts, item.titleJa);
      insightsJsonStore[item.id] = {
        titleJa: item.titleJa,
        summaryJa: item.summaryJa,
        whyMovedJa: item.whyMovedJa,
        keyCatalysts: validCatalysts,
        urgencyLevel: 'high',
        lastUpdated: `AI事前分析 (${new Date().getFullYear()}年${new Date().getMonth() + 1}月最新)`
      };
    });

    // public/data/ai_insights.json に保存
    // HB-3: dry-run では Gemini を呼んでいないため insightsJsonStore は空。件数ごと正直に報告する
    if (DRY_RUN) {
      console.log(`🧪 [dry-run] 深層カタリスト分析 (${Object.keys(insightsJsonStore).length}件) の書き込みを省略しました（書く予定: ${INSIGHTS_JSON_PATH}）`);
    } else {
      fs.writeFileSync(INSIGHTS_JSON_PATH, JSON.stringify(insightsJsonStore, null, 2));
      console.log(`✅ ${INSIGHTS_JSON_PATH} に深層カタリスト分析を保存完了`);
    }

    // src/data/aiInsightsMaster.ts にTypeScriptマスターとして出力
    const tsPath = path.join(process.cwd(), 'src', 'data', 'aiInsightsMaster.ts');
    const tsContent = `/**
 * 未来レーダー (MiraiRadar.com) - Gemini 3.8 Flash 深層カタリスト分析マスター
 * 生成日時: ${new Date().toISOString()} (sync_polymarket_cron.mjs により更新)
 */

export interface AiInsightData {
  titleJa: string;
  summaryJa: string;
  whyMovedJa: string;
  keyCatalysts: string[];
  urgencyLevel: 'high' | 'medium' | 'low';
  lastUpdated: string;
}

export const AI_INSIGHTS_MASTER: Record<string, AiInsightData> = ${JSON.stringify(insightsJsonStore, null, 2)};
`;
    if (DRY_RUN) {
      console.log(`🧪 [dry-run] ${tsPath} への出力を省略しました`);
    } else {
      fs.writeFileSync(tsPath, tsContent);
      console.log(`✅ ${tsPath} にTypeScriptマスターとして出力完了`);
    }

    // 翻訳辞書 ＆ ルールベース翻訳フォールバック
    const DIRECT_MAP = {
      '1': { titleJa: '米大統領選 2028：JDヴァンスが勝利するか？', category: 'politics' },
      '2': { titleJa: '日銀：9月会合で追加利上げ（0.75%へ）を実施するか？', category: 'economy' },
      '3': { titleJa: 'OpenAI：年内にGPT-5（次世代フロンティアモデル）を発表するか？', category: 'tech' },
      '4': { titleJa: 'ビットコイン：年内に150,000ドルを突破するか？', category: 'economy' },
      '5': { titleJa: '日本の衆議院解散・総選挙は年内に行われるか？', category: 'politics' },
      '6': { titleJa: 'SpaceX：Starshipの完全軌道再突入・無傷回収が年内に成功するか？', category: 'tech' },
      '7': { titleJa: 'FRB：年内に累計1.0%以上の利下げを実施するか？', category: 'economy' },
      '8': { titleJa: 'AI国際サミット（東京開催）で主要7カ国が法的拘束力ある合意を結ぶか？', category: 'tech' },
      'proposal-1787044134976': { titleJa: '大谷翔平は今季60本塁打を達成するか？', category: 'sports' },
      '79987': { titleJa: 'マリーヌ・ル・ペンは2027年フランス大統領選挙で勝利するか？', category: 'politics' },
      '31195': { titleJa: 'プーチン大統領は2026年末までにロシア大統領を退任するか？', category: 'politics' },
      '51456': { titleJa: 'FRBは2026年に利下げを0回（見送り）にとどめるか？', category: 'economy' },
      '455875': { titleJa: 'ホルムズ海峡の通航量は12月31日までに正常化するか？', category: 'politics' },
      '833254': { titleJa: 'MLB公式戦: ドジャース vs ロッキーズ 勝敗予測', category: 'sports' },
      '833209': { titleJa: 'MLB公式戦: オリオールズ vs レイズ 勝敗予測', category: 'sports' },
      '281145': { titleJa: '中国は2027年12月31日までに台湾へ武力侵攻するか？', category: 'politics' },
      '826222': { titleJa: '欧州サッカー: エルチェCF ハンデ勝利予測 (スプレッド -1.5)', category: 'sports' },
      '48361': { titleJa: '欧州サッカー: キリアン・エムバペは2026年バロンドールを受賞するか？', category: 'sports' },
      '881232': { titleJa: 'イーロン・マスクのXポスト数：8月22日〜24日に「40件未満」となるか？', category: 'entertainment' },
      '826000': { titleJa: '欧州サッカー: エルチェCFは2026年8月23日の試合で勝利するか？', category: 'sports' },
      '825567': { titleJa: '欧州サッカー: ニューカッスル・ユナイテッドFCは2026年8月23日の試合で勝利するか？', category: 'sports' },
      '825561': { titleJa: '欧州サッカー: ブライトン・アンド・ホーヴ・アルビオンFCは2026年8月23日の試合で勝利するか？', category: 'sports' },
      '139236': { titleJa: 'テニス全米オープン: ヤニック・シナーは2026年男子シングルスで優勝するか？', category: 'sports' },
      '649201': { titleJa: 'eスポーツ: Aurora GamingはDota 2世界大会「The International 2026」で優勝するか？', category: 'entertainment' },
    };

    function translateFallback(id, raw) {
      if (DIRECT_MAP[id]) return DIRECT_MAP[id];
      if (!raw) return { titleJa: '観測銘柄', category: 'economy' };
      let t = raw.trim();
      let category = null;

      // 1. eスポーツ判定（N-29: サッカーより前に配置し、The International の誤判定を完全防止）
      if (/The International|Dota 2|Valorant|Apex Legends/i.test(t)) {
        return { titleJa: `eスポーツ: ${t.replace(/^Will\s+/i, '').replace(/\s+Win\s+/i, 'は').replace(/\?/g, '')}で優勝するか？`, category: 'entertainment' };
      }
      if (/LoL:|League of Legends/i.test(t)) {
        let clean = t.replace(/LoL:\s*/i, 'LoL公式戦: ').replace(/\(BO3\)/g, '（3本勝負）').replace(/\(BO5\)/g, '（5本勝負）');
        return { titleJa: `${clean} 勝敗予測`, category: 'entertainment' };
      }
      if (/EWC 2026 CS2|Counter-Strike|CS2/i.test(t)) {
        if (/Winner/i.test(t)) return { titleJa: 'EWC 2026（eスポーツW杯）CS2部門 優勝チーム予測', category: 'entertainment' };
        return { titleJa: `${t.replace(/Counter-Strike:\s*/i, 'CS2公式戦: ')} 勝敗予測`, category: 'entertainment' };
      }

      // 2. 総合格闘技 (UFC / MMA) 判定
      if (/UFC|Fight Night|Bellator|PFL|Heavyweight|Lightweight|Middleweight|Welterweight|Featherweight|Bantamweight|Flyweight|Main Card|Prelims/i.test(t)) {
        let clean = t.replace(/^UFC Fight Night:\s*/i, '').replace(' - Exact Score', '').replace(' - More Markets', '').trim();
        return { titleJa: `総合格闘技 UFC: ${clean} 勝敗予測`, category: 'sports' };
      }

      // 3. テニス判定 (N-28: Prague, Cancun, Sion, Monterrey Open, ITF, ATP, WTA等)
      // 語境界が無いと Sion が Decision・recession・Commission に当たり、
      // Fed・景気後退の銘柄が「テニス公式戦」になっていた（AR-6、N-29 の Inter と同じ型）
      if (/\b(?:Cincinnati Open|ITF M25|US Open|Wimbledon|Roland Garros|Prague|Cancun|Sion|Monterrey|Challenger|ATP|WTA|Grand Slam)\b/i.test(t) || /Sebastian Baez|Lloyd Harris|Lorenzo Giustino|Benjamin Hassan|Norbert Gombos|Radu Mihai Papoe|Maya Joint|Jessica Hinojosa|Jannik Sinner|Carlos Alcaraz|Novak Djokovic/i.test(t)) {
        let clean = t.replace(/^(?:Prague\s*\d*:|Cancun:|Sion:|Monterrey Open.*?:|Cincinnati Open:|ITF M25.*?:\s*)/i, '').replace(' - More Markets', '').replace(' - Exact Score', '').trim();
        if (/^Will\s+/i.test(clean)) {
          return { titleJa: `テニス公式戦: ${clean.replace(/^Will\s+/i, '').replace(/\s+win\s+the\s+/i, 'は').replace(/\?/g, '').trim()}で優勝するか？`, category: 'sports' };
        }
        return { titleJa: `テニス公式戦: ${clean} 勝敗予測`, category: 'sports' };
      }

      // 4. MLB / 野球判定 (N-28: 全30球団の完全網羅)
      if (/\b(?:Dodgers|Rockies|Orioles|Rays|Cardinals|Reds|Tigers|Pirates|Marlins|Phillies|Yankees|Red Sox|Braves|Brewers|White Sox|Giants|Guardians|Angels|Rangers|Cubs|Mariners|Nationals|Athletics|Royals|Astros|Twins|Blue Jays|Padres|Diamondbacks|Mets)\b/i.test(t)) {
        let clean = t.replace(' - Exact Score', '').replace(' - More Markets', '').replace(/^MLB:\s*/i, '').trim();
        return { titleJa: `MLB公式戦: ${clean} 勝敗予測`, category: 'sports' };
      }

      // 5. WNBA / バスケ判定
      if (/\b(?:Lynx|Valkyries|Sparks|Aces|Liberty|Sky|Sun|Fever|Storm|Wings|Mystics|Mercury|Dream|NBA|WNBA)\b/i.test(t)) {
        let clean = t.replace(' - Exact Score', '').replace(' - More Markets', '').trim();
        return { titleJa: `WNBA公式戦: ${clean} 勝敗予測`, category: 'sports' };
      }

      // 6. 欧州サッカー / サッカー判定 (N-29: \bInter\b, \bMilan\b, \bArsenal\b で単語境界を厳格化)
      if (/Spread:\s*(.+)/i.test(t)) {
        return { titleJa: `欧州サッカー: ${t.replace(/^Spread:\s*/i, '').trim()} ハンデ勝利予測`, category: 'sports' };
      }
      if (/\b(?:Elche CF|Newcastle United|Barcelona|Real Madrid|Manchester|Liverpool|Arsenal|Chelsea|Bayern|Dortmund|Juventus|Inter|Milan|Brighton|Tottenham|Aston Villa|PSG|Paris Saint-Germain|Fulham|Brentford|Crystal Palace|Everton|West Ham|Leicester|Ipswich|Southampton|Girona|Sociedad|Betis|Villarreal|Sevilla|Valencia|Mallorca|Osasuna|Celta|Alaves|Espanyol|Valladolid|Leganes|Las Palmas|Getafe|Monaco|Marseille|Lille|Lyon|Nice|Rennes|Leverkusen|Stuttgart|Leipzig|Frankfurt|Atalanta|Roma|Lazio|Fiorentina|Napoli)\b/i.test(t)) {
        let clean = t.replace(/^Will\s+/i, '').replace(/\s+win\s+on\s+/i, '（').replace(/\?/g, '').trim();
        if (clean.includes('（')) clean += '）';
        return { titleJa: `欧州サッカー: ${clean} 勝敗予測`, category: 'sports' };
      }
      if (/Ballon d'Or Winner (\d+)/i.test(t)) {
        const year = t.match(/Ballon d'Or Winner (\d+)/i)[1];
        return { titleJa: `${year}年 サッカー・バロンドール受賞者予測`, category: 'sports' };
      }
      if (/EPL:\s*(\d+)\s*Champion|Premier League/i.test(t)) {
        return { titleJa: 'イングランド・プレミアリーグ 2026-27 優勝クラブ予測', category: 'sports' };
      }
      if (/Pro Football:\s*(\d+)\s*Champion|Super Bowl/i.test(t)) {
        return { titleJa: 'NFL 第61回スーパーボウル 優勝チーム予測', category: 'sports' };
      }
      if (/UEFA Champions League/i.test(t)) {
        if (/Paris Saint-Germain|PSG/i.test(t)) return { titleJa: 'パリ・サンジェルマンは2026-27 UEFAチャンピオンズリーグで優勝するか？', category: 'sports' };
        return { titleJa: '2026-27 UEFAチャンピオンズリーグ 優勝クラブ予測', category: 'sports' };
      }

      // 7. Will [チーム/人] win on [日付]? 構文の自動自然翻訳（流入英語の構造的日本語化）
      const willWinDateMatch = t.match(/^Will\s+(.+?)\s+win\s+on\s+(\d{4}-\d{2}-\d{2})\??/i);
      if (willWinDateMatch) {
        return { titleJa: `スポーツ勝敗予測: ${willWinDateMatch[1].trim()} は ${willWinDateMatch[2]} の試合で勝利するか？`, category: 'sports' };
      }

      // 8. 汎用 vs カード判定 (N-28: 欧州サッカーではなく中立表現)
      if (/vs\.?|対/i.test(t)) {
        let clean = t.replace(' - Exact Score', '（スコア予想）').replace(' - More Markets', '').trim();
        return { titleJa: `対戦カード予測: ${clean} 勝敗予測`, category: 'sports' };
      }
      if (/Fed Decision in September.*?50\+?\s*bps decrease/i.test(t)) {
        return { titleJa: '米FRB：9月FOMCで50bp以上の大幅利下げを実施するか？', category: 'economy' };
      }
      if (/What will WTI Crude Oil.*?hit in August 2026/i.test(t)) {
        // 英語は "…?: ↑ $150?" のように特定の水準を問う。日本語で「到達水準予測」と
        // 一般化すると、その水準の確率が答えにならなくなる（第11回 N-38 の指摘）
        const lvl = /:\s*([↑↓])\s*\$?([\d,]+)/.exec(t);
        if (lvl) {
          const dir = lvl[1] === '↑' ? '以上に到達' : '以下に下落';
          return { titleJa: `2026年8月にWTI原油は${lvl[2]}ドル${dir}するか？`, category: 'economy' };
        }
        return { titleJa: '2026年8月 WTI原油先物価格の到達水準予測', category: 'economy' };
      }
      if (/(Bitcoin|Ethereum|Solana|BTC|ETH|SOL)\s+price\s+on\s+([A-Za-z]+)\s*(\d+)?\??:\s*(.+)/i.test(t)) {
        const m = t.match(/(Bitcoin|Ethereum|Solana|BTC|ETH|SOL)\s+price\s+on\s+([A-Za-z]+)\s*(\d+)?\??:\s*(.+)/i);
        const nameMap = { Bitcoin: 'ビットコイン', BTC: 'ビットコイン', Ethereum: 'イーサリアム', ETH: 'イーサリアム', Solana: 'ソラナ', SOL: 'ソラナ' };
        const monthMap = { January: '1月', February: '2月', March: '3月', April: '4月', May: '5月', June: '6月', July: '7月', August: '8月', September: '9月', October: '10月', November: '11月', December: '12月' };
        const name = nameMap[m[1]] || m[1];
        const month = monthMap[m[2]] || m[2];
        const day = m[3] ? `${m[3]}日` : '';
        const target = m[4].replace(/^[<>=]+/, '').replace(/[?？]+$/, '').trim();
        const symbol = m[4].includes('<') ? '未満' : m[4].includes('>') ? '以上' : '到達';
        return { titleJa: `${name}価格：${month}${day}に${target}ドル${symbol}となるか？`, category: 'economy' };
      }
      if (/Bitcoin above ___ on August (\d+)/i.test(t)) {
        const day = t.match(/August (\d+)/i)[1];
        return { titleJa: `ビットコイン価格：8月${day}日の目標価格水準予測`, category: 'economy' };
      }
      if (/Ethereum above ___ on August (\d+)/i.test(t)) {
        const day = t.match(/August (\d+)/i)[1];
        return { titleJa: `イーサリアム価格：8月${day}日の目標価格水準予測`, category: 'economy' };
      }
      if (/Bitcoin Up or Down on August (\d+)/i.test(t)) {
        const day = t.match(/August (\d+)/i)[1];
        return { titleJa: `ビットコイン：8月${day}日に前日比プラスで引けるか？`, category: 'economy' };
      }
      if (/Will the price of Bitcoin be above \$?([\d,]+) on August (\d+)/i.test(t)) {
        const m = t.match(/Will the price of Bitcoin be above \$?([\d,]+) on August (\d+)/i);
        return { titleJa: `ビットコイン価格は8月${m[2]}日に${m[1]}ドルを上回るか？`, category: 'economy' };
      }
      if (/Will the price of Ethereum be above \$?([\d,]+) on August (\d+)/i.test(t)) {
        const m = t.match(/Will the price of Ethereum be above \$?([\d,]+) on August (\d+)/i);
        return { titleJa: `イーサリアム価格は8月${m[2]}日に${m[1]}ドルを上回るか？`, category: 'economy' };
      }
      if (/What price will Bitcoin hit in August.*?[↑↓]?\s*([\d,]+)/i.test(t)) {
        const m = t.match(/([\d,]+)/);
        return { titleJa: `ビットコインは8月中に${m ? m[1] : ''}ドルに到達するか？`, category: 'economy' };
      }
      if (/What price will Ethereum hit in August.*?[↑↓]?\s*([\d,]+)/i.test(t)) {
        const m = t.match(/([\d,]+)/);
        return { titleJa: `イーサリアムは8月中に${m ? m[1] : ''}ドルに到達するか？`, category: 'economy' };
      }
      if (/What price will Bitcoin hit in (\d+).*?[↑↓]?\s*([\d,]+)/i.test(t)) {
        const m = t.match(/What price will Bitcoin hit in (\d+).*?[↑↓]?\s*([\d,]+)/i);
        return { titleJa: `ビットコインは${m[1]}年に${m[2]}ドルに到達するか？`, category: 'economy' };
      }
      if (/What price will Ethereum hit in (\d+).*?[↑↓]?\s*([\d,]+)/i.test(t)) {
        const m = t.match(/What price will Ethereum hit in (\d+).*?[↑↓]?\s*([\d,]+)/i);
        return { titleJa: `イーサリアムは${m[1]}年に${m[2]}ドルに到達するか？`, category: 'economy' };
      }
      if (/What price will Bitcoin hit August (\d+)-(\d+).*?[↑↓]?\s*([\d,]+)/i.test(t)) {
        const m = t.match(/August (\d+)-(\d+).*?[↑↓]?\s*([\d,]+)/i);
        return { titleJa: `ビットコインは8月${m[1]}〜${m[2]}日に${m[3]}ドルに到達するか？`, category: 'economy' };
      }
      if (/What price will Ethereum hit August (\d+)-(\d+).*?[↑↓]?\s*([\d,]+)/i.test(t)) {
        const m = t.match(/August (\d+)-(\d+).*?[↑↓]?\s*([\d,]+)/i);
        return { titleJa: `イーサリアムは8月${m[1]}〜${m[2]}日に${m[3]}ドルに到達するか？`, category: 'economy' };
      }
      if (/Gavin Newsom win the 2028/i.test(t)) {
        return { titleJa: 'ギャビン・ニューサムは2028年米民主党大統領候補に選出されるか？', category: 'politics' };
      }
      if (/Donald Trump win the 2028/i.test(t)) {
        return { titleJa: 'ドナルド・トランプは2028年米共和党大統領候補に選出されるか？', category: 'politics' };
      }
      if (/JD Vance win the 2028/i.test(t)) {
        return { titleJa: '米大統領選 2028：JDヴァンスが勝利するか？', category: 'politics' };
      }
      if (/Tarcisio de Freitas win the 2026/i.test(t)) {
        return { titleJa: 'タルシシオ・デ・フレイタスは2026年ブラジル大統領選挙で勝利するか？', category: 'politics' };
      }
      if (/Florida Governor Republican Primary Winner/i.test(t)) {
        return { titleJa: '米フロリダ州知事選：共和党予備選で勝利する候補は？', category: 'politics' };
      }
      if (/Where will the next next round of US-Iran peace talks be/i.test(t)) {
        return { titleJa: '米イラン和平交渉：2026年9月30日までに公式協議は開催されないか？', category: 'politics' };
      }
      if (/US-Iran 60 day negotiation period extended/i.test(t)) {
        return { titleJa: '米イラン間の60日間交渉期間はさらに延長されるか？', category: 'politics' };
      }
      if (/Israel x Iran ceasefire continues through/i.test(t)) {
        return { titleJa: 'イスラエル・イラン間の停戦合意は継続するか？', category: 'politics' };
      }
      if (/US announces end of Iranian blockade by July 24, 2026/i.test(t)) {
        return { titleJa: '米国は2026年7月24日までにイラン海上封鎖の解除を発表するか？', category: 'politics' };
      }
      if (/US ceasefire against Iran continues through August 22/i.test(t)) {
        return { titleJa: '米国の対イラン停戦措置は8月22日まで継続するか？', category: 'politics' };
      }
      if (/Strait of Hormuz traffic returns to normal by (August|September|December) (\d+)/i.test(t)) {
        const m = t.match(/by (August|September|December) (\d+)/i);
        const months = { August: '8月', September: '9月', December: '12月' };
        return { titleJa: `ホルムズ海峡の通航量は${months[m[1]] || m[1]}${m[2]}日までに正常化するか？`, category: 'politics' };
      }
      if (/Abiy Ahmed be the next Prime Minister of Ethiopia/i.test(t)) {
        return { titleJa: 'アビィ・アハメドは次期エチオピア首相に留任するか？', category: 'politics' };
      }
      if (/United Russia \(ER\) gain the most seats/i.test(t)) {
        return { titleJa: '統一ロシアは次期ロシア下院選で最多議席を獲得するか？', category: 'politics' };
      }
      if (/Marine Le Pen win the 2027/i.test(t)) {
        return { titleJa: 'マリーヌ・ル・ペンは2027年フランス大統領選挙で勝利するか？', category: 'politics' };
      }
      if (/Putin out as President of Russia/i.test(t)) {
        return { titleJa: 'プーチン大統領は2026年末までにロシア大統領を退任するか？', category: 'politics' };
      }
      if (/Elon Musk # tweets August (\d+) - August (\d+)/i.test(t)) {
        const m = t.match(/August (\d+) - August (\d+)/i);
        const mNum = t.match(/([<>=]+)?\s*(\d+)/);
        const target = mNum ? mNum[2] : '20';
        const symbol = (mNum && mNum[1] && mNum[1].includes('>')) ? '以上' : '未満';
        return { titleJa: `イーロン・マスクのポスト数：8月${m[1]}日〜${m[2]}日に「${target}回${symbol}」となるか？`, category: 'entertainment' };
      }

      if (/[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff]/.test(t) && !t.includes('vs.') && !t.includes('Winner')) {
        return { titleJa: t, category };
      }

      // 構造的フェイルセーフ: 未知の英語タイトルにはカテゴリに応じた自動日本語化プレフィックスを付与
      const fallbackCat = category || 'economy';
      // categoryIsDefault: 判定できずに economy にしただけ（AR-20：これでキーワード分類を潰さない）
      const prefix = fallbackCat === 'sports' ? 'スポーツ予測: ' : fallbackCat === 'politics' ? '国際政治動向: ' : fallbackCat === 'tech' ? 'AI・テック予測: ' : fallbackCat === 'entertainment' ? 'エンタメ予測: ' : '経済・市場予測: ';
      return { titleJa: `${prefix}${t}`, category: fallbackCat, categoryIsDefault: !category };
    }


    const catLabels = {
      economy: '📊 経済・金利・暗号資産',
      tech: '⚡ AI・テック',
      politics: '🌐 国際・社会',
      sports: '⚾ スポーツ',
      entertainment: '🎬 エンタメ',
    };
    // TITLE_OVERRIDES が DB の値を変えるときだけ、何をどう変えるかを残す（dry-run で確認できるように）
    function logOverride(id, existing, nextTitle, nextCat) {
      if (existing?.title_ja === nextTitle && existing?.category === nextCat) return;
      const tag = DRY_RUN ? '🧪 [dry-run] 訂正予定' : '✏️ 訂正';
      console.log(`${tag}: ${id} 「${existing?.title_ja ?? '(新規)'}」→「${nextTitle}」 [${existing?.category ?? '-'} → ${nextCat}]`);
    }

    const selectedRecords = topCandidates.map(c => {
      const insight = insightMap.get(c.id);
      let titleJa = insight?.titleJa;
      
      // 厳密な日本語検証: 日本語文字が含まれない、または英語の機能語が3つ以上ある場合はフォールバック翻訳を適用
      const hasJp = /[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff]/.test(titleJa || '');
      const englishFuncCount = ((titleJa || '').match(/\b(will|the|be|in|on|by|to|of|and|or|is|are|win|hit|nomination|election)\b/gi) || []).length;
      
      const fb = translateFallback(c.id, c.rawQuestion);

      const existing = existingMap.get(c.id);
      // AR-5: 以前は title_ja 全体で日本語を探したので、「経済・市場予測: Democrats Sweep…」のように
      //   接頭辞だけが日本語の行も「綺麗」と判定され、Gemini の題名より優先されて凍結されていた
      const existingIsClean = isCleanJaTitle(existing?.title_ja);

      // 既存DBにすでに綺麗な日本語タイトルが存在する場合は、LLMやフォールバックによる破壊・上書きを防止して最優先保持
      // 保持ガードは「同期がタイトルを壊すこと」を防ぐためのものだが、
      // 一度書かれた誤訳も永久に凍結してしまう（第6回・第11回の指摘）。
      // リポジトリ上の明示的な訂正（TITLE_OVERRIDES）だけは保持より優先させ、
      // DBを手作業で直さなくても是正が届くようにする。
      const override = resolveOverride(c.id, c.rawQuestion);
      if (override) {
        titleJa = override.titleJa;
      } else if (existingIsClean) {
        titleJa = existing.title_ja;
      } else if (!titleJa || !hasJp || englishFuncCount >= 3) {
        titleJa = fb.titleJa;
      }

      titleJa = (titleJa || '').replace(/\s{2,}/g, ' ').trim();

      // AR-20: フォールバックが「判定できずに economy」としたときは、キーワード分類（語境界つき）を優先する
      const finalCat = override?.category
        || ((existingIsClean && existing?.category) ? existing.category
          : (fb.categoryIsDefault ? (c.cat || 'economy') : (fb.category || c.cat || 'economy')));
      if (override) logOverride(c.id, existing, titleJa, finalCat);

      // 締切はイベント単位の値を優先する。markets[0].endDate は多肢イベントでは
      // 先頭候補の清算日で、イベント自体の締切（試合日・投票日）とずれる（第12回 N-42）。
      // 選択肢が日付のときだけ、問うている選択肢の締切にする
      const endDateStr = deadlineOf(c.ev, c.market) || '2026-12-31';
      const isExpired = new Date(endDateStr) < new Date();
      // 日本語判定は接頭辞を除いた本文で行う。「経済・市場予測: Will …」のように
      // 接頭辞だけが日本語だと、英語のまま公開されるフェイルセーフの穴になる（第12回 N-41）
      const titleBody = String(titleJa || '').replace(/^(?:経済・市場予測|国際政治動向|AI・テック予測|エンタメ予測|スポーツ予測)[:：]\s*/, '');
      const hasJpFinal = /[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff]/.test(titleBody);

      return {
        id: c.id,
        slug: c.ev.slug,
        title_ja: titleJa,
        title_en: c.rawQuestion,
        question_ja: titleJa,
        // 多肢イベントでは rawQuestion が「先頭候補の問い」になり、
        // 画面のサブタイトルが本命とは別のチームを名指ししてしまう（第12回 N-40）。
        // 表示用の question_en だけはイベント名にする（翻訳ルールが使う rawQuestion は触らない）
        question_en: ((c.ev?.markets?.length || 0) > 1 && c.ev?.title) ? c.ev.title : c.rawQuestion,
        category: finalCat,
        category_label: catLabels[finalCat] || c.catLabel,
        icon_url: c.ev.image || c.ev.icon || '',
        end_date: endDateStr,
        is_active: !isExpired && hasJpFinal,
        // AR-39: 新しい行と、非公開から公開に戻る行は掲載に入れない（掲載は週次の選定が決める）。
        //   is_listed の既定は true なので、指定しないと英語のまま眠っていた行が一斉に掲載に入る
        is_listed: (existing && existing.is_active) ? (existing.is_listed ?? false) : false,
        updated_at: new Date().toISOString(),
      };
    });

    // DB自己修復ルーチン: 二重空白や既知の誤プレフィックスを自動修復
    if (existingRows) {
      for (const r of existingRows) {
        if (r.title_ja && r.title_ja.includes('  ')) {
          const cleaned = r.title_ja.replace(/\s{2,}/g, ' ').trim();
          // HB-3: dry-run で黙って飛ばすと「書く予定の修復」が数えられない（作法11）
          if (DRY_RUN) console.log(`🧪 [dry-run] title_ja の二重空白修復を省略: ${r.id}`);
          else await supabase.from('events').update({ title_ja: cleaned, question_ja: cleaned }).eq('id', r.id);
        }
      }
    }

    const { error } = DRY_RUN
      ? { error: null }
      : await supabase.from('events').upsert(selectedRecords, { onConflict: 'id' });
    if (DRY_RUN) console.log(`🧪 [dry-run] ${selectedRecords.length}件の upsert を省略しました`);
    if (DRY_RUN) {
      const flips = selectedRecords.filter(r => {
        const ex = existingMap.get(r.id);
        return !ex || ex.is_active !== r.is_active || ex.title_ja !== r.title_ja || ex.category !== r.category || ex.is_listed !== r.is_listed;
      });
      console.log(`\n🧪 [dry-run] 既存行から変わる ${flips.length}件（新規・公開状態・題名・カテゴリ・掲載）`);
      flips.forEach(r => {
        const ex = existingMap.get(r.id);
        console.log(`   ${r.id} active ${ex ? ex.is_active : '(新規)'}→${r.is_active} listed ${ex ? ex.is_listed : '-'}→${r.is_listed} [${ex?.category ?? '-'}→${r.category}]`);
        if (!ex || ex.title_ja !== r.title_ja) console.log(`      「${String(ex?.title_ja ?? '').slice(0, 50)}」→「${String(r.title_ja).slice(0, 50)}」`);
      });
      console.log('\n🧪 [dry-run] このフィルタで選ばれる銘柄一覧');
      selectedRecords.forEach((r, i) => {
        console.log(`   ${String(i + 1).padStart(2)}. [${r.category || '-'}] ${String(r.title_ja || r.title_en || r.id).slice(0, 52)}`);
      });
      console.log('');
    }

    if (error) {
      // AR-7: 本体の書き込みが失敗したら何も同期できていない。非0で終えて CI を赤にし、通知を起こす
      console.error('Supabase upsert error:', error.message);
      process.exitCode = 1;
    } else {
      // --------------------------------------------------------------
      // 既存の有効銘柄のうち、上位25件に入らなかったものを派生フィールドだけ更新する
      // （第12回 N-45：上位25件しか upsert しないため、有効75件中46件が6時間以上
      //   更新されず、コード側の是正が永久に届かない状態になっていた）
      // title_ja は保持ガードの領域なので触らない。締切・サブタイトル・カテゴリのみ。
      // 例外は TITLE_OVERRIDES で、選定外でも題名とカテゴリを直す（AR-6：誤分類4件のうち3件が選定外）
      // --------------------------------------------------------------
      try {
        const selectedIds = new Set(selectedRecords.map(r => String(r.id)));
        const eventById = new Map(allEvents.map(e => [String(e.id), e]));
        const { data: staleRows } = await supabase
          .from('events').select('id, slug, title_ja, title_en, question_en, end_date, category').eq('is_active', true).range(0, 9999);
        const refreshRecords = [];
        const overrideRecords = [];
        for (const row of (staleRows || [])) {
          if (selectedIds.has(String(row.id))) continue;      // 今回 upsert 済み
          const ev = eventById.get(String(row.id));
          if (!ev) continue;                                   // 今回の取得範囲外なら触らない
          const ov = resolveOverride(row.id, rawQuestionOf(ev, (ev.markets || [])[0]));
          if (ov) {
            const nextTitle = (ov.titleJa || '').replace(/\s{2,}/g, ' ').trim();
            const nextCat = ov.category || row.category;
            if (nextTitle && (nextTitle !== row.title_ja || nextCat !== row.category)) {
              logOverride(row.id, row, nextTitle, nextCat);
              // 列の組が違う行を1回の upsert に混ぜると、無い列が NULL で上書きされるので別に送る
              overrideRecords.push({
                id: row.id, title_ja: nextTitle, question_ja: nextTitle,
                category: nextCat, category_label: catLabels[nextCat] || null,
                updated_at: new Date().toISOString(),
              });
            }
          }
          const m0 = (ev.markets || [])[0];
          const isMulti = (ev.markets || []).length > 1;
          const nextQuestionEn = isMulti && ev.title ? ev.title : (m0?.question || ev.title || row.question_en);
          const asked = isMulti && row.title_en ? matchTitledMarket(ev, row.title_ja, row.title_en).market : m0;
          const nextEndDate = deadlineOf(ev, asked) || row.end_date;
          const changed = nextQuestionEn !== row.question_en || String(nextEndDate).slice(0, 10) !== String(row.end_date).slice(0, 10);
          if (!changed) continue;
          refreshRecords.push({ id: row.id, question_en: nextQuestionEn, end_date: nextEndDate, updated_at: new Date().toISOString() });
        }
        if (refreshRecords.length > 0) {
          // HB-3: 「更新」ログは実際に upsert した分岐の中でだけ出す
          if (DRY_RUN) {
            console.log(`🧪 [dry-run] 上位25件外の派生フィールド更新 ${refreshRecords.length}件 を省略しました`);
          } else {
            // AR-22: upsert は INSERT … ON CONFLICT なので、送らない NOT NULL 列（slug など）で
            //   毎回落ちていた（8/23 から一度も成功していない）。既存行だけを触るので行ごとの update にする
            let refreshed = 0;
            for (const { id, ...fields } of refreshRecords) {
              const { error: rErr } = await supabase.from('events').update(fields).eq('id', id);
              if (rErr) console.error(`派生フィールドの更新に失敗 (${id}):`, rErr.message);
              else refreshed++;
            }
            console.log(`🔄 上位外の有効銘柄 ${refreshed}/${refreshRecords.length}件 の派生フィールド（締切・サブタイトル）を更新`);
            if (refreshed < refreshRecords.length) process.exitCode = 1;
          }
        } else {
          console.log('🔄 上位25件外の有効銘柄：更新が必要な派生フィールドはありませんでした');
        }
        if (overrideRecords.length > 0) {
          if (DRY_RUN) {
            console.log(`🧪 [dry-run] 上位25件外の題名・カテゴリ訂正 ${overrideRecords.length}件 を省略しました`);
          } else {
            let applied = 0;
            for (const { id, ...fields } of overrideRecords) {
              const { error: oErr } = await supabase.from('events').update(fields).eq('id', id);
              if (oErr) console.error(`題名・カテゴリの訂正に失敗 (${id}):`, oErr.message);
              else applied++;
            }
            console.log(`✏️ 上位25件外の有効銘柄 ${applied}/${overrideRecords.length}件 の題名・カテゴリを TITLE_OVERRIDES で訂正`);
          }
        }
      } catch (e) {
        console.error('派生フィールド更新でエラー:', e.message);
      }

      // 期限切れ銘柄を自動的に非アクティブ化
      // HB-3: dry-run に「同期完了！」を言わせない。サンプル表示も Gemini を呼んでいない
      // dry-run では insightsJsonStore が空で undefined を印字するため、実行した分岐に閉じ込める
      if (DRY_RUN) {
        console.log(`\n🧪 [dry-run] 同期は実行していません（本実行なら 厳選 ${selectedRecords.length}件 を upsert し、期限切れ銘柄を非アクティブ化します）`);
      } else {
        await supabase.from('events').update({ is_active: false }).lt('end_date', new Date().toISOString()).eq('is_active', true);
        console.log(`\n🎉 【深層個別カタリスト分析 完了！】 厳選 ${selectedRecords.length}件 を同期完了！`);
        console.log('✅ 個別分析サンプル:');
        selectedRecords.slice(0, 3).forEach((r, i) => {
          const ins = insightsJsonStore[r.id];
          console.log(`\n[${i + 1}] ${r.title_ja}`);
          console.log(`  💡 サマリー: ${ins?.summaryJa}`);
          console.log(`  🔍 要因: ${ins?.whyMovedJa}`);
          console.log(`  📅 カタリスト: ${ins?.keyCatalysts?.join(' ｜ ')}`);
        });
      }
    }
  } catch (err) {
    // AR-7: ここに来るのは同期そのものが成り立たなかったとき。握りつぶすと run が success になり、誰にも届かない
    // process.exit(1) は stdout がパイプのとき末尾のログを落とすことがあるので、exitCode で終了コードだけ決める
    console.error('Sync Error:', err);
    process.exitCode = 1;
  }
}

syncPolymarket();
