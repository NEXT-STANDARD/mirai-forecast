import React, { useEffect, useState } from 'react';
import { applySeoMetadata } from '../utils/seoHelper';
import { postOnX } from '../utils/postOnX';

/**
 * 的中記録 (Phase 2 / B)
 *
 * 方針（2026-08-25 決定）:
 * - 母集団は「全決着銘柄」。削除も事後選別もしない。絞り込みは表示上の内訳（ビュー）として見せる
 * - 見出しはキャリブレーション（市場がX%と言ったとき実際に約X%起きたか）。
 *   的中率は母集団の定義しだいで大きく動くため、単独の見出しにしない
 * - 不利な数字（スポーツ・60-79%帯の未較正）も同じ場所に出す
 */

interface TrackRecord {
  generatedAt: string;
  summary: { worldScored: number; skipped?: { noHistory: number }; japanScored: number; japanHits: number; japanAccuracy: number | null };
  breakdown: Record<string, { n: number; hits: number; accuracy: number }>;
  calibration: { band: string; n: number; happenedRate: number }[];
  records: {
    id: string;
    slug: string;
    titleJa: string;
    world: { prob: number; at: string } | null;
    happened: boolean;
    worldCorrect: boolean | null;
    isSports: boolean;
    isDegenerate: boolean;
  }[];
}

const BREAKDOWN_ROWS: { key: string; label: string; note: string }[] = [
  { key: 'all', label: '採点した問いすべて', note: '削除も選別もしない全量。これが土台の数字' },
  { key: 'sports', label: 'スポーツの1試合だけ', note: 'コイントスに近い。この形は2026年8月の絞り込みで掲載をやめた' },
  { key: 'nonSports', label: 'スポーツの1試合を除く', note: '現在の掲載方針に近い母集団' },
  { key: 'excludingDegenerate', label: '24時間前にすでに0%か100%だった問いを除く', note: '0%・100%は予測ではなく、ほぼ確定した結果。これが一番厳しい的中率' },
  { key: 'nonSportsExcludingDegenerate', label: '上の両方を除く', note: '「本当に不確実だった問い」だけの成績' },
];

const INITIAL_COUNT = 30;

type Filter = 'all' | 'missed' | 'hit';
const FILTERS: { id: Filter; label: string }[] = [
  { id: 'all', label: 'すべて' },
  { id: 'missed', label: '外れだけ' },
  { id: 'hit', label: '的中だけ' },
];

