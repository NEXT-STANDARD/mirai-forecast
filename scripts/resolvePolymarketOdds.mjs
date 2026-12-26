/**
 * Polymarket オッズ解決共通コアエンジン (Single Source of Truth)
 * 
 * 1. 単一二者択一: 単一サブマーケットのYES価格 (0%〜100%)
 * 2. 多肢 (タイトル一致): タイトルで問われている特定候補のオッズ
 * 3. 多肢 (勝者予測): ダミー/プレースホルダ(A, B, C, Other)を除外した本命候補 (Leader) のオッズ
 * 4. 多肢 (分岐レンジ・特定問なし): 偽の2値オッズを出さず hasWorldOdds: false
 * 5. 決着済み/非アクティブ (closed: true / active: false): hasWorldOdds: false, isClosed: true
 */

export const isDummyCandidate = (label) => {
  if (!label) return true;
  const l = label.trim();
  if (/^[A-Z]$/.test(l)) return true;
  if (/^Will\s+[A-Z]\s+win/i.test(l)) return true;
  if (/^Will\s+another\s+team/i.test(l)) return true;
  if (/^Will\s+\[.*\]\s+win/i.test(l)) return true;
  if (/other|another/i.test(l)) return true;
  if (/placeholder/i.test(l)) return true;
  if (/tbd/i.test(l)) return true;
  return false;
};

// 表示用に本命名を整える：前後の空白を落とし、長すぎるものは省略する
// （og:title は実務上の長さ上限があり、43文字の候補名が実在する）
// N-50: 表示している確率が「何の確率か」を呼び出し側に渡す。
//   outcomes[0] が "Yes" なら「YES x%」で正しい。
//   人名やチーム名なら、その数字は YES ではなくその対象のもの。
//   実測：36件中2件（テニスの勝敗市場）が該当し、"YES 0%" と表示されていた。
const outcomeSubject = (m) => {
  if (!m) return null;
  let oc = m.outcomes;
  if (typeof oc === 'string') { try { oc = JSON.parse(oc); } catch { return null; } }
  if (!Array.isArray(oc) || !oc[0]) return null;
  const first = String(oc[0]).trim();
  return /^yes$/i.test(first) ? null : first;   // "Yes" は主語なし＝YES表記で正しい
};

// 国内銘柄（Polymarket に対応市場がなく、世界オッズを持たない）の判定。
// prerender / OGP生成 / 自己検証がそれぞれ手元にコピーを持つとルールが漂流するため、ここに一元化する。
export const DOMESTIC_FIXED_IDS = new Set([
  'japan-lower-house-dissolution-2026',
  'sam-altman-world-ai-summit-tokyo',
  'boj-rate-hike-september-2026',
]);
export const isDomesticEvent = (id) => {
  const s = String(id);
  return s.startsWith('council-') || s.startsWith('official-') || s.startsWith('proposal-') || DOMESTIC_FIXED_IDS.has(s);
};

export const LEADER_NAME_MAX = 20;
export const truncateLeader = (name) => {
  if (!name) return null;
  const t = String(name).trim();
  if (!t) return null;
  return t.length > LEADER_NAME_MAX ? t.slice(0, LEADER_NAME_MAX - 1) + "…" : t;
};

// 価格が読めないサブ市場で 50 を出さない（既定値 50 が「世界 YES 50%」として表示されていた）
const yesPercent = (m) => {
  if (!m || m.outcomePrices == null) return null;
  try {
    const parsed = typeof m.outcomePrices === 'string' ? JSON.parse(m.outcomePrices) : m.outcomePrices;
    if (!Array.isArray(parsed) || parsed[0] == null) return null;
    const v = parseFloat(parsed[0]);
    return Number.isFinite(v) ? Math.min(100, Math.max(0, Math.round(v * 100))) : null;
  } catch {
    return null;
  }
};
// 同じ題名の候補が複数あるとき（同じ水準の市場が回ごとに作られる）、取引中で価格のあるもの →
// 取引中のもの → 価格のある（決着済みの）もの の順に選ぶ。以前は価格の無い先頭の行を選び 50 を出していた
const pickAmong = (ms) =>
  ms.find(m => m.closed !== true && m.active !== false && yesPercent(m) !== null)
  || ms.find(m => m.closed !== true && m.active !== false)
  || ms.find(m => yesPercent(m) !== null)
  || ms[0];

