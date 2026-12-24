import { CHALLENGE, type Choice } from '../services/challengeService';
import { CHALLENGE_ART } from '../components/ChallengeArt';

const FALLBACK = '"Hiragino Kaku Gothic ProN", "Yu Gothic", "Noto Sans JP", "Noto Sans CJK JP", sans-serif';
export const DISPLAY = `"Dela Gothic One", ${FALLBACK}`;
export const TEXT = `"Zen Kaku Gothic New", ${FALLBACK}`;
export const INK = '#17130a';
export const YELLOW = '#ffd21a';
/** 設問順のマスの色。白い絵が地に溶けない組み合わせにしている */
const CELLS = ['#8fd8ff', '#ffa8cf', '#8fd8ff', '#ffa8cf', '#fff', '#ffa8cf', '#8fd8ff', '#ffa8cf', '#fff', '#8fd8ff'];
const FONT_WAIT_MS = 3000;

const wait = (ms: number) => new Promise<void>(resolve => setTimeout(resolve, ms));

/** canvas は読み込み前の書体を黙って代替するので、先に待つ。取れなければ端末の書体で描く */
export const loadFonts = async (text: string): Promise<void> => {
  if (!document.fonts) return;
  const loading = Promise.all([
    document.fonts.load('400 60px "Dela Gothic One"', text),
    document.fonts.load('900 22px "Zen Kaku Gothic New"', text),
  ]).then(() => undefined, () => undefined);
  await Promise.race([loading, wait(FONT_WAIT_MS)]);
};

export const loadArt = (id: string): Promise<HTMLImageElement | null> => {
  const art = CHALLENGE_ART[id];
  if (!art) return Promise.resolve(null);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400" viewBox="-10 -10 220 220">${art.svg}</svg>`;
  const image = new Image();
  image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  return image.decode().then(() => image, () => null);
};

export const segmenter = typeof Intl.Segmenter === 'function' ? new Intl.Segmenter('ja', { granularity: 'word' }) : null;

/** 2行に収める。読点か空白で切れればそこで、だめなら単語の切れ目で、2行の長さが近くなるように折る */
const wrap = (ctx: CanvasRenderingContext2D, text: string, width: number): string[] => {
  if (ctx.measureText(text).width <= width) return [text];
  const natural = text.match(/^(.+?[、 ])(.+)$/);
  if (natural && natural.slice(1).every(part => ctx.measureText(part.trim()).width <= width)) {
    return natural.slice(1).map(part => part.trim());
  }
  const breaks = segmenter ? [...segmenter.segment(text)].map(s => s.index).filter(index => index > 0) : [];
  const best = breaks
    .map(index => [text.slice(0, index), text.slice(index)])
    .filter(lines => lines.every(line => ctx.measureText(line).width <= width && !/^[のはをにが]/.test(line)))
    .sort((a, b) => Math.abs(a[0].length - a[1].length) - Math.abs(b[0].length - b[1].length)
      || b[0].length - a[0].length)[0];
  if (best) return best;
  let cut = text.length;
  while (cut > 1 && ctx.measureText(text.slice(0, cut)).width > width) cut -= 1;
  return [text.slice(0, cut), text.slice(cut)];
};

/** X の横長画像に合わせた 1200x675 の予想カード */
export async function renderChallengeCard(answers: Record<string, Choice>): Promise<HTMLCanvasElement> {
  const canvas = document.createElement('canvas');
  canvas.width = 1200;
  canvas.height = 675;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  const title = 'わたしの2027年予想';
  const invitation = 'あなたの予想は？';
  const [arts] = await Promise.all([
    Promise.all(CHALLENGE.questions.map(q => loadArt(q.id))),
    loadFonts(`${title}${invitation}YESNO答え合わせは年末mirairadar.com/challenge-2027${CHALLENGE.questions.map(q => q.short).join('')}`),
  ]);

  ctx.fillStyle = YELLOW;
  ctx.fillRect(0, 0, 1200, 675);
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = INK;
  ctx.font = `400 60px ${DISPLAY}`;
  ctx.fillText(title, 40, 96);
  ctx.font = `900 24px ${TEXT}`;
  ctx.textAlign = 'right';
  ctx.fillText('答え合わせは2027年末', 1160, 92);

  const width = 216;
  const height = 222;
  CHALLENGE.questions.forEach((q, i) => {
    const x = 40 + (i % 5) * (width + 10);
    const y = 128 + Math.floor(i / 5) * (height + 10);
    const answer = answers[q.id];

    ctx.fillStyle = CELLS[i % CELLS.length];
    ctx.beginPath();
    ctx.roundRect(x, y, width, height, 18);
    ctx.fill();
    const art = arts[i];
    if (art) ctx.drawImage(art, x + 12, y + 14, 122, 122);

    // 答えは絵に押した判のように、少し傾けて重ねる
    ctx.save();
    ctx.translate(x + 152, y + 104);
    ctx.rotate(-0.14);
    ctx.fillStyle = answer === 'YES' ? '#2146ff' : answer === 'NO' ? '#d62f15' : '#6d6757';
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.roundRect(-52, -28, 104, 56, 12);
    ctx.stroke();
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'center';
    ctx.font = `400 ${answer ? 34 : 24}px ${DISPLAY}`;
    ctx.fillText(answer ?? '未回答', 0, answer ? 13 : 9);
    ctx.restore();

    ctx.fillStyle = INK;
    ctx.textAlign = 'left';
    ctx.font = `900 21px ${TEXT}`;
    wrap(ctx, q.short, width - 28).forEach((line, n) => ctx.fillText(line, x + 14, y + 172 + n * 28, width - 28));
  });

  ctx.fillStyle = INK;
  ctx.fillRect(0, 602, 1200, 73);
  ctx.fillStyle = YELLOW;
  ctx.font = `400 32px ${DISPLAY}`;
  ctx.fillText(invitation, 40, 650);
  ctx.fillStyle = '#fff';
  ctx.textAlign = 'right';
  ctx.font = `900 28px ${TEXT}`;
  ctx.fillText('mirairadar.com/challenge-2027', 1160, 649);
  return canvas;
}

export const cardToFile = (canvas: HTMLCanvasElement, name = 'mirairadar-2027.png'): Promise<File | null> =>
  new Promise(resolve =>
    canvas.toBlob(blob => resolve(blob && new File([blob], name, { type: 'image/png' })), 'image/png')
  );