export const TrackRecordPage: React.FC = () => {
  const [data, setData] = useState<TrackRecord | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [filter, setFilter] = useState<Filter>('all');
  const [showAll, setShowAll] = useState(false);

  useEffect(() => {
    applySeoMetadata({
      title: '的中トラックレコード ｜ 未来レーダー（MiraiRadar）',
      description:
        '世界の予測市場（Polymarket）は本当に当たるのか。決着済み全銘柄について「決着24時間前の市場価格」と実際の結果を突き合わせた記録。削除も選別もしない全量公開。',
      canonicalUrl: 'https://mirairadar.com/track-record',
      ogType: 'article',
    });

    let cancelled = false;
    fetch('/data/track_record.json')
      .then(res => (res.ok ? res.json() : Promise.reject(new Error(`HTTP ${res.status}`))))
      .then(json => { if (!cancelled) setData(json); })
      .catch(() => { if (!cancelled) setLoadError(true); });
    return () => { cancelled = true; };
  }, []);

  const matched = data?.records.filter(r => filter === 'all' || r.worldCorrect === (filter === 'hit')) ?? [];
  const visible = showAll ? matched : matched.slice(0, INITIAL_COUNT);

  return (
    <>
      <header className="page-head blue">
        <h1>予測市場は、<br />本当に当たるのか。</h1>
        <p>
          決着した問いについて「決着の24時間前に、世界の予測市場（Polymarket）が言っていた確率」と実際の結果を突き合わせました。
          <b>採点した問いは、外れても消しません。</b>
        </p>
        {data && (
          <p className="fine">
            {new Date(data.generatedAt).toLocaleDateString('ja-JP', { year: 'numeric', month: 'long', day: 'numeric' })}時点。決着した{data.summary.worldScored}問を採点
          </p>
        )}
      </header>

      {!data && (
        <section className="band">
          <p role={loadError ? 'alert' : 'status'}>
            {loadError ? '記録を読み込めませんでした。時間をおいて、もう一度開いてください。' : '読み込み中…'}
          </p>
        </section>
      )}

      {data && (
        <>
          <section className="band">
            <h2>「30%」と言ったことは、<br />本当に3割起きたのか</h2>
            <p className="lead">
              予測の実力は「何%当てたか」より「確率の申告が正直だったか」で測ります。
              30%と言ったことの約3割が実際に起き、70%と言ったことの約7割が起きるなら、その確率は信用できます。
            </p>
            <ul className="calibration">
              {data.calibration.map(({ band, n, happenedRate }) => {
                const [from, to] = band.replace('%', '').split('-').map(Number);
                return (
                  <li key={band}>
                    <span><b>「{band}」</b>と言った{n}問</span>
                    <div className="calibration-track" aria-hidden="true">
                      <i style={{ left: `${from}%`, width: `${to - from}%` }} />
                      <b style={{ left: `${happenedRate}%` }} />
                    </div>
                    <span>実際に起きたのは <b>{happenedRate}%</b>{n < 5 && '（件数が少なく判断保留）'}</span>
                  </li>
                );
              })}
            </ul>
            <p className="fine">黄色い帯が市場の言った範囲、黒い点が実際に起きた割合です。点が帯に入っていれば、申告は正直だったことになります。60-79%の帯は件数が少ないうちも、このまま公開します。</p>
          </section>

          <section className="band pink">
            <h2>的中率は、<br />数え方で変わる</h2>
            <p className="lead">
              50%を超えると言っていたことが起きたら（50%未満なら起きなかったら）「的中」と数えます。
              どの問いを数えるかで数字は大きく動くため、ひとつに絞らず全部を並べます。
            </p>
            <ul className="scores">
              {BREAKDOWN_ROWS.filter(row => data.breakdown[row.key]).map(row => {
                const { accuracy, hits, n } = data.breakdown[row.key];
                return (
                  <li key={row.key}>
                    <b>{accuracy}%</b>
                    <div><h3>{row.label}</h3><p>{row.note}（{n}問中{hits}問）</p></div>
                  </li>
                );
              })}
            </ul>
          </section>

          <section className="band sky">
            <h2>日本のみんなの予想は、<br />当たるのか</h2>
            <p className="lead">
              {data.summary.japanScored === 0
                ? 'まだ採点できません。決着した問いのうち、決着前に日本の投票が3票以上集まっていたものが無いためです。票が貯まりしだい、世界と日本の成績をここに並べます。'
                : `採点できた${data.summary.japanScored}問のうち、${data.summary.japanHits}問で的中しました（${data.summary.japanAccuracy}%）。決着前に3票以上集まっていた問いだけを数えています。`}
            </p>
          </section>

          <section className="band">
            <h2>{data.records.length}問、ぜんぶの記録</h2>
            <p className="lead">「24時間前」は、決着の24時間前に市場が言っていた確率です。</p>
            <div className="kinds" role="group" aria-label="記録の絞り込み">
              {FILTERS.map(f => (
                <button key={f.id} aria-pressed={filter === f.id} onClick={() => { setFilter(f.id); setShowAll(false); }}>{f.label}</button>
              ))}
            </div>
            <ul className="log">
              {visible.map(r => (
                <li key={r.id}>
                  <div>
                    <a href={`/market/${r.slug}`}>{r.titleJa}</a>
                    <span>
                      24時間前 {r.world ? `${r.world.prob}%` : '記録なし'}、結果は{r.happened ? '起きた' : '起きなかった'}
                      {r.isSports && '。スポーツ1試合'}{r.isDegenerate && '。24時間前にほぼ確定'}
                    </span>
                  </div>
                  <b className={`stamp ${r.worldCorrect === null ? 'none' : r.worldCorrect ? 'yes' : 'no'}`}>
                    {r.worldCorrect === null ? '対象外' : r.worldCorrect ? '的中' : '外れ'}
                  </b>
                </li>
              ))}
            </ul>
            {!showAll && matched.length > INITIAL_COUNT && (
              <div className="actions">
                <button className="pill" onClick={() => setShowAll(true)}>残り{matched.length - INITIAL_COUNT}問も見る</button>
              </div>
            )}
          </section>

          <section className="band yellow">
            <div className="prose">
              <h2>測り方と、測っていないこと</h2>
              <h3>「最後の予測」は決着の24時間前</h3>
              <p>決着後の価格は0%か100%に張り付きます。それは予測ではなく結果なので、そのまま使うと「市場は100%正しかった」という無意味な記録になります。</p>
              <h3>決着した問いはすべて残す</h3>
              <p>
                絞り込み（2026年8月）で掲載をやめた形の問いも、決着した事実ごと残します。
                {data.summary.skipped && `ただし、24時間前の価格の記録を取得できなかった${data.summary.skipped.noHistory}問は採点できないため、上の数字に入っていません。`}
              </p>
              <h3>Polymarket の成績であって、未来レーダーの予測ではない</h3>
              <p>確かめているのは「世界のリアルマネーが言う確率は信用に足るか」です。</p>
              <h3>選択肢が3つ以上ある問い</h3>
              <p>問いの題名が名指ししている選択肢で採点します。どれを指すか特定できない問いは採点しません。</p>
            </div>
            <div className="actions">
              <button
                className="pill"
                onClick={() => postOnX('予測市場は本当に当たるのか？ 決着した問いの「24時間前の予測」と「実際の結果」を公開しています。', 'https://mirairadar.com/track-record')}
              >
                この記録をXで共有する
              </button>
            </div>
          </section>
        </>
      )}
    </>
  );
};
