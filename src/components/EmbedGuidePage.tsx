import React, { useEffect, useState } from 'react';
import type { MarketItem } from '../types';
import { applySeoMetadata } from '../utils/seoHelper';
import { EmbedCode } from './EmbedCode';

const GUIDES: { name: string; steps: React.ReactNode[] }[] = [
  {
    name: 'WordPress（ブロックエディタ）',
    steps: [
      '記事編集画面で「＋」を押します。',
      <>ブロック検索で<strong>「カスタムHTML」</strong>を選びます。</>,
      '貼る場所を「WordPress」にしたコードをコピーして貼ります。',
      'プレビューで表示を確かめて、記事を公開します。',
    ],
  },
  {
    name: 'はてなブログ、ライブドアブログ',
    steps: [
      <>編集モードを<strong>「HTML編集」</strong>（または Markdown 編集）に切り替えます。</>,
      '入れたい位置に、貼る場所を「HTML」にしたコードをそのまま貼ります。',
      '「プレビュー」で表示を確かめます。',
    ],
  },
  {
    name: '自社のサイト、Jamstack',
    steps: [
      'テンプレートや記事本文の好きな場所に iframe のコードを入れます。',
      '横幅は親の要素に合わせて変わります（最大720px）。',
      'CSS や JavaScript の読み込みは要りません。',
    ],
  },
  {
    name: 'note、Substack',
    steps: [
      'iframe を貼れないので、問いのページの URL（https://mirairadar.com/market/…）を記事に貼ります。',
      'リンクのカードが自動で表示されます。',
    ],
  },
];

export const EmbedGuidePage: React.FC<{ events: MarketItem[] }> = ({ events }) => {
  const [selectedId, setSelectedId] = useState('');
  const selected = events.find(e => e.id === selectedId) || events[0];

  useEffect(() => {
    applySeoMetadata({
      title: 'メディア・ブログ向け 埋め込みウィジェット無償配給ガイド ｜ 未来レーダー',
      description: 'メディア・ブログ向け無料リアルタイム世論ウィジェット。1行のHTMLでPolymarket世界確率と日本世論のインタラクティブチャートを設置可能。',
      canonicalUrl: 'https://mirairadar.com/embed-guide',
      ogType: 'article',
    });
  }, []);

  return (
    <>
      <header className="page-head sky">
        <h1>あなたの記事に、<br />投票欄を。</h1>
        <p>コードを1つ貼るだけで、世界の予想（Polymarket）と日本のみんなの予想が並ぶ投票欄を、記事の中に置けます。無料です。</p>
      </header>

      <section className="band">
        <h2>選んで、コピーする</h2>
        {selected ? (
          <>
            <label className="field">
              <span>埋め込む問い</span>
              <select value={selected.id} onChange={e => setSelectedId(e.target.value)}>
                {events.map(ev => <option key={ev.id} value={ev.id}>{ev.titleJa || ev.title}</option>)}
              </select>
            </label>
            <EmbedCode key={selected.id} item={selected} />
          </>
        ) : <p role="status">問いを読み込み中…</p>}
      </section>

      <section className="band pink">
        <h2>記事に置くと、<br />できること</h2>
        <div className="columns three">
          <div><h3>古くならない</h3><p>読者が記事を開くたびに、最新の確率と票数が表示されます。数か月前の記事でも、数字はいまのものです。</p></div>
          <div><h3>その場で投票できる</h3><p>読者は記事を読みながら、YES か NO を選べます。登録は要りません。</p></div>
          <div><h3>商用の記事にも使える</h3><p>無料で、事前の申請も不要です。投票に金銭や換金できるものは賭けていません。</p></div>
        </div>
      </section>

      <section className="band">
        <h2>貼り方</h2>
        <div className="columns">
          {GUIDES.map(guide => (
            <div key={guide.name}>
              <h3>{guide.name}</h3>
              <ol>{guide.steps.map((step, i) => <li key={i}>{step}</li>)}</ol>
            </div>
          ))}
        </div>
      </section>

      <section className="band yellow">
        <div className="prose">
          <h2>ご利用条件</h2>
          <ul>
            <li><strong>無償・商用利用</strong>：個人ブログ、法人メディア、商業ニュースサイトを問わず、完全無料で自由にご利用いただけます。事前申請も不要です。</li>
            <li><strong>クレジットの保持</strong>：ウィジェット下部の「未来レーダー」へのリンクを隠さずに、そのままご掲載ください。</li>
            <li><strong>非改変・法令遵守</strong>：賭博や違法コンテンツ、誹謗中傷を主な目的とするサイトへの埋め込みは固くお断りいたします。</li>
          </ul>
        </div>
      </section>
    </>
  );
};
