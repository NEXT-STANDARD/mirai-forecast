import React, { useEffect, useId, useRef } from 'react';
import { X } from 'lucide-react';

interface ModalProps {
  title: string;
  onClose: () => void;
  /** 表やコードなど、横幅の要る中身のとき */
  wide?: boolean;
  children: React.ReactNode;
}

/** 小窓の枠。背面の操作止めと Esc はブラウザの dialog に任せる */
export const Modal: React.FC<ModalProps> = ({ title, onClose, wide, children }) => {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
    // 閉じると要素ごと消えるので、元の場所へは自分で戻す
    return () => opener?.focus();
  }, []);

  return (
    <dialog
      ref={dialogRef}
      className={`ask ${wide ? 'wide' : ''}`}
      aria-labelledby={titleId}
      onClose={onClose}
      onClick={e => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className="ask-body">
        <div className="ask-top">
          <h2 id={titleId}>{title}</h2>
          <button className="ask-close" aria-label="閉じる" onClick={onClose}><X size={22} strokeWidth={3} /></button>
        </div>
        {children}
      </div>
    </dialog>
  );
};
