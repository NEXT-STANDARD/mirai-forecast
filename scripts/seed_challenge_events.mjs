#!/usr/bin/env node
/**
 * 予想チャレンジの設問（src/content/challenge2027.json）を events に登録する。
 *
 * 既定は dry-run。--apply で書き込む。無い行を足すだけで、既にある行は変更しない。
 * is_listed は false で入れる：掲載20枠は週次リバランスが選ぶ。
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createClient } from '@supabase/supabase-js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const APPLY = process.argv.includes('--apply');
const { questions } = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/content/challenge2027.json'), 'utf-8'));

const url = process.env.VITE_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) {
  console.error('❌ VITE_SUPABASE_URL と SUPABASE_SERVICE_ROLE_KEY が必要です');
  process.exit(1);
}
const supabase = createClient(url, key);

const ids = questions.map(q => q.id);
const { data: existing, error: readError } = await supabase
  .from('events').select('id, slug').or(`id.in.(${ids.join(',')}),slug.in.(${questions.map(q => q.slug).join(',')})`);
if (readError) {
  console.error('❌ 読み取りエラー:', readError.message);
  process.exit(1);
}
const existingIds = new Set(existing.map(row => row.id));
const clash = existing.filter(row => !ids.includes(row.id));
if (clash.length > 0) {
  console.error('❌ 同じ slug の別銘柄があります:', clash.map(row => `${row.id} (${row.slug})`).join(', '));
  process.exit(1);
}

const rows = questions.filter(q => !existingIds.has(q.id)).map(q => ({
  id: q.id,
  slug: q.slug,
  title_ja: q.question,
  title_en: q.question,
  question_ja: `${q.question} ${q.criterion}`,
  question_en: `判定ソース: ${q.source}`,
  category: q.category,
  category_label: q.categoryLabel,
  icon_url: '',
  end_date: q.endDate,
  is_active: true,
  is_listed: false,
  updated_at: new Date().toISOString(),
}));

console.log(`登録済み ${existingIds.size}件 / 追加 ${rows.length}件`);
rows.forEach(row => console.log(`  + ${row.id}  ${row.title_ja}`));
if (!APPLY) {
  console.log('dry-run のため書き込んでいません。--apply で登録します。');
  process.exit(0);
}
if (rows.length > 0) {
  const { error } = await supabase.from('events').insert(rows);
  if (error) {
    console.error('❌ 登録エラー:', error.message);
    process.exit(1);
  }
}
const { count, error: verifyError } = await supabase
  .from('events').select('id', { count: 'exact', head: true }).in('id', ids).eq('is_active', true);
if (verifyError || count !== ids.length) {
  console.error(`❌ 検算不一致: 有効な設問 ${count}件 / 期待 ${ids.length}件`, verifyError?.message ?? '');
  process.exit(1);
}
console.log(`✅ 有効な設問 ${count}件を確認しました`);
