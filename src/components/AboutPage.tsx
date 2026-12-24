import React, { useEffect } from 'react';
import { applySeoMetadata } from '../utils/seoHelper';
import { postOnX } from '../utils/postOnX';

const COMPANY: [string, string][] = [
  ['サービス名称', '未来レーダー（Mirai Radar）'],
  ['運営会社', 'ＤＥＬＩＣＩＯＵＳ株式会社'],
  ['代表者', '代表取締役　大山　圭太'],
  ['開発・分析統括', '霧島フェニックス（Phoenix Kirishima）'],
  ['本社所在地', '〒104-0061 東京都中央区銀座１丁目１５番４号ヒューリック銀座一丁目昭和通りビル７階'],
  ['電気通信事業届出', '届出番号 Ａ－０８－２４２３７（総務省 関東総合通信局）'],
  ['サービスURL', 'https://mirairadar.com'],
  ['運営形態', 'Web3×集合知 非胴元型インテリジェンス・メディア（パブリック・グッズ構想）'],
  ['金銭のやり取り', 'ありません。投票は無料で、金銭・換金できるポイント等は賭けていません。'],
];

export const AboutPage: React.FC<{ onOpenPropose: () => void }> = ({ onOpenPropose }) => {
  useEffect(() => {
    applySeoMetadata({
      title: '未来レーダーについて ｜ 世界の集合知 × 日本の世論インテリジェンス・メディア',
      description: '未来レーダーは、世界の予測市場（Polymarket）の確率と日本の世論を並べて見せる無料のメディアです。考え方、問いの選び方、運営会社をまとめています。',
      canonicalUrl: 'https://mirairadar.com/about',
    });
  }, []);

  return (
    <>
      <header className="page-head pink">
        <h1>世界のお金と、<br />日本の直感を並べる。</h1>
        <p>未来レーダーは、世界の予測市場（Polymarket）の確率と、日本のみんなの投票を照らし合わせて、未来の分からなさを見えるようにするメディアです。</p>
      </header>

      <section className="band">
        <div className="prose">
          <h2>なぜ、未来を予想するのか</h2>
          <p>
            ニュースの解説や選挙・経済の展望は、コメンテーターの主観や、そのときの感情に左右されがちです。
            一方、世界中のお金が投じられる予測市場（Polymarket など）では、客観的な「確率」が24時間365日つくられています。
          </p>
          <p>
            未来レーダーは、その<strong>「世界のリアルマネーがはじき出す確率」</strong>と<strong>「日本の人が直感で捉える世論」</strong>を並べ、
            間にあるズレを記録して公開するために生まれました。
          </p>
        </div>
      </section>

      <section className="band blue">
        <h2>賭けの場ではなく、<br />気象台です</h2>
        <p className="lead">
          気象台は天気を操作せず、雨に金を賭けさせることもなく、観測したことを正確に届けます。
          未来レーダーも同じように、世界の予測と日本の世論を中立に記録する観測所です。
        </p>
        <div className="columns three">
          <div><h3>参加費は0円</h3><p>登録も課金も要りません。金銭の賭け、ポイントの換金、手数料は一切ありません。</p></div>
          <div><h3>胴元がいない</h3><p>運営者は結果に利害を持たず、確率や世論を動かしません。</p></div>
          <div><h3>判定しない</h3><p>世界の市場の結果は Polymarket が確定し、当サイトはそれを記録するだけです。国内独自の問いの結果判定は行っていません。</p></div>
        </div>
      </section>

      <section className="band">
        <h2>問いの選び方</h2>
        <p className="lead">デマや誹謗中傷、主観的な陰謀論を載せないため、掲載する問いは次の3つを基準に選んでいます。</p>
        <div className="columns three">
          <div>
            <h3>結果を確かめられる</h3>
            <p>
              期日までに、公的な発表や記録（官報・公的統計・決算短信・主催者の公式発表など）で結果を確かめられる問いであること。「〇〇は良い人か？」のような主観的なテーマは採用しません。
              なお、国内独自の問いについて、判定に使う情報源を事前に URL で定めて結果を判定する運用は、まだ行っていません。
            </p>
          </div>
          <div>
            <h3>人を傷つけない</h3>
            <p>個人の名誉毀損、プライバシー侵害、犯罪や個人の生死に関わるゴシップは扱いません。政治・経済・先端技術・カルチャーの未来に限ります。</p>
          </div>
          <div>
            <h3>誘導しない</h3>
            <p>質問文に特定の主張や誘導的な形容詞を入れず、事実関係を短く中立に問います。</p>
          </div>
        </div>
        <div className="actions"><button className="pill" onClick={onOpenPropose}>問いを提案する</button></div>
      </section>

      <section className="band sky">
        <div className="prose">
          <h2>データは開いています</h2>
          <p>
            人だけでなく、生成AI（ChatGPT、Claude、Perplexity など）や研究者もデータを取得して分析できるように、WebMCP（Model Context Protocol）と JSON-LD の構造化データを用意しています。
          </p>
          <p><a href="/ai-connector">AIとつなぐ方法</a>　<a href="/developers">開発者向けの仕様</a></p>
        </div>
      </section>

      <section className="band">
        <h2>運営</h2>
        <dl className="facts">
          {COMPANY.map(([name, value]) => <div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}
        </dl>
        <div className="actions">
          <button className="pill line" onClick={() => postOnX('未来レーダー｜世界の予測市場（Polymarket）と日本のみんなの予想を並べて見られるサイト', 'https://mirairadar.com/')}>
            未来レーダーをXで紹介する
          </button>
        </div>
      </section>
    </>
  );
};
