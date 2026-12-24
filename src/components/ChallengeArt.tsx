import React from 'react';
import artData from '../content/challengeArt.json';

export interface ArtSpec {
  /** 絵に何が描いてあるか（読み上げ用） */
  label: string;
  /** その問いを出すときの地の色 */
  field: string;
  /** トップの絵の位置 [左%, 上%, 幅%]。desk は横長、phone は縦長の画面 */
  desk: number[];
  phone: number[];
  tilt: number;
  /** viewBox 0 0 200 200 の中身。予想カード(canvas)と共有画像の生成でも同じものを使う */
  svg: string;
}

export const CHALLENGE_ART = artData as Record<string, ArtSpec>;

/** 「ナ・リーグ」のような語が、中黒のところで行をまたがないようにする */
export const keepTogether = (text: string): string => text.replaceAll('・', '\u2060・\u2060');

/** 設問の絵。中身はリポジトリ内の固定データだけで、外から来た文字列は通らない */
export const ChallengeArt: React.FC<{ id: string; className?: string }> = ({ id, className }) => {
  const art = CHALLENGE_ART[id];
  if (!art) return null;
  return (
    <svg
      viewBox="0 0 200 200"
      className={className}
      aria-hidden="true"
      dangerouslySetInnerHTML={{ __html: art.svg }}
    />
  );
};