/**
 * 多肢イベントで、題名（日本語・英語）が名指ししている対象のサブ市場を特定する。
 * 本命（最高値の候補）は選ばない。決着後の価格で本命を選ぶと勝者を選ぶことになるため、
 * 決着済みの採点（build_track_record）はこの関数だけを使う（AR-4）。
 * @returns {{ market: object|null, isGenericBucket: boolean }}
 */
export function matchTitledMarket(ev, dbTitleJa = '', dbTitleEn = '') {
  const markets = ev.markets || [];
  const lowerJa = (dbTitleJa || '').toLowerCase();
  const lowerEn = (dbTitleEn || ev.title || '').toLowerCase();

  // ダミー/プレースホルダ（A, B, C, Other等）を除外した有効候補集合 (N-34)
  const validMarkets = markets.filter(m => !isDummyCandidate(m.groupItemTitle || m.question));
  const candidateMarkets = validMarkets.length > 0 ? validMarkets : markets;

  // 2-0. コロン以降に明示された個別選択肢の照合 (N-38: 9件の選択肢型市場の完全解決)
  const colonTarget = (dbTitleEn || '').includes(':') 
    ? (dbTitleEn || '').split(':').pop().trim().replace(/[?？]$/, '') 
    : '';
  const isGenericColon = /^(winner|champion|2027 champion|match winner)$/i.test(colonTarget);
  const isGenericBucketQuestion = /到達水準予測|価格水準予測/i.test(dbTitleJa);

  let matchedMarket = null;

  // 英語の問い（title_en）が対象を名指ししているなら、それが正。
  // 日本語タイトルが「到達水準予測」と一般化されていても、英語側を優先する
  // （訳の一般化で答えが出せなくなっていた／第11回 N-38）
  if (colonTarget && !isGenericColon) {
    const colonMatches = candidateMarkets.filter(m => {
      const itemTitle = (m.groupItemTitle || m.question || '').trim().toLowerCase();
      return itemTitle === colonTarget.toLowerCase() || 
             itemTitle.replace(/\s+/g, '') === colonTarget.toLowerCase().replace(/\s+/g, '');
    });
    if (colonMatches.length > 0) {
      matchedMarket = pickAmong(colonMatches);
    }
  }

  // 2-1. 多肢レンジ・価格帯予測で全体を問う銘柄（例: WTI到達水準予測）は特定の対象を持たない (N-34)
  if (!matchedMarket && isGenericBucketQuestion) return { market: null, isGenericBucket: true };

  // 2-1b. 英文中に閾値が直接書かれている形式（形式B）を拾う (N-39)
  //   形式A : "What price will Ethereum hit in August?: ↑ 3,000?"   → コロン以降＝対象
  //   形式B : "Will Elon Musk post <40 tweets from …?"              → 文中の "<40" が対象
  //   バケット名（groupItemTitle）が "<40" のように同じ表記で存在するので完全一致で引く
  if (!matchedMarket) {
    const rawEn = dbTitleEn || ev.title || '';
    const inline = /([<>≤≥]\s*\d[\d,]*)/.exec(rawEn);
    if (inline) {
      const key = inline[1].replace(/\s+/g, '');
      matchedMarket = markets.find(m => (m.groupItemTitle || '').trim().replace(/\s+/g, '') === key) || null;
    }
  }

  // 2-2. タイトルで特定候補が問われている場合 (候補集合からマッチング)
  if (!matchedMarket) {
    matchedMarket = candidateMarkets.find(m => {
      const itemTitle = (m.groupItemTitle || m.question || '').toLowerCase();
      if (!itemTitle || isDummyCandidate(itemTitle)) return false;
      
      // 英語タイトル完全/部分一致 (短い略称・1文字等での誤マッチ防止のため length >= 4)
      if (itemTitle.length >= 4 && lowerEn.includes(itemTitle)) return true;
      if (itemTitle.length >= 4 && lowerJa.includes(itemTitle)) return true;
      if (/mbapp[eé]/i.test(itemTitle) && /エムバペ|mbapp/i.test(lowerJa)) return true;
      if (/vinicius/i.test(itemTitle) && /ヴィニシウス|vinicius/i.test(lowerJa)) return true;
      if (/kane/i.test(itemTitle) && /ケイン|kane/i.test(lowerJa)) return true;
      if (/bellingham/i.test(itemTitle) && /ベリンガム|bellingham/i.test(lowerJa)) return true;
      if (/rodri/i.test(itemTitle) && /ロドリ|rodri/i.test(lowerJa)) return true;
      if (/sinner/i.test(itemTitle) && /シナー/i.test(lowerJa)) return true;
      if (/alcaraz/i.test(itemTitle) && /アルカラス/i.test(lowerJa)) return true;
      if (/paris\s*saint-germain|psg/i.test(itemTitle) && /パリ・サンジェルマン|psg/i.test(lowerJa)) return true;
      if (/arsenal/i.test(itemTitle) && /アーセナル/i.test(lowerJa)) return true;
      if (/real\s*madrid/i.test(itemTitle) && /レアル・マドリード/i.test(lowerJa)) return true;
      if (/manchester\s*city/i.test(itemTitle) && /マンチェスター・シティ/i.test(lowerJa)) return true;
      if (/50\+?\s*bps\s*decrease/i.test(itemTitle) && /50bp/i.test(lowerJa)) return true;
      if (/25\s*bps\s*decrease/i.test(itemTitle) && /25bp/i.test(lowerJa)) return true;
      if (/100,?000/i.test(itemTitle) && /100,?000|10万/i.test(lowerJa)) return true;
      if (/150,?000/i.test(itemTitle) && /150,?000|15万/i.test(lowerJa)) return true;
      if (/Match Winner/i.test(m.question || '') && /勝敗予測/i.test(lowerJa)) return true;
      return false;
    });
  }

  return { market: matchedMarket || null, isGenericBucket: false };
}

