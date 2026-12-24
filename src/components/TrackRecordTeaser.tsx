import React, { useEffect, useRef, useState } from 'react';
import { navClick } from '../utils/navClick';

interface JudgedRecord {
  id: string;
  titleJa: string;
  closedAt: string;
  world: { prob: number };
  japan: { prob: number; n: number } | null;
  happened: boolean;
  worldCorrect: boolean;
  japanCorrect: boolean | null;
}

const SHOWN = 3;

/** 世界と日本の両方を採点できた問いだけを並べる。片方しか無い問いは的中記録のページで見せる */
export const TrackRecordTeaser: React.FC<{ onOpen: () => void }> = ({ onOpen }) => {
  const sectionRef = useRef<HTMLElement>(null);
  const [records, setRecords] = useState<JudgedRecord[]>([]);

  // 記録は 300KB を超えるので、この欄が近づくまで読み込まない
  useEffect(() => {
    const section = sectionRef.current;
    if (!section) return;
    const observer = new IntersectionObserver(entries => {
      if (!entries.some(entry => entry.isIntersecting)) return;
      observer.disconnect();
      fetch('/data/track_record.json')
        .then(res => (res.ok ? res.json() : Promise.reject(new Error(`HTTP ${res.status}`))))
        .then((data: { records: JudgedRecord[] }) => {
          setRecords(data.records.filter(r => r.japan).sort((a, b) => b.closedAt.localeCompare(a.closedAt)));
        })
        .catch(err => console.warn('的中記録を読み込めませんでした:', err));
    }, { rootMargin: '600px' });
    observer.observe(section);
    return () => observer.disconnect();
  }, []);

  return (
    <section ref={sectionRef} className="judged">
      <div className="judged-intro">
        <h2>外れても、<br />消しません。</h2>
        <p>決着した問いは、世界と日本のどちらが当てたかをすべて公開しています。</p>
        {records.length > 0 && (
          <div className="judged-score">
            <div><b>{records.filter(r => r.worldCorrect).length}<small>/{records.length}問</small></b>世界の的中</div>
            <div className="japan"><b>{records.filter(r => r.japanCorrect).length}<small>/{records.length}問</small></b>日本の的中</div>
          </div>
        )}
        <a className="pill" href="/track-record" onClick={navClick(onOpen)}>的中記録をぜんぶ見る</a>
      </div>
      <ul className="judged-list">
        {records.slice(0, SHOWN).map(r => (
          <li key={r.id}>
            <div className="judged-title"><span>{r.titleJa}</span><span>結果：{r.happened ? 'YES' : 'NO'}</span></div>
            <div className="scale">
              <span className="dot" style={{ left: `${r.world.prob}%` }}>{r.world.prob}%<i>世界</i></span>
              <span className="dot japan" style={{ left: `${r.japan!.prob}%` }}>{r.japan!.prob}%<i>日本 {r.japan!.n}票</i></span>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
};
