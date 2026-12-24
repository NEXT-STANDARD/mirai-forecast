import React, { useEffect, useState } from 'react';
import type { MarketItem } from '../types';
import { cardToFile } from '../utils/challengeCard';
import { renderShareCard, shareText } from '../utils/shareCard';
import { postOnX } from '../utils/postOnX';
import { CopyButton } from './CopyButton';
import { Modal } from './Modal';

interface ShareModalProps {
  item: MarketItem;
  userVote: 'YES' | 'NO' | null;
  onClose: () => void;
}

export const ShareModal: React.FC<ShareModalProps> = ({ item, userVote, onClose }) => {
  const [note, setNote] = useState('');
  const [card, setCard] = useState<{ url: string; file: File | null } | null>(null);
  const [message, setMessage] = useState('');

  // 共有シートは押した直後にしか開けないので、画像はボタンを押される前に作っておく
  useEffect(() => {
    let alive = true;
    const timer = setTimeout(async () => {
      const canvas = await renderShareCard(item, userVote, note.trim());
      const file = await cardToFile(canvas, `mirairadar-${item.slug || item.id}.png`);
      if (alive) setCard({ url: canvas.toDataURL('image/png'), file });
    }, 200);
    return () => { alive = false; clearTimeout(timer); };
  }, [item, userVote, note]);

  const url = `https://mirairadar.com/market/${encodeURIComponent(item.slug || item.id)}`;
  const text = shareText(item, userVote, note.trim());
  const canShareImage = Boolean(card?.file) && typeof navigator.canShare === 'function'
    && navigator.canShare({ files: [card!.file!] });

  const shareWithImage = async () => {
    try {
      await navigator.share({ files: [card!.file!], text: `${text}\n${url}` });
    } catch { /* 共有シートを閉じただけ */ }
  };

  const copyImage = async () => {
    try {
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': card!.file! })]);
      setMessage('画像をコピーしました。Xの投稿欄に貼り付けられます。');
    } catch {
      setMessage('この端末では画像をコピーできませんでした。「画像を保存」を使ってください。');
    }
  };

  return (
    <Modal title="この問いを共有する" onClose={onClose} wide>
      <div className="share-card">
        {card ? (
          <img src={card.url} width={1200} height={675} alt={`「${item.titleJa}」の共有画像`} loading="lazy"
            onError={e => { e.currentTarget.style.display = 'none'; }} />
        ) : <p>画像を作っています…</p>}
      </div>
      <label className="field">
        <span>ひとこと添える（任意）</span>
        <input type="text" maxLength={40} value={note} onChange={e => setNote(e.target.value)} placeholder="例：秋の発表がカギになりそう" />
      </label>
      <div className="actions">
        <button className="pill" onClick={() => postOnX(text, url)}>Xに投稿する</button>
        {canShareImage && <button className="pill line" onClick={shareWithImage}>画像つきで共有</button>}
        {card?.file && <button className="pill line" onClick={copyImage}>画像をコピー</button>}
        {card && <a className="pill line" href={card.url} download={`mirairadar-${item.slug || item.id}.png`}>画像を保存</a>}
        <CopyButton text={`${text}\n${url}`}>文章をコピー</CopyButton>
      </div>
      <p className="ask-note" role="status">{message || '「Xに投稿する」では文章とリンクが入ります。画像も付けたいときは、先にコピーか保存をしてください。'}</p>
    </Modal>
  );
};
