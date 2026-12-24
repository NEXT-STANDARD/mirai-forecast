import React, { useEffect, useState } from 'react';
import { fetchMarketPriceHistory, type HistoricalPricePoint } from '../services/polymarketService';

const RANGES = [
  { id: '24H', label: '24時間' },
  { id: '7D', label: '1週間' },
  { id: '30D', label: '1か月' },
  { id: 'ALL', label: '全期間' },
] as const;
type Range = typeof RANGES[number]['id'];

const REFRESH_MS = 60_000;

const timeLabel = (seconds: number, range: Range): string => {
  const d = new Date(seconds * 1000);
  const day = `${d.getMonth() + 1}/${d.getDate()}`;
  if (range === '24H') return `${day} ${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`;
  return range === 'ALL' ? `${d.getFullYear()}/${day}` : day;
};

/** 世界の予想の動き。Polymarket から取れた価格だけを描き、取れないときは取れないと書く */
export const OddsChart: React.FC<{ tokenId?: string; label: string }> = ({ tokenId, label }) => {
  const [range, setRange] = useState<Range>('30D');
  const [points, setPoints] = useState<HistoricalPricePoint[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [picked, setPicked] = useState<number | null>(null);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setPoints(null);
    setPicked(null);
    const load = async () => {
      const history = await fetchMarketPriceHistory(tokenId, range);
      if (!alive) return;
      // 更新に一度失敗しても、描けている線は消さない
      setPoints(prev => history ?? prev);
      setLoading(false);
    };
    load();
    const timer = setInterval(() => { if (!document.hidden) load(); }, REFRESH_MS);
    return () => { alive = false; clearInterval(timer); };
  }, [tokenId, range]);

  const drawable = points && points.length >= 2 ? points : null;
  const first = drawable?.[0];
  const last = drawable?.[drawable.length - 1];
  const x = (p: HistoricalPricePoint) => (first && last && last.t > first.t ? ((p.t - first.t) / (last.t - first.t)) * 100 : 0);
  const shown = drawable && (picked === null ? last : drawable[Math.min(picked, drawable.length - 1)]);

  const pick = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!drawable) return;
    const box = e.currentTarget.getBoundingClientRect();
    const at = ((e.clientX - box.left) / box.width) * 100;
    setPicked(drawable.reduce((best, p, i) => (Math.abs(x(p) - at) < Math.abs(x(drawable[best]) - at) ? i : best), 0));
  };

  return (
    <div className="chart">
      <div className="kinds" role="group" aria-label="グラフの期間">
        {RANGES.map(r => (
          <button key={r.id} aria-pressed={range === r.id} onClick={() => setRange(r.id)}>{r.label}</button>
        ))}
      </div>
      {drawable && first && last && shown ? (
        <>
          <p className="chart-now"><b>{shown.p}%</b>{label}　{timeLabel(shown.t, range)}</p>
          <div
            className="chart-plot"
            role="img"
            aria-label={`${label}の確率。${timeLabel(first.t, range)}は${first.p}%、${timeLabel(last.t, range)}は${last.p}%。この間の最高は${Math.max(...drawable.map(p => p.p))}%、最低は${Math.min(...drawable.map(p => p.p))}%`}
            onPointerMove={pick}
            onPointerDown={pick}
            onPointerLeave={() => setPicked(null)}
          >
            {[100, 50, 0].map(v => <span key={v} className="chart-tick" style={{ bottom: `${v}%` }}>{v}%</span>)}
            <svg viewBox="0 0 100 100" preserveAspectRatio="none">
              <polygon points={`0,100 ${drawable.map(p => `${x(p)},${100 - p.p}`).join(' ')} 100,100`} />
              <polyline points={drawable.map(p => `${x(p)},${100 - p.p}`).join(' ')} vectorEffect="non-scaling-stroke" />
            </svg>
            <i className="chart-dot" style={{ left: `${x(shown)}%`, bottom: `${shown.p}%` }} />
          </div>
          <p className="chart-ends"><span>{timeLabel(first.t, range)}</span><span>{timeLabel(last.t, range)}</span></p>
        </>
      ) : (
        <p className="chart-empty" role="status">
          {loading ? '読み込み中…' : 'この期間の価格の記録は、Polymarket から取得できませんでした。'}
        </p>
      )}
    </div>
  );
};
