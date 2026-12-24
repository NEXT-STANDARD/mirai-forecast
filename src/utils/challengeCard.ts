import { CHALLENGE, type Choice } from '../services/challengeService';

const FONT = '"Hiragino Kaku Gothic ProN", "Yu Gothic", "Noto Sans JP", "Noto Sans CJK JP", sans-serif';

/** X の横長画像に合わせた 1200x675 の予想カード */
export function renderChallengeCard(answers: Record<string, Choice>): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = 1200;
  canvas.height = 675;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  ctx.fillStyle = '#020617';
  ctx.fillRect(0, 0, 1200, 675);

  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#f8fafc';
  ctx.font = `800 54px ${FONT}`;
  ctx.fillText('わたしの2027年予想', 60, 100);
  ctx.fillStyle = '#cbd5e1';
  ctx.font = `500 24px ${FONT}`;
  ctx.textAlign = 'right';
  ctx.fillText('答え合わせは2027年末', 1140, 96);

  const rowHeight = 88;
  CHALLENGE.questions.forEach((q, i) => {
    const x = i < 5 ? 60 : 620;
    const y = 140 + (i % 5) * rowHeight;
    const answer = answers[q.id];
    const color = answer === 'YES' ? '#10b981' : answer === 'NO' ? '#f43f5e' : '#475569';

    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.roundRect(x, y, 520, rowHeight - 14, 12);
    ctx.fill();

    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(x + 14, y + 14, 84, rowHeight - 42, 8);
    ctx.fill();
    ctx.fillStyle = '#020617';
    ctx.font = `800 26px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(answer ?? '－', x + 56, y + 46);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#f8fafc';
    ctx.font = `700 25px ${FONT}`;
    ctx.fillText(q.short, x + 116, y + 46, 390);
  });

  ctx.fillStyle = '#fbbf24';
  ctx.font = `700 28px ${FONT}`;
  ctx.fillText('あなたの予想は？', 60, 628);
  ctx.fillStyle = '#f8fafc';
  ctx.textAlign = 'right';
  ctx.fillText('mirairadar.com/challenge-2027', 1140, 628);
  return canvas;
}

export const cardToFile = (canvas: HTMLCanvasElement): Promise<File | null> =>
  new Promise(resolve =>
    canvas.toBlob(blob => resolve(blob && new File([blob], 'mirairadar-2027.png', { type: 'image/png' })), 'image/png')
  );
