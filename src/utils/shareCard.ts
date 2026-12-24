import type { MarketItem } from '../types';
import { CHALLENGE_ART } from '../components/ChallengeArt';
import { DISPLAY, INK, TEXT, YELLOW, loadArt, loadFonts, segmenter } from './challengeCard';
import { framingOf, positiveLabel } from './probabilityLabel';

type Choice = 'YES' | 'NO';

/** 単語の切れ目で折り返す。収まらない行数になったら null */
const wrapInto = (ctx: CanvasRenderingContext2D, text: string, width: number, maxLines: number): string[] | null => {
  const words = segmenter ? [...segmenter.segment(text)].map(s => s.segment) : [...text];
  const lines = [''];
  for (const word of words) {
    const joined = lines[lines.length - 1] + word;
    // 句読点や閉じ括弧は行頭に置かず、前の行の端に残す
    if (ctx.measureText(joined).width <= width || /^[、。？！?!」』）)]/.test(word)) lines[lines.length - 1] = joined;
    else lines.push(word);
  }
  return lines.length <= maxLines ? lines.map(line => line.trim()) : null;
};

/** 日本の結果は、投票した人と、受付が終わった問いでだけ見せる */
const canReveal = (item: MarketItem, userVote: Choice | null): boolean =>
  Boolean(userVote || item.isExpired || (item.endDate && new Date(item.endDate).getTime() < Date.now()));

/** 日本の予想の見せ方。3票未満では割合を出さない */
const japanPanel = (item: MarketItem, userVote: Choice | null): { value: string; detail: string } => {
  const { total, percentYes } = item.japanVotes;
  if (total < 3) return { value: '集計中', detail: `いま${total}票。3票から表示` };
  if (!canReveal(item, userVote)) return { value: '？', detail: `投票すると見られます（いま${total}票）` };
  return { value: `${percentYes}%`, detail: `YES と答えた割合（${total}票）` };
};

/** 問い1つを紹介する 1200x675 の画像 */
export async function renderShareCard(item: MarketItem, userVote: Choice | null, note: string): Promise<HTMLCanvasElement> {
  const canvas = document.createElement('canvas');
  canvas.width = 1200;
  canvas.height = 675;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  const panels = [
    ...(item.hasWorldOdds
      ? [{ name: '世界の予想', value: `${item.worldProbYes}%`, detail: framingOf(item).kind === 'yes' ? 'YES の確率（Polymarket）' : `${framingOf(item).subject}（Polymarket）`, color: '#fff' }]
      : []),
    { name: '日本の予想', ...japanPanel(item, userVote), color: '#8fd8ff' },
  ];
  const [art] = await Promise.all([
    loadArt(item.id),
    loadFonts(`${item.titleJa}${note}未来レーダーあなたの予想は？わたしは${panels.map(p => p.name + p.value + p.detail).join('')}YESNO0123456789%`),
  ]);

  ctx.fillStyle = CHALLENGE_ART[item.id]?.field === YELLOW ? '#ffa8cf' : YELLOW;
  ctx.fillRect(0, 0, 1200, 675);
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = INK;

  const titleWidth = art ? 860 : 1100;
  let size = 60;
  let lines: string[] | null = null;
  for (; size >= 30 && !lines; size -= 4) {
    ctx.font = `400 ${size}px ${DISPLAY}`;
    lines = wrapInto(ctx, item.titleJa, titleWidth, 3);
  }
  size += 4;
  (lines ?? [item.titleJa]).forEach((line, i) => ctx.fillText(line, 48, 48 + size + i * size * 1.35, titleWidth));
  if (art) ctx.drawImage(art, 940, 28, 220, 220);

  const top = note ? 290 : 318;
  const height = 210;
  const width = panels.length === 2 ? 544 : 1104;
  panels.forEach((panel, i) => {
    const x = 48 + i * (width + 16);
    ctx.fillStyle = panel.color;
    ctx.beginPath();
    ctx.roundRect(x, top, width, height, 24);
    ctx.fill();
    ctx.fillStyle = INK;
    ctx.font = `900 26px ${TEXT}`;
    ctx.fillText(panel.name, x + 28, top + 46);
    ctx.font = `400 92px ${DISPLAY}`;
    ctx.fillText(panel.value, x + 26, top + 142);
    ctx.font = `700 22px ${TEXT}`;
    ctx.fillText(panel.detail, x + 28, top + 184, width - 56);
  });

  if (note) {
    ctx.fillStyle = INK;
    ctx.font = `900 28px ${TEXT}`;
    ctx.fillText(note, 48, 556, 1104);
  }
  if (userVote) {
    ctx.save();
    ctx.translate(1060, top + 6);
    ctx.rotate(-0.12);
    ctx.fillStyle = userVote === 'YES' ? '#2146ff' : '#d62f15';
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.roundRect(-116, -38, 232, 76, 16);
    ctx.stroke();
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'center';
    ctx.font = `400 36px ${DISPLAY}`;
    ctx.fillText(`わたしは${userVote}`, 0, 13, 212);
    ctx.restore();
  }

  ctx.fillStyle = INK;
  ctx.fillRect(0, 596, 1200, 79);
  ctx.fillStyle = YELLOW;
  ctx.font = `400 34px ${DISPLAY}`;
  ctx.fillText('あなたの予想は？', 48, 648);
  ctx.fillStyle = '#fff';
  ctx.textAlign = 'right';
  ctx.font = `900 28px ${TEXT}`;
  ctx.fillText('未来レーダー　mirairadar.com', 1152, 646);
  return canvas;
}

export const shareText = (item: MarketItem, userVote: Choice | null, note: string): string => [
  `「${item.titleJa}」`,
  ...(item.hasWorldOdds ? [`世界の予想：${positiveLabel(item)} ${item.worldProbYes}%（Polymarket）`] : []),
  ...(canReveal(item, userVote) && item.japanVotes.total >= 3
    ? [`日本の予想：YES ${item.japanVotes.percentYes}%（n=${item.japanVotes.total}）`]
    : []),
  ...(userVote ? [`わたしの予想：${userVote}`] : []),
  ...(note ? ['', note] : []),
  '',
  'あなたの予想は？',
  '#未来レーダー',
].join('\n');