const DATE_OPTION = /^(?:january|february|march|april|may|june|july|august|september|october|november|december)\b/i;
/**
 * 問いの締切。「…までに？」のように選択肢が日付のイベントは、選択肢ごとに締切が違うのでその選択肢の値を使う。
 * それ以外はイベントの値（選択肢の endDate は清算日で、試合日や投票日とずれることがある）
 */
export const deadlineOf = (ev, market) =>
  (DATE_OPTION.test((market?.groupItemTitle || '').trim()) && market.endDate) || ev.endDate || market?.endDate;

/** 取引中の選択肢のうち、確率が五分五分に最も近いもの。価格のあるものが無ければ先頭 */
export function mostSplitMarket(ev) {
  const distance = (m) => Math.abs(yesPercent(m) - 50);
  const open = ev.markets.filter(m =>
    m.closed !== true && m.active !== false && yesPercent(m) !== null
    && !isDummyCandidate(m.groupItemTitle || m.question));
  return open.sort((a, b) => distance(a) - distance(b))[0] || ev.markets[0];
}

/** 確率を出している側（outcomes[0]）の価格履歴を引くためのID。選択肢が何個あっても同じ取り方 */
function firstTokenId(market) {
  try {
    const ids = typeof market.clobTokenIds === 'string' ? JSON.parse(market.clobTokenIds) : market.clobTokenIds;
    return Array.isArray(ids) && ids[0] ? String(ids[0]) : undefined;
  } catch {
    return undefined;
  }
}

