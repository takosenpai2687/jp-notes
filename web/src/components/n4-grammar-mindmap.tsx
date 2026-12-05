"use client";

import { useMemo, useRef, useState } from "react";
import type { MouseEvent as ReactMouseEvent } from "react";
import {
  BookOpen, ChevronRight, ChevronsDownUp, ChevronsUpDown,
  Minus, Plus, RotateCcw, Search, Sparkles, X,
} from "lucide-react";
import type { NoteSummary } from "@/lib/models";
import { NoteLink } from "./note-link";

type BranchTheme = "verb" | "particle" | "bridge" | "keigo";

interface MindMapNode {
  id: string;
  label: string;
  sublabel?: string;
  theme?: BranchTheme;
  noteFilename?: string;
  children?: MindMapNode[];
}

const BRANCH_META: Record<BranchTheme, { label: string; desc: string }> = {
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

function countLeaves(node: MindMapNode): number {
  if (!node.children?.length) return 1;
  return node.children.reduce((sum, child) => sum + countLeaves(child), 0);
}

function collectIds(node: MindMapNode, maxDepth: number, depth = 0, out: Set<string> = new Set()): Set<string> {
  if (node.children?.length && depth >= maxDepth) {
    out.add(node.id);
  }
  if (node.children) {
    for (const child of node.children) collectIds(child, maxDepth, depth + 1, out);
  }
  return out;
}

function subtreeMatches(node: MindMapNode, query: string): boolean {
  if (node.label.toLowerCase().includes(query)) return true;
  return Boolean(node.children?.some((child) => subtreeMatches(child, query)));
}

const OVERVIEW_COLLAPSED = collectIds(N4_MINDMAP_DATA, 3);

export function N4GrammarMindMap({ notes }: { notes: NoteSummary[] }) {
  const [activeBranch, setActiveBranch] = useState<BranchTheme | "all">("all");
  const [query, setQuery] = useState("");
  const [collapsed, setCollapsed] = useState<Set<string>>(() => new Set());
  const [zoom, setZoom] = useState(85);
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<{ active: boolean; startX: number; scrollLeft: number }>({
    active: false,
    startX: 0,
    scrollLeft: 0,
  });
  const [dragging, setDragging] = useState(false);

  function handleCanvasMouseDown(e: ReactMouseEvent<HTMLDivElement>) {
    if ((e.target as HTMLElement).closest("button, a, input")) return;
    const vp = viewportRef.current;
    if (!vp) return;
    dragRef.current = { active: true, startX: e.clientX, scrollLeft: vp.scrollLeft };
    setDragging(true);
  }

  function handleCanvasMouseMove(e: ReactMouseEvent<HTMLDivElement>) {
    if (!dragRef.current.active || !viewportRef.current) return;
    viewportRef.current.scrollLeft = dragRef.current.scrollLeft - (e.clientX - dragRef.current.startX);
  }

  function handleCanvasMouseUp() {
    if (!dragRef.current.active) return;
    dragRef.current.active = false;
    setDragging(false);
  }

  const noteIdByFilename = useMemo(() => {
    const map = new Map<string, string>();
    for (const item of notes) {
      if (item.level === "N4") {
        map.set(item.filename.normalize("NFC"), item.id);
      }
    }
    return map;
  }, [notes]);

  const trimmedQuery = query.trim().toLowerCase();

  const visibleBranches = useMemo(() => {
    const all = N4_MINDMAP_DATA.children ?? [];
    const byTheme = activeBranch === "all" ? all : all.filter((branch) => branch.theme === activeBranch);
    if (!trimmedQuery) return byTheme;
    return byTheme.filter((branch) => subtreeMatches(branch, trimmedQuery));
  }, [activeBranch, trimmedQuery]);

  const totalLeafCount = useMemo(() => countLeaves(N4_MINDMAP_DATA), []);

  function toggleNode(id: string) {
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function expandAll() {
    setCollapsed(new Set());
  }

  function collapseToOverview() {
    setCollapsed(new Set(OVERVIEW_COLLAPSED));
  }

  function renderBranch(node: MindMapNode, theme: BranchTheme, depth: number) {
    const hasChildren = Boolean(node.children?.length);
    const isDirectMatch = Boolean(trimmedQuery && node.label.toLowerCase().includes(trimmedQuery));
    const isSubtreeMatch = !trimmedQuery || subtreeMatches(node, trimmedQuery);
    const isCollapsed = !trimmedQuery && collapsed.has(node.id);
    const linkedNoteId = node.noteFilename ? noteIdByFilename.get(node.noteFilename.normalize("NFC")) : undefined;

    if (trimmedQuery && !isSubtreeMatch) return null;

    return (
      <li key={node.id} className={`mm-item mm-depth-${Math.min(depth, 5)}`}>
        <div className="mm-row">
          <div className={`mm-node mm-theme-${theme} mm-level-${Math.min(depth, 5)}${isDirectMatch ? " is-match" : ""}`}>
            {hasChildren ? (
              <button
                type="button"
                className="mm-node-toggle"
                onClick={() => toggleNode(node.id)}
                aria-expanded={!isCollapsed}
                title={isCollapsed ? "点击展开分支" : "点击收起分支"}
              >
                <span className="mm-node-label" lang="ja">{node.label}</span>
                <span className={`mm-chevron${isCollapsed ? "" : " is-open"}`} aria-hidden="true">
                  <ChevronRight size={13} />
                </span>
                {isCollapsed && <span className="mm-count">+{countLeaves(node)}</span>}
              </button>
            ) : (
              <span className="mm-node-label mm-leaf-label" lang="ja">{node.label}</span>
            )}
            {linkedNoteId && (
              <NoteLink
                noteId={linkedNoteId}
                level="N4"
                className="mm-note-jump"
                aria-label={`前往笔记：${node.label}`}
              >
                <span title={`前往笔记：${node.label}`} style={{ display: "inline-flex" }}>
                  <BookOpen size={12} />
                </span>
              </NoteLink>
            )}
          </div>

          {hasChildren && !isCollapsed && (
            <ul className={`mm-children mm-theme-${theme}`}>
              {node.children!.map((child) => renderBranch(child, theme, depth + 1))}
            </ul>
          )}
        </div>
      </li>
    );
  }

  return (
    <section className="mm-shell" aria-label="N4 语法全景思维导图">
      <div className="mm-intro">
        <div className="mm-intro-copy">
          <span className="mm-badge"><Sparkles size={13} /> 交互式全景导图 · {totalLeafCount} 个知识点</span>
          <p>点击任意节点可展开或收起规则细节；带 <BookOpen size={12} className="mm-inline-icon" /> 图标的知识点可直接跳转对应 N4 课程笔记。</p>
        </div>
      </div>

      <div className="mm-toolbar">
        <div className="mm-filters" role="tablist" aria-label="按语法板块筛选">
          <button
            type="button"
            role="tab"
            aria-selected={activeBranch === "all"}
            className={`mm-filter-pill${activeBranch === "all" ? " is-active" : ""}`}
            onClick={() => setActiveBranch("all")}
          >
            全部板块
          </button>
          {(Object.keys(BRANCH_META) as BranchTheme[]).map((theme) => (
            <button
              key={theme}
              type="button"
              role="tab"
              aria-selected={activeBranch === theme}
              className={`mm-filter-pill mm-pill-${theme}${activeBranch === theme ? " is-active" : ""}`}
              onClick={() => setActiveBranch(theme)}
            >
              <i className={`mm-dot mm-dot-${theme}`} aria-hidden="true" />
              {BRANCH_META[theme].label}
            </button>
          ))}
        </div>

        <div className="mm-controls">
          <label className="mm-search">
            <Search size={14} aria-hidden="true" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="搜索语法、变形规则…"
              aria-label="搜索语法或变形规则"
            />
            {query && (
              <button type="button" className="mm-search-clear" onClick={() => setQuery("")} aria-label="清空搜索">
                <X size={13} />
              </button>
            )}
          </label>

          <div className="mm-action-group">
            <button type="button" className="mm-tool-btn" onClick={expandAll} title="展开全部节点">
              <ChevronsUpDown size={14} /> 全部展开
            </button>
            <button type="button" className="mm-tool-btn" onClick={collapseToOverview} title="收起变形规则细节，仅看主干">
              <ChevronsDownUp size={14} /> 仅看主干
            </button>
          </div>

          <div className="mm-zoom-group" aria-label="缩放导图">
            <button
              type="button"
              className="mm-icon-btn"
              onClick={() => setZoom((z) => Math.max(55, z - 10))}
              disabled={zoom <= 55}
              aria-label="缩小导图"
              title="缩小"
            >
              <Minus size={13} />
            </button>
            <button
              type="button"
              className="mm-zoom-readout"
              onClick={() => setZoom(85)}
              title="重置缩放"
            >
              {zoom === 85 ? "85%" : <>{zoom}% <RotateCcw size={10} /></>}
            </button>
            <button
              type="button"
              className="mm-icon-btn"
              onClick={() => setZoom((z) => Math.min(130, z + 10))}
              disabled={zoom >= 130}
              aria-label="放大导图"
              title="放大"
            >
              <Plus size={13} />
            </button>
          </div>
        </div>
      </div>

      <div
        ref={viewportRef}
        className={`mm-canvas-viewport${dragging ? " is-dragging" : ""}`}
        tabIndex={0}
        role="region"
        aria-label="思维导图画布"
        onMouseDown={handleCanvasMouseDown}
        onMouseMove={handleCanvasMouseMove}
        onMouseUp={handleCanvasMouseUp}
        onMouseLeave={handleCanvasMouseUp}
      >
        {visibleBranches.length === 0 ? (
          <div className="mm-empty">
            <p>没有找到包含「{query}」的 N4 语法节点。</p>
            <button type="button" className="mm-tool-btn" onClick={() => { setQuery(""); setActiveBranch("all"); }}>
              重置筛选
            </button>
          </div>
        ) : (
          <div
            className="mm-canvas"
            style={{ fontSize: `${zoom}%` }}
          >
            <div className="mm-root-wrap">
              <div className="mm-root-node">
                <strong>N4 语法</strong>
                <span>JLPT · 4 大板块</span>
              </div>
              <ul className="mm-branches">
                {visibleBranches.map((branch) => renderBranch(branch, branch.theme ?? "verb", 1))}
              </ul>
            </div>
          </div>
        )}
      </div>

      <div className="mm-legend">
        {(Object.keys(BRANCH_META) as BranchTheme[]).map((theme) => (
          <button
            key={theme}
            type="button"
            className={`mm-legend-card mm-legend-${theme}${activeBranch === theme ? " is-active" : ""}`}
            onClick={() => setActiveBranch((prev) => (prev === theme ? "all" : theme))}
          >
            <strong><i className={`mm-dot mm-dot-${theme}`} aria-hidden="true" /> {BRANCH_META[theme].label}</strong>
            <span>{BRANCH_META[theme].desc}</span>
          </button>
        ))}
      </div>
    </section>
  );
}
