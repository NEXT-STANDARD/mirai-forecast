import React, { useState } from 'react';
import type { MarketItem } from '../types';
import { CopyButton } from './CopyButton';

type Theme = 'dark' | 'light';
type Layout = 'card' | 'banner';
type Format = 'html' | 'wordpress';

// レイアウトごとの推奨サイズ。コードとプレビューで同じ値を使い、見たままを配る。
// card 270: 375px幅（スマホの記事本文）でタイトルが2行になると実高263pxになる実測に基づく。
//   従来の推奨250では下端13pxが切れていた（配布済みの250は変えられないが、今後は切れない値を配る）
const HEIGHT: Record<Layout, number> = { card: 270, banner: 160 };
const MAX_WIDTH: Record<Layout, number> = { card: 600, banner: 720 };

interface ToggleProps<T extends string> {
  label: string;
  value: T;
  options: [NoInfer<T>, string][];
  onChange: (value: NoInfer<T>) => void;
}

const Toggle = <T extends string>({ label, value, options, onChange }: ToggleProps<T>) => (
  <div className="field" role="group" aria-label={label}>
    <span>{label}</span>
    <div className="kinds">
      {options.map(([id, name]) => (
        <button key={id} type="button" aria-pressed={value === id} onClick={() => onChange(id)}>{name}</button>
      ))}
    </div>
  </div>
);

/** 埋め込みの見た目を選んで、貼り付けるコードを受け取る。案内ページと問いのページで同じものを使う */
export const EmbedCode: React.FC<{ item: MarketItem }> = ({ item }) => {
  const [theme, setTheme] = useState<Theme>('dark');
  const [layout, setLayout] = useState<Layout>('card');
  const [format, setFormat] = useState<Format>('html');

  // 既定（ダーク・カード）はパラメータなし＝配布済みコードと同じ正規形を保つ
  const params = new URLSearchParams();
  if (theme === 'light') params.set('theme', 'light');
  if (layout === 'banner') params.set('layout', 'banner');
  const query = params.toString() ? `?${params.toString()}` : '';
  const path = `/embed/${item.slug || item.id}${query}`;

  const border = theme === 'light'
    ? 'border: 1px solid rgba(15, 23, 42, 0.15); border-radius: 12px;'
    : 'border: 1px solid rgba(56, 189, 248, 0.25); border-radius: 12px;';
  const shadow = theme === 'light'
    ? 'box-shadow: 0 2px 12px rgba(15, 23, 42, 0.08);'
    : 'box-shadow: 0 4px 20px rgba(0,0,0,0.4);';
  const title = (item.titleJa || item.title).replaceAll('"', '&quot;');
  const iframe = `<iframe src="https://mirairadar.com${path}" width="100%" height="${HEIGHT[layout]}" frameborder="0" style="${border} max-width: ${MAX_WIDTH[layout]}px; width: 100%; ${shadow}" title="${title} - 未来レーダー世論ウィジェット"></iframe>`;
  const code = format === 'wordpress' ? `<!-- wp:html -->\n${iframe}\n<!-- /wp:html -->` : iframe;

  return (
    <div className="embed-code">
      <div className="embed-options">
        <Toggle label="色" value={theme} onChange={setTheme} options={[['dark', 'ダーク'], ['light', 'ライト']]} />
        <Toggle label="形" value={layout} onChange={setLayout} options={[['card', 'カード'], ['banner', '横長']]} />
        <Toggle label="貼る場所" value={format} onChange={setFormat} options={[['html', 'HTML'], ['wordpress', 'WordPress']]} />
      </div>
      <iframe src={path} title="埋め込みの見本" height={HEIGHT[layout]} style={{ maxWidth: MAX_WIDTH[layout] }} />
      <pre className="code" tabIndex={0}>{code}</pre>
      <div className="actions"><CopyButton className="pill" text={code}>コードをコピー</CopyButton></div>
    </div>
  );
};