export function resolvePolymarketOdds(ev, dbTitleJa = '', dbTitleEn = '') {
  if (!ev || !ev.markets || ev.markets.length === 0) return null;

  // 決着済み / 終了済み判定 (N-36)
  if (ev.closed === true || ev.active === false) {
    return {
      probYes: null,
      isClosed: true,
      hasWorldOdds: false,
      volume24h: 0,
      totalVolume: 0,
      probChange24h: 0,
      isMultiChoice: ev.markets.length > 1,
      leaderName: null,
      marketQuestion: null
    };
  }

  const markets = ev.markets;
  const isMultiChoice = markets.length > 1;

  // 1. 単一二者択一マーケット
  if (!isMultiChoice) {
    const targetMarket = markets[0];
    if (targetMarket.closed === true || targetMarket.active === false) {
      return {
        probYes: null,
        isClosed: true,
        hasWorldOdds: false,
        volume24h: 0,
        totalVolume: 0,
        probChange24h: 0,
        isMultiChoice: false,
        leaderName: null,
        marketQuestion: targetMarket.question || targetMarket.groupItemTitle
      };
    }

    const probYes = yesPercent(targetMarket);
    if (probYes === null) {
      return {
        probYes: null,
        hasWorldOdds: false,
        isClosed: false,
        volume24h: Math.round(ev.volume24hr || 0),
        totalVolume: Math.round(ev.volume || 0),
        probChange24h: 0,
        isMultiChoice: false,
        leaderName: null,
        marketQuestion: targetMarket.question || targetMarket.groupItemTitle || null,
      };
    }

    const volume24h = ev.volume24hr || (targetMarket.volume24hr ? parseFloat(targetMarket.volume24hr) : 0);
    const totalVolume = ev.volume || (targetMarket.volume ? parseFloat(targetMarket.volume) : volume24h * 3.5);
    const probChange24h = targetMarket.oneDayPriceChange ? Math.round(parseFloat(targetMarket.oneDayPriceChange) * 100) : 0;
    

    return {
      probYes,
      hasWorldOdds: true,
      isClosed: false,
      volume24h: Math.round(volume24h),
      totalVolume: Math.round(totalVolume),
      probChange24h,
      clobTokenId: firstTokenId(targetMarket),
      isMultiChoice: false,
      leaderName: null,
      marketQuestion: targetMarket.question || targetMarket.groupItemTitle,
      matchedMarketId: targetMarket.id ? String(targetMarket.id) : null,
      outcomeSubject: outcomeSubject(targetMarket)
    };
  }

  // 2. 多肢イベント
  const lowerJa = (dbTitleJa || '').toLowerCase();
  const lowerEn = (dbTitleEn || ev.title || '').toLowerCase();
  const validMarkets = markets.filter(m => !isDummyCandidate(m.groupItemTitle || m.question));
  const candidateMarkets = validMarkets.length > 0 ? validMarkets : markets;

  const titled = matchTitledMarket(ev, dbTitleJa, dbTitleEn);
  const matchedMarket = titled.market;

  // 2-1. 多肢レンジ・価格帯予測で全体を問う銘柄は特定2値オッズを出さず【世界観測銘柄】とする (N-34)
  if (titled.isGenericBucket) {
    const volume24h = ev.volume24hr || 0;
    const totalVolume = ev.volume || volume24h * 3.5;
    return {
      probYes: null,
      hasWorldOdds: false,
      isClosed: false,
      volume24h: Math.round(volume24h),
      totalVolume: Math.round(totalVolume),
      probChange24h: 0,
      isMultiChoice: true,
      leaderName: null,
      marketQuestion: null
    };
  }

  if (matchedMarket) {
    const probYes = yesPercent(matchedMarket);
    if (probYes === null) {
      return {
        probYes: null,
        hasWorldOdds: false,
        isClosed: false,
        volume24h: Math.round(ev.volume24hr || 0),
        totalVolume: Math.round(ev.volume || 0),
        probChange24h: 0,
        isMultiChoice: true,
        leaderName: null,
        marketQuestion: matchedMarket.question || matchedMarket.groupItemTitle || null,
      };
    }
    const volume24h = ev.volume24hr || (matchedMarket.volume24hr ? parseFloat(matchedMarket.volume24hr) : 0);
    const totalVolume = ev.volume || (matchedMarket.volume ? parseFloat(matchedMarket.volume) : volume24h * 3.5);
    const probChange24h = matchedMarket.oneDayPriceChange ? Math.round(parseFloat(matchedMarket.oneDayPriceChange) * 100) : 0;
    return {
      probYes,
      hasWorldOdds: true,
      isClosed: false,
      volume24h: Math.round(volume24h),
      totalVolume: Math.round(totalVolume),
      probChange24h,
      clobTokenId: firstTokenId(matchedMarket),
      isMultiChoice: true,
      leaderName: null,
      marketQuestion: matchedMarket.question || matchedMarket.groupItemTitle,
      // N-50: 解決した対象そのもの（"Arsenal" / "↑ $150"）と、確率の主語
      matchedLabel: (matchedMarket.groupItemTitle || '').trim() || null,
      matchedMarketId: matchedMarket.id ? String(matchedMarket.id) : null,
      outcomeSubject: outcomeSubject(matchedMarket)
    };
  }

  // 2-2. 優勝・受賞・1位等の勝者予測コンテスト (Leader 抽出)
  const isWinnerContest = /優勝|受賞|winner|champion|ballon|international|1st place|first place|mvp/i.test(lowerJa + ' ' + lowerEn);
  
  if (isWinnerContest) {
    let maxProb = -1;
    let topM = null;

    candidateMarkets.forEach(m => {
      let p = 0;
      if (m.outcomePrices) {
        try {
          const parsed = typeof m.outcomePrices === 'string' ? JSON.parse(m.outcomePrices) : m.outcomePrices;
          if (Array.isArray(parsed) && parsed[0]) p = parseFloat(parsed[0]);
        } catch {}
      }
      if (p > maxProb) {
        maxProb = p;
        topM = m;
      }
    });

    if (topM && maxProb > 0) {
      const probYes = Math.min(100, Math.max(0, Math.round(maxProb * 100)));
      const leaderName = truncateLeader(topM.groupItemTitle || topM.question?.replace(/^Will\s+/i, '').replace(/\s+win.*$/i, '').trim());
      const volume24h = ev.volume24hr || (topM.volume24hr ? parseFloat(topM.volume24hr) : 0);
      const totalVolume = ev.volume || (topM.volume ? parseFloat(topM.volume) : volume24h * 3.5);
      const probChange24h = topM.oneDayPriceChange ? Math.round(parseFloat(topM.oneDayPriceChange) * 100) : 0;

      return {
        probYes,
        hasWorldOdds: true,
        isClosed: false,
        volume24h: Math.round(volume24h),
        totalVolume: Math.round(totalVolume),
        probChange24h,
        clobTokenId: firstTokenId(topM),
        isMultiChoice: true,
        leaderName,
        marketQuestion: topM.question || topM.groupItemTitle,
        matchedMarketId: topM.id ? String(topM.id) : null,
        // 本命型は leaderName が主語なので outcomeSubject は使わない
        outcomeSubject: null
      };
    }
  }

  // 2-3. 多肢レンジ・分岐型で特定質問がない場合 (N-34: 偽の2値オッズを出さない)
  const volume24h = ev.volume24hr || 0;
  const totalVolume = ev.volume || volume24h * 3.5;
  return {
    probYes: null,
    hasWorldOdds: false,
    isClosed: false,
    volume24h: Math.round(volume24h),
    totalVolume: Math.round(totalVolume),
    probChange24h: 0,
    isMultiChoice: true,
    leaderName: null,
    marketQuestion: null
  };
}
