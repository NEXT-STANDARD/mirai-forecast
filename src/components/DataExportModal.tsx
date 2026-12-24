import React, { useState } from 'react';
import type { MarketItem } from '../types';
import { MCP_URL } from '../content/mcpConfig';
import { framingOf } from '../utils/probabilityLabel';
import { formatUsd } from '../utils/format';
import { CopyButton } from './CopyButton';
import { Modal } from './Modal';

const save = (content: string, type: string, name: string) => {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
};

const csvCell = (value: string | number | null): string =>
  typeof value === 'string' ? `"${value.replaceAll('"', '""')}"` : String(value ?? '');

/** 書き出す値。世界の予想が無い問いや3票未満の問いで、仮の値の50を配らない */
const exportValues = (item: MarketItem) => {
  // N-50: 選択肢が3つ以上の市場や、YES/NO 以外で決まる市場の確率は「YES の確率」ではなく、
  //   100 から引いた値も「NO」ではない。種別と主語を添えて、NO は空にする。
  const framing = framingOf(item);
  const isBinary = framing.kind === 'yes';
  const worldYes = item.hasWorldOdds ? item.worldProbYes : null;
  const japanYes = item.japanVotes.total >= 3 ? item.japanVotes.percentYes : null;
  return {
    framing,
    isBinary,
    worldYes,
    worldNo: item.hasWorldOdds && isBinary ? item.worldProbNo : null,
    japanYes,
    japanNo: japanYes === null ? null : 100 - japanYes,
    gap: worldYes === null || japanYes === null ? null : Math.abs(worldYes - japanYes),
  };
};

const toCsv = (item: MarketItem, at: string): string => {
  const { framing, isBinary, worldYes, worldNo, japanYes, japanNo, gap } = exportValues(item);
  const columns: [string, string | number | null][] = [
    ['Timestamp', at],
    ['Ticker_Slug', item.slug || item.id],
    ['Market_Title', item.titleJa || item.title],
    ['Category', item.category],
    ['World_Prob_YES(%)', worldYes],
    ['World_Prob_NO(%)', worldNo],
    ['Market_Type', isBinary ? 'binary' : 'multi_choice'],
    ['Leader_Name', framing.subject ?? ''],
    ['Japan_Consensus_YES(%)', japanYes],
    ['Japan_Consensus_NO(%)', japanNo],
    ['Spread_Gap(%)', gap],
    ['Japan_Total_Votes', item.japanVotes.total],
    ['Volume_24h_USD', item.volume24hUsd || 0],
    ['Total_Volume_USD', item.totalVolumeUsd || 0],
    ['End_Date', item.endDate],
  ];
  // 先頭の BOM は、Excel で開いたときの文字化けを防ぐため
  return `\uFEFF${columns.map(([name]) => name).join(',')}\n${columns.map(([, value]) => csvCell(value)).join(',')}`;
};

const toJson = (item: MarketItem, at: string): string => {
  const { framing, isBinary, worldYes, worldNo, japanYes, japanNo, gap } = exportValues(item);
  return JSON.stringify({
    mirairadar_version: '2.1',
    exported_at: at,
    market: {
      id: item.id, slug: item.slug, title: item.title, titleJa: item.titleJa,
      category: item.category, categoryLabel: item.categoryLabel, endDate: item.endDate,
    },
    metrics: {
      worldSmartMoney: {
        source: 'Polymarket',
        probYes: worldYes,
        probNo: worldNo,
        marketType: isBinary ? 'binary' : 'multi_choice',
        leaderName: framing.kind === 'leader' ? framing.subject : null,
        probSubject: framing.subject,
        probYesMeaning: framing.kind === 'leader'
          ? `本命 ${framing.subject} の勝率（この市場は多肢選択のため YES/NO の二値ではない）`
          : framing.kind === 'subject'
            ? `「${framing.subject}」の確率（この市場は YES/NO の二値ではない）`
            : 'YES の確率',
        volume24hUsd: item.volume24hUsd || 0,
        totalVolumeUsd: item.totalVolumeUsd || 0,
      },
      japanConsensus: {
        source: 'MiraiRadar Public Vote',
        probYes: japanYes,
        probNo: japanNo,
        totalVotes: item.japanVotes.total,
      },
      spreadGap: { gapPercent: gap },
    },
    canonicalUrl: `https://mirairadar.com/market/${item.slug || item.id}`,
  }, null, 2);
};

const FORMATS = { csv: '表計算（CSV）', json: 'JSON', ai: 'AIとつなぐ' };
type Format = keyof typeof FORMATS;

interface DataExportModalProps {
  item: MarketItem;
  onClose: () => void;
}

export const DataExportModal: React.FC<DataExportModalProps> = ({ item, onClose }) => {
  const [format, setFormat] = useState<Format>('csv');
  const [at] = useState(() => new Date().toISOString());
  const { worldYes, japanYes, gap } = exportValues(item);
  const fileName = `mirairadar_${item.slug || item.id}_data`;
  const json = toJson(item, at);
  const collecting = `集計中（n=${item.japanVotes.total}）`;

  return (
    <Modal title="データを取得する" onClose={onClose} wide>
      <p><b>{item.titleJa || item.title}</b></p>
      <div className="kinds" role="group" aria-label="形式">
        {(Object.keys(FORMATS) as Format[]).map(id => (
          <button key={id} aria-pressed={format === id} onClick={() => setFormat(id)}>{FORMATS[id]}</button>
        ))}
      </div>

      {format === 'csv' && (
        <>
          <dl className="facts">
            <div><dt>世界の予想</dt><dd>{worldYes === null ? '取得なし' : `${worldYes}%（Polymarket）`}</dd></div>
            <div><dt>日本の予想 YES</dt><dd>{japanYes === null ? collecting : `${japanYes}%（n=${item.japanVotes.total}）`}</dd></div>
            <div><dt>世界と日本の差</dt><dd>{gap === null ? '出せません' : `${gap}ポイント`}</dd></div>
            <div><dt>24時間の取引高</dt><dd>{worldYes === null ? '取得なし' : formatUsd(item.volume24hUsd || 0)}</dd></div>
          </dl>
          <button className="pill" onClick={() => save(toCsv(item, at), 'text/csv;charset=utf-8;', `${fileName}.csv`)}>CSVを保存</button>
        </>
      )}

      {format === 'json' && (
        <>
          <pre className="code" tabIndex={0}>{json}</pre>
          <div className="actions">
            <button className="pill" onClick={() => save(json, 'application/json;charset=utf-8;', `${fileName}.json`)}>JSONを保存</button>
            <CopyButton text={json}>JSONをコピー</CopyButton>
          </div>
        </>
      )}

      {format === 'ai' && (
        <>
          <p>Claude や Cursor などのAIに、このURLを接続先（MCP）として登録すると、掲載中の問いの数字をAIが直接読み込めます。</p>
          <pre className="code" tabIndex={0}>{MCP_URL}</pre>
          <div className="actions">
            <CopyButton className="pill" text={MCP_URL}>URLをコピー</CopyButton>
            <a className="pill line" href="/ai-connector">つなぎ方を見る</a>
          </div>
        </>
      )}
    </Modal>
  );
};
