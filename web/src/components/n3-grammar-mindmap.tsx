import type { NoteSummary } from "@/lib/models";
import { GrammarMindMap } from "./grammar-mindmap";
import type { GrammarMindMapConfig, MindMapNode } from "./grammar-mindmap";

const N3_THEMES: GrammarMindMapConfig["themes"] = {
  "n3-review": { label: "N4语法", desc: "补助动词 · 敬语体系 · 授受动词 · 延伸补充" },
  "n3-formal": { label: "形式体言", desc: "N3：こと・はず・とおり · N2：うえ・うち・わけ・つもり" },
  "n3-adverbial": { label: "副助词", desc: "ほど · まで · だけ · さえ · こそ · くらい…" },
  "n3-compound": { label: "复合词", desc: "～さ · ～ぶり · ～がる · ～ぎみ · ～がち…" },
  "n3-ending": { label: "放在结尾的", desc: "一方だ · てほしい · ようとする · おそれがある…" },
  "n3-middle": { label: "放在中间的", desc: "たびに · くせに · 最中に · て以来 · おかげで…" },
  "n3-similar": { label: "相似总结", desc: "する相关 · 言う相关 · に+动词+て" },
};

// Transcribed from notes/raw/n3/1. N3语法框架.pdf. Add `noteFilename` (level-relative path) to link a node to its note.
const N3_MINDMAP_DATA: MindMapNode = {
  id: "root",
  label: "N3 语法",
  children: [
    {
      id: "review",
      label: "N4语法",
      theme: "n3-review",
      children: [
        {
          id: "review-sub",
          label: "补助动词",
          children: [
            { id: "review-sub-teiru", label: "ている" },
            { id: "review-sub-tearu", label: "てある" },
            { id: "review-sub-teoku", label: "ておく" },
            { id: "review-sub-teshimau", label: "てしまう" },
            { id: "review-sub-temiru", label: "てみる" },
            { id: "review-sub-temiseru", label: "てみせる" },
            { id: "review-sub-teiku", label: "ていく・てくる" },
          ],
        },
        {
          id: "review-keigo",
          label: "敬语体系",
          children: [
            { id: "review-keigo-sonkei", label: "尊他语" },
            { id: "review-keigo-kenjou", label: "自谦语" },
            { id: "review-keigo-teichou", label: "郑重语" },
          ],
        },
        {
          id: "review-give",
          label: "授受动词",
          children: [
            { id: "review-give-ageru", label: "てあげる" },
            { id: "review-give-morau", label: "てもらう" },
            { id: "review-give-kureru", label: "てくれる" },
          ],
        },
        {
          id: "review-ext",
          label: "延伸补充",
          children: [
            { id: "review-ext-tara", label: "たら", children: [{ id: "review-ext-tara-3", label: "三个用法" }] },
            { id: "review-ext-nagara", label: "ながら", children: [{ id: "review-ext-nagara-2", label: "两个用法" }] },
            {
              id: "review-ext-tameni",
              label: "ために",
              children: [
                { id: "review-ext-tameni-2", label: "两个用法" },
                { id: "review-ext-tameni-youni", label: "ために・ように区别" },
              ],
            },
            {
              id: "review-ext-youni",
              label: "ように",
              children: [
                { id: "review-ext-youni-suru", label: "ようにする" },
                { id: "review-ext-youni-naru", label: "ようになる" },
              ],
            },
            { id: "review-ext-souda", label: "そうだ", children: [{ id: "review-ext-souda-nai", label: "そうにない" }] },
            { id: "review-ext-colloquial", label: "口语缩略形" },
          ],
        },
      ],
    },
    {
      id: "formal",
      label: "形式体言",
      theme: "n3-formal",
      children: [
        {
          id: "formal-n3",
          label: "N3",
          children: [
            { id: "formal-n3-koto", label: "こと" },
            { id: "formal-n3-hazu", label: "はず" },
            { id: "formal-n3-toori", label: "とおり" },
          ],
        },
        {
          id: "formal-n2",
          label: "N2",
          children: [
            { id: "formal-n2-ue", label: "うえ" },
            { id: "formal-n2-uchi", label: "うち" },
            { id: "formal-n2-wake", label: "わけ" },
            { id: "formal-n2-tsumori", label: "つもり" },
          ],
        },
      ],
    },
    {
      id: "adverbial",
      label: "副助词",
      theme: "n3-adverbial",
      children: [
        { id: "adverbial-hodo", label: "ほど" },
        { id: "adverbial-made", label: "まで" },
        { id: "adverbial-dake", label: "だけ" },
        { id: "adverbial-sae", label: "さえ" },
        { id: "adverbial-koso", label: "こそ" },
        { id: "adverbial-kurai", label: "くらい" },
        { id: "adverbial-bakarida", label: "ばかりだ" },
        { id: "adverbial-nanka", label: "なんか・なんて・など" },
      ],
    },
    {
      id: "compound",
      label: "复合词",
      theme: "n3-compound",
      children: [
        { id: "compound-sa", label: "～さ" },
        { id: "compound-buri", label: "～ぶり" },
        { id: "compound-ii", label: "～いい" },
        { id: "compound-garu", label: "～がる" },
        { id: "compound-gimi", label: "～ぎみ" },
        { id: "compound-gachi", label: "～がち" },
        { id: "compound-muki", label: "～向き・～向け" },
        { id: "compound-hajimeru", label: "～始める・～出す" },
        { id: "compound-yasui", label: "～やすい・にくい・がたい" },
      ],
    },
    {
      id: "ending",
      label: "放在结尾的",
      theme: "n3-ending",
      children: [
        { id: "ending-ippouda", label: "一方だ" },
        { id: "ending-tesumu", label: "て済む" },
        { id: "ending-tamae", label: "たまえ" },
        { id: "ending-tehoshii", label: "てほしい" },
        { id: "ending-ndatte", label: "んだって" },
        { id: "ending-njanai", label: "んじゃない" },
        { id: "ending-naikana", label: "ないかな" },
        { id: "ending-youtosuru", label: "ようとする" },
        { id: "ending-teyokatta", label: "てよかった" },
        { id: "ending-dewanaika", label: "ではないか" },
        { id: "ending-osore", label: "おそれがある" },
        { id: "ending-temohajimaranai", label: "ても始まらない" },
        { id: "ending-tewairarenai", label: "てはいられない" },
      ],
    },
    {
      id: "middle",
      label: "放在中间的",
      theme: "n3-middle",
      children: [
        { id: "middle-tabini", label: "たびに" },
        { id: "middle-kuseni", label: "くせに" },
        { id: "middle-sueni", label: "すえに" },
        { id: "middle-saichuuni", label: "最中に" },
        { id: "middle-kawarini", label: "代わりに" },
        { id: "middle-aida", label: "間・間に" },
        { id: "middle-modode", label: "もどで" },
        { id: "middle-teirai", label: "て以来" },
        { id: "middle-tehajimete", label: "てはじめて" },
        { id: "middle-chuushinni", label: "を中心に" },
        { id: "middle-komete", label: "を込めて" },
        { id: "middle-hajimetoshite", label: "をはじめとして" },
        { id: "middle-nishiro", label: "にしろにしろ" },
        { id: "middle-okini", label: "おきに・ごとに" },
        { id: "middle-ijouwa", label: "以上は・からには" },
        { id: "middle-okagede", label: "おかげで・せいで" },
      ],
    },
    {
      id: "similar",
      label: "相似总结",
      theme: "n3-similar",
      children: [
        {
          id: "similar-suru",
          label: "する相关",
          children: [
            { id: "similar-suru-wo", label: "をする" },
            { id: "similar-suru-ga", label: "がする" },
            { id: "similar-suru-ni", label: "にする" },
            { id: "similar-suru-to", label: "とする" },
          ],
        },
        {
          id: "similar-iu",
          label: "言う相关",
          children: [
            { id: "similar-iu-toieba", label: "といえば" },
            { id: "similar-iu-toiunowa", label: "というのは" },
            { id: "similar-iu-toittemo", label: "といっても" },
            { id: "similar-iu-toiukotoda", label: "ということだ" },
            { id: "similar-iu-toiuhodo", label: "というほどではない" },
          ],
        },
        {
          id: "similar-nite",
          label: "に+动词+て",
          children: [
            { id: "similar-nite-oite", label: "において" },
            { id: "similar-nite-kurabete", label: "に比べて" },
            { id: "similar-nite-yotte", label: "によって" },
            { id: "similar-nite-kawatte", label: "にかわって" },
            { id: "similar-nite-kakete", label: "にかけて" },
            { id: "similar-nite-tsuite", label: "について・に関して" },
            { id: "similar-nite-taishite", label: "に対して・にとって" },
          ],
        },
      ],
    },
  ],
};

const N3_MINDMAP: GrammarMindMapConfig = {
  level: "N3",
  name: "N3 语法",
  rootCaption: "承上启下 · 7 大板块",
  searchPlaceholder: "搜索语法、句型…",
  overviewDepth: 2,
  themes: N3_THEMES,
  data: N3_MINDMAP_DATA,
};

export function N3GrammarMindMap({ notes }: { notes: NoteSummary[] }) {
  return <GrammarMindMap config={N3_MINDMAP} notes={notes} />;
}
