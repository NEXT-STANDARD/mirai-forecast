import React from 'react';
import { Modal } from './Modal';

interface OnboardingModalProps {
  onClose: () => void;
  onStart: () => void;
}

export const OnboardingModal: React.FC<OnboardingModalProps> = ({ onClose, onStart }) => (
  <Modal title="使い方" onClose={onClose}>
    <ol className="steps">
      <li><h3>問いを選ぶ</h3><p>世界最大の予測市場 Polymarket の確率を、日本語で見られます。</p></li>
      <li><h3>YESかNOで答える</h3><p>登録もログインも要りません。無料で、お金は賭けません。国内の選挙の当落は扱いません。</p></li>
      <li><h3>みんなの予想と比べる</h3><p>答えると、日本のみんなの予想が見られます。結果が出たら「自分の予想」で的中を確かめられます。</p></li>
    </ol>
    <button className="pill" onClick={onStart}>問いを見に行く</button>
  </Modal>
);
