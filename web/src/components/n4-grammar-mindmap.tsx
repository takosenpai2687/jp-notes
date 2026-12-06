"use client";

import type { NoteSummary } from "@/lib/models";
import { GrammarMindMap } from "./grammar-mindmap";
import type { GrammarMindMapConfig, MindMapNode } from "./grammar-mindmap";

const N4_THEMES: GrammarMindMapConfig["themes"] = {
  verb: { label: "动词", desc: "助动词 · 自他 · 补助 · 授受 · 变形 · 态" },
  particle: { label: "助词", desc: "接续助词 · 副助词" },
  bridge: { label: "衔接中级", desc: "名词修饰句节 · 形式体言" },
  keigo: { label: "敬语体系", desc: "尊他语 · 自谦语 · 郑重语" },
};
const N4_MINDMAP_DATA: MindMapNode = {
  id: "root",
  label: "N4 语法",
  children: [
    {
      id: "verb",
      label: "动词",
      theme: "verb",
      children: [
        {
          id: "verb-aux",
          label: "助动词",
          noteFilename: "5.四个助动词总结.md",
          children: [
            { id: "verb-aux-youda", label: "ようだ", noteFilename: "1.ようだ.md" },
            { id: "verb-aux-mitaida", label: "みたいだ", noteFilename: "2.みたいだ.md" },
            { id: "verb-aux-souda", label: "そうだ", noteFilename: "3.そうだ.md" },
            { id: "verb-aux-rashii", label: "らしい", noteFilename: "4.らしい.md" },
          ],
        },
        {
          id: "verb-trans",
          label: "自他动词",
          noteFilename: "6.自他动词.md",
          children: [
            { id: "verb-trans-def", label: "定义" },
            { id: "verb-trans-dist", label: "自他动词分辨" },
            { id: "verb-trans-common", label: "常见自他动词" },
          ],
        },
        {
          id: "verb-sub",
          label: "补助动词",
          noteFilename: "7.补助动词概述.md",
          children: [
            { id: "verb-sub-teiru", label: "ている", noteFilename: "8.ている.md" },
            { id: "verb-sub-tearu", label: "てある", noteFilename: "9.てある.md" },
            { id: "verb-sub-temiru", label: "てみる", noteFilename: "12.てみる.md" },
            { id: "verb-sub-teoku", label: "ておく", noteFilename: "10.ておく.md" },
            { id: "verb-sub-teshimau", label: "てしまう", noteFilename: "11.てしまう.md" },
            { id: "verb-sub-tekuru", label: "てくる・ていく", noteFilename: "14.ていく＋てくる.md" },
          ],
        },
        {
          id: "verb-give",
          label: "授受动词",
          noteFilename: "15.授受动词.md",
          children: [
            { id: "verb-give-ageru", label: "やる・あげる・さしあげる" },
            { id: "verb-give-morau", label: "もらう・いただく" },
            { id: "verb-give-kureru", label: "くれる・くださる" },
          ],
        },
        {
          id: "verb-conj",
          label: "动词变形",
          noteFilename: "28.动词变形总结.md",
          children: [
            {
              id: "verb-conj-vol",
              label: "意向形",
              noteFilename: "20.动词意向形.md",
              children: [
                {
                  id: "verb-conj-vol-meaning",
                  label: "意义",
                  children: [
                    { id: "verb-conj-vol-m1", label: "表示意志" },
                    { id: "verb-conj-vol-m2", label: "表示提议" },
                  ],
                },
                {
                  id: "verb-conj-vol-rule",
                  label: "规则",
                  children: [
                    { id: "verb-conj-vol-r1", label: "一类：う→お＋う" },
                    { id: "verb-conj-vol-r2", label: "二类：去る＋よう" },
                    { id: "verb-conj-vol-r3", label: "する→しよう；来る→こよう" },
                  ],
                },
                {
                  id: "verb-conj-vol-pat",
                  label: "相关句型",
                  children: [
                    { id: "verb-conj-vol-p1", label: "ようと思う" },
                    { id: "verb-conj-vol-p2", label: "つもり" },
                  ],
                },
              ],
            },
            {
              id: "verb-conj-imp",
              label: "命令形",
              noteFilename: "21.动词命令形.md",
              children: [
                {
                  id: "verb-conj-imp-meaning",
                  label: "意义",
                  children: [{ id: "verb-conj-imp-m1", label: "表示命令" }],
                },
                {
                  id: "verb-conj-imp-rule",
                  label: "规则",
                  children: [
                    { id: "verb-conj-imp-r1", label: "一类：う→え" },
                    { id: "verb-conj-imp-r2", label: "二类：去る＋ろ" },
                    { id: "verb-conj-imp-r3", label: "三类：する→しろ；来る→こい" },
                  ],
                },
                {
                  id: "verb-conj-imp-pat",
                  label: "相关句型",
                  children: [
                    { id: "verb-conj-imp-p1", label: "禁止形" },
                    { id: "verb-conj-imp-p2", label: "否定版命令形" },
                    { id: "verb-conj-imp-p3", label: "女性版命令形" },
                    { id: "verb-conj-imp-p4", label: "柔和版命令形" },
                  ],
                },
              ],
            },
            {
              id: "verb-conj-cond",
              label: "假定形",
              noteFilename: "22.ば形.md",
              children: [
                {
                  id: "verb-conj-cond-meaning",
                  label: "意义",
                  children: [{ id: "verb-conj-cond-m1", label: "表示假定" }],
                },
                {
                  id: "verb-conj-cond-rule",
                  label: "规则",
                  children: [
                    { id: "verb-conj-cond-r1", label: "一类：う→え＋ば" },
                    { id: "verb-conj-cond-r2", label: "二类：去る＋れば" },
                    { id: "verb-conj-cond-r3", label: "三类：する→すれば；来る→くれば" },
                  ],
                },
                {
                  id: "verb-conj-cond-pat",
                  label: "相关句型",
                  children: [
                    { id: "verb-conj-cond-p1", label: "も〜ば〜も" },
                    { id: "verb-conj-cond-p2", label: "〜ば〜ほど" },
                    { id: "verb-conj-cond-p3", label: "〜さえ〜ば" },
                  ],
                },
              ],
            },
          ],
        },
        {
          id: "verb-voice",
          label: "动词的态",
          noteFilename: "28.动词变形总结.md",
          children: [
            {
              id: "verb-voice-pot",
              label: "可能态",
              noteFilename: "24.动词可能态.md",
              children: [
                {
                  id: "verb-voice-pot-meaning",
                  label: "意义",
                  children: [
                    { id: "verb-voice-pot-m1", label: "表示能力" },
                    { id: "verb-voice-pot-m2", label: "表示可能性" },
                    { id: "verb-voice-pot-m3", label: "表示许可" },
                  ],
                },
                {
                  id: "verb-voice-pot-rule",
                  label: "动词变形",
                  children: [
                    { id: "verb-voice-pot-r1", label: "一类：う→え＋る" },
                    { id: "verb-voice-pot-r2", label: "二类：去る＋られる" },
                    { id: "verb-voice-pot-r3", label: "する→できる；来る→こられる" },
                  ],
                },
                {
                  id: "verb-voice-pot-pat",
                  label: "句型变化",
                  children: [{ id: "verb-voice-pot-p1", label: "を→が" }],
                },
              ],
            },
            {
              id: "verb-voice-pass",
              label: "被动态",
              noteFilename: "25.动词被动形.md",
              children: [
                {
                  id: "verb-voice-pass-meaning",
                  label: "意义",
                  children: [{ id: "verb-voice-pass-m1", label: "表示被动" }],
                },
                {
                  id: "verb-voice-pass-rule",
                  label: "动词变形",
                  children: [
                    { id: "verb-voice-pass-r1", label: "一类：う→あ＋れる" },
                    { id: "verb-voice-pass-r2", label: "二类：去る＋られる" },
                    { id: "verb-voice-pass-r3", label: "三类：する→される；来る→こられる" },
                  ],
                },
                {
                  id: "verb-voice-pass-pat",
                  label: "句型变化",
                  children: [
                    { id: "verb-voice-pass-p1", label: "二项动词被动句" },
                    { id: "verb-voice-pass-p2", label: "三项动词被动句" },
                    { id: "verb-voice-pass-p3", label: "所属关系被动句" },
                    { id: "verb-voice-pass-p4", label: "非特定对象被动句" },
                    { id: "verb-voice-pass-p5", label: "受害者被动句" },
                  ],
                },
              ],
            },
            {
              id: "verb-voice-caus",
              label: "使役态",
              noteFilename: "26.使役态.md",
              children: [
                {
                  id: "verb-voice-caus-meaning",
                  label: "意义",
                  children: [
                    { id: "verb-voice-caus-m1", label: "表示强制" },
                    { id: "verb-voice-caus-m2", label: "表示放任" },
                    { id: "verb-voice-caus-m3", label: "表示诱发" },
                  ],
                },
                {
                  id: "verb-voice-caus-rule",
                  label: "动词变形",
                  children: [
                    { id: "verb-voice-caus-r1", label: "一类：う→あ＋せる" },
                    { id: "verb-voice-caus-r2", label: "二类：去る＋させる" },
                    { id: "verb-voice-caus-r3", label: "三类：する→させる；来る→こさせる" },
                  ],
                },
                {
                  id: "verb-voice-caus-pat",
                  label: "句型变化",
                  children: [
                    { id: "verb-voice-caus-p1", label: "自动词使役" },
                    { id: "verb-voice-caus-p2", label: "他动词使役" },
                  ],
                },
              ],
            },
            {
              id: "verb-voice-cp",
              label: "使役被动态",
              noteFilename: "27.使役被动态.md",
              children: [
                {
                  id: "verb-voice-cp-meaning",
                  label: "意义",
                  children: [{ id: "verb-voice-cp-m1", label: "表示被迫" }],
                },
                {
                  id: "verb-voice-cp-rule",
                  label: "动词变形",
                  children: [
                    { id: "verb-voice-cp-r1", label: "一类：う→あ＋される" },
                    { id: "verb-voice-cp-r2", label: "二类：去る＋させられる" },
                    { id: "verb-voice-cp-r3", label: "三类：する→させられる；来る→こさせられる" },
                  ],
                },
              ],
            },
          ],
        },
      ],
    },
    {
      id: "particle",
      label: "助词",
      theme: "particle",
      children: [
        {
          id: "particle-conj",
          label: "接续助词",
          children: [
            { id: "particle-shi", label: "し", noteFilename: "33.接续助词し.md" },
            { id: "particle-node", label: "ので", noteFilename: "34.接续助词ので.md" },
            { id: "particle-noni", label: "のに", noteFilename: "35.接续助词のに.md" },
          ],
        },
        {
          id: "particle-adv",
          label: "副助词",
          children: [
            { id: "particle-shika", label: "しか", noteFilename: "29.副助词しか.md" },
            { id: "particle-toka", label: "とか", noteFilename: "30.副助词とか.md" },
            {
              id: "particle-made",
              label: "まで",
              noteFilename: "31.副助词まで.md",
              children: [{ id: "particle-madeni", label: "までに" }],
            },
            { id: "particle-bakari", label: "ばかり", noteFilename: "32.副助词ばかり.md" },
          ],
        },
      ],
    },
    {
      id: "bridge",
      label: "衔接中级",
      theme: "bridge",
      children: [
        {
          id: "bridge-mod",
          label: "名词修饰句节",
          children: [
            {
              id: "bridge-toki",
              label: "時",
              noteFilename: "39.とき.md",
              children: [
                { id: "bridge-toki-shita", label: "したとき" },
                { id: "bridge-toki-suru", label: "するとき" },
              ],
            },
          ],
        },
        {
          id: "bridge-formal",
          label: "形式体言",
          noteFilename: "40.形式体言.md",
          children: [
            { id: "bridge-formal-no", label: "の", noteFilename: "41.形式体言の.md" },
            { id: "bridge-formal-tame", label: "ため", noteFilename: "42.形式体言ため.md" },
            { id: "bridge-formal-mama", label: "まま", noteFilename: "43.形式体言まま.md" },
            { id: "bridge-formal-tokoro", label: "ところ", noteFilename: "44.形式体言ところ.md" },
          ],
        },
      ],
    },
    {
      id: "keigo",
      label: "敬语体系",
      theme: "keigo",
      children: [
        { id: "keigo-sonkei", label: "尊他语", noteFilename: "36.敬语①尊他语.md" },
        { id: "keigo-kenjou", label: "自谦语", noteFilename: "37.敬语②自谦语.md" },
        { id: "keigo-teinei", label: "郑重语", noteFilename: "38.敬语③郑重语.md" },
      ],
    },
  ],
};
const N4_MINDMAP: GrammarMindMapConfig = {
  level: "N4",
  name: "N4 语法",
  rootCaption: "JLPT · 4 大板块",
  searchPlaceholder: "搜索语法、变形规则…",
  overviewDepth: 3,
  themes: N4_THEMES,
  data: N4_MINDMAP_DATA,
};

export function N4GrammarMindMap({ notes }: { notes: NoteSummary[] }) {
  return <GrammarMindMap config={N4_MINDMAP} notes={notes} />;
}
