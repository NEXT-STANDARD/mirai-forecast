#!/usr/bin/env node
/**
 * 世界の予想が割れている問い（split_questions.json）を events に登録する。
 *
 * 既定は dry-run。--apply で書き込む。無い行を足すだけで、既にある行は変更しない。
 * is_listed は false で入れる：掲載20枠は select_listed_events.mjs が選ぶ。
 * 登録の前に、名指しした選択肢が Polymarket で取引中で、サイトと同じ照合で同じ選択肢に当たることを確かめる。
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createClient } from '@supabase/supabase-js';
import { resolvePolymarketOdds, deadlineOf } from './resolvePolymarketOdds.mjs';
import { curationReject } from './curation_rules.mjs';

const DIR = path.dirname(fileURLToPath(import.meta.url));
const APPLY = process.argv.includes('--apply');
const questions = JSON.parse(fs.readFileSync(path.join(DIR, 'split_questions.json'), 'utf-8'));
const CATEGORY_LABELS = {
  economy: '📊 経済・金利・暗号資産', tech: '⚡ AI・テック', politics: '🌐 国際・社会',
  sports: '⚾ スポーツ', entertainment: '🎬 エンタメ',
};

const url = process.env.VITE_SUPABASE_URL;
const key = APPLY ? process.env.SUPABASE_SERVICE_ROLE_KEY : process.env.VITE_SUPABASE_ANON_KEY;
if (!url || !key) {
  console.error(`❌ VITE_SUPABASE_URL と ${APPLY ? 'SUPABASE_SERVICE_ROLE_KEY' : 'VITE_SUPABASE_ANON_KEY'} が必要です`);
  process.exit(1);
}
const supabase = createClient(url, key);

const { data: existing, error: readError } = await supabase
  .from('events').select('id').in('id', questions.map(q => q.id));
if (readError) {
  console.error('❌ 読み取りエラー:', readError.message);
  process.exit(1);
}
const existingIds = new Set(existing.map(row => String(row.id)));

const rows = [];
for (const q of questions.filter(q => !existingIds.has(q.id))) {
  const res = await fetch(`https://gamma-api.polymarket.com/events/${q.id}`);
  const ev = res.ok ? await res.json() : null;
  const market = ev?.markets?.find(m => (m.groupItemTitle || '').trim() === q.option);
  const titleEn = ev && `${ev.title.trim()}: ${q.option}?`;
  const odds = market && resolvePolymarketOdds(ev, q.titleJa, titleEn);
  const reject = !market ? '選択肢が見つからない'
    : market.closed || !odds?.hasWorldOdds ? '取引が終わっている、または価格が無い'
    : odds.matchedMarketId !== String(market.id) ? `別の選択肢に当たる（${odds.matchedLabel}）`
    : curationReject(ev, market);
  if (reject) {
    console.log(`  - 見送り ${q.id} ${q.titleJa}: ${reject}`);
    continue;
  }
  console.log(`  + ${q.id} ${odds.probYes}% ${q.titleJa}`);
  rows.push({
    id: q.id,
    slug: ev.slug,
    title_ja: q.titleJa,
    title_en: titleEn,
    question_ja: q.titleJa,
    question_en: market.question,
    category: q.category,
    category_label: CATEGORY_LABELS[q.category],
    icon_url: ev.image || ev.icon || '',
    end_date: deadlineOf(ev, market),
    is_active: true,
    is_listed: false,
    updated_at: new Date().toISOString(),
  });
}

console.log(`登録済み ${existingIds.size}件 / 追加 ${rows.length}件`);
if (!APPLY) {
  console.log('dry-run のため書き込んでいません。--apply で登録します。');
} else if (rows.length > 0) {
  const { error } = await supabase.from('events').insert(rows);
  if (error) {
    console.error('❌ 登録エラー:', error.message);
    process.exit(1);
  }
  console.log(`✅ ${rows.length}件を登録しました`);
}
