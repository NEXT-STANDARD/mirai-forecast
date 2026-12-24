import React from 'react';
import type { MarketItem } from '../types';
import { EmbedCode } from './EmbedCode';
import { Modal } from './Modal';

interface EmbedModalProps {
  item: MarketItem;
  onClose: () => void;
}

export const EmbedModal: React.FC<EmbedModalProps> = ({ item, onClose }) => (
  <Modal title="記事に埋め込む" onClose={onClose} wide>
    <p>コードを1つ貼るだけで、自動で更新される投票欄を置けます。無料で、商用の記事にも使えます。</p>
    <EmbedCode item={item} />
    <p className="ask-note">
      note や Zenn のように iframe を貼れないサービスでは、問いのページへのリンクをお使いください。
      <a href="/embed-guide">貼り方をくわしく見る</a>
    </p>
  </Modal>
);
