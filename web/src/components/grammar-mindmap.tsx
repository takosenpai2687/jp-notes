"use client";

import { useMemo, useRef, useState } from "react";
import type { MouseEvent as ReactMouseEvent } from "react";
import {
  BookOpen, ChevronRight, ChevronsDownUp, ChevronsUpDown,
  Minus, Plus, RotateCcw, Search, Sparkles, X,
} from "lucide-react";
import type { Level, NoteSummary } from "@/lib/models";
import { NoteLink } from "./note-link";

export interface MindMapNode {
  id: string;
  label: string;
  /** Set on first-level branches; must be a key of `GrammarMindMapConfig.themes`. */
  theme?: string;
  /** Level-relative note path (e.g. `22.ば形.md` or `3. 形式体言/1. こと.md`) to link the node to. */
  noteFilename?: string;
  children?: MindMapNode[];
}

export interface GrammarMindMapConfig {
  level: Level;
  /** Root node title, e.g. `N4 语法`. */
  name: string;
  rootCaption: string;
  searchPlaceholder: string;
  /** Depth from which "仅看主干" collapses branches. */
  overviewDepth: number;
  /** Branch themes in display order; each key needs matching `mm-theme-*`, `mm-pill-*` and `mm-dot-*` styles. */
  themes: Record<string, { label: string; desc: string }>;
  data: MindMapNode;
}

const DEFAULT_ZOOM = 85;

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

function hasLinkedNote(node: MindMapNode, noteIds: Map<string, string>): boolean {
  if (node.noteFilename && noteIds.has(node.noteFilename.normalize("NFC"))) return true;
  return Boolean(node.children?.some((child) => hasLinkedNote(child, noteIds)));
}

export function GrammarMindMap({ config, notes }: { config: GrammarMindMapConfig; notes: NoteSummary[] }) {
  const { level, name, data, themes } = config;
  const themeKeys = Object.keys(themes);
  const [activeBranch, setActiveBranch] = useState<string>("all");
  const [query, setQuery] = useState("");
  const [collapsed, setCollapsed] = useState<Set<string>>(() => new Set());
  const [zoom, setZoom] = useState(DEFAULT_ZOOM);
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
      if (item.level === level) {
        map.set(item.filename.normalize("NFC"), item.id);
      }
    }
    return map;
  }, [notes, level]);

  const trimmedQuery = query.trim().toLowerCase();

  const visibleBranches = useMemo(() => {
    const all = data.children ?? [];
    const byTheme = activeBranch === "all" ? all : all.filter((branch) => branch.theme === activeBranch);
    if (!trimmedQuery) return byTheme;
    return byTheme.filter((branch) => subtreeMatches(branch, trimmedQuery));
  }, [data, activeBranch, trimmedQuery]);

  // Reading order is left side top-to-bottom, then right side; split where both sides are closest in height.
  const [leftBranches, rightBranches] = useMemo(() => {
    if (visibleBranches.length < 2) return [[], visibleBranches];
    const sizes = visibleBranches.map(countLeaves);
    const total = sizes.reduce((sum, size) => sum + size, 0);
    let split = 1, best = Infinity, running = 0;
    for (let i = 0; i < sizes.length - 1; i++) {
      running += sizes[i];
      const diff = Math.abs(total - 2 * running);
      if (diff < best) { best = diff; split = i + 1; }
    }
    return [visibleBranches.slice(0, split), visibleBranches.slice(split)];
  }, [visibleBranches]);

  const totalLeafCount = useMemo(() => countLeaves(data), [data]);
  const linksAvailable = useMemo(() => hasLinkedNote(data, noteIdByFilename), [data, noteIdByFilename]);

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
    setCollapsed(collectIds(data, config.overviewDepth));
  }

  function renderBranch(node: MindMapNode, theme: string, depth: number) {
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
                level={level}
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
    <section className="mm-shell" aria-label={`${name}全景思维导图`}>
      <div className="mm-intro">
        <div className="mm-intro-copy">
          <span className="mm-badge"><Sparkles size={13} /> 交互式全景导图 · {totalLeafCount} 个知识点</span>
          {linksAvailable
            ? <p>点击任意节点可展开或收起规则细节；带 <BookOpen size={12} className="mm-inline-icon" /> 图标的知识点可直接跳转对应 {level} 课程笔记。</p>
            : <p>点击任意节点可展开或收起分支；对应的 {level} 课程笔记完成后，知识点旁会出现 <BookOpen size={12} className="mm-inline-icon" /> 跳转入口。</p>}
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
          {themeKeys.map((theme) => (
            <button
              key={theme}
              type="button"
              role="tab"
              aria-selected={activeBranch === theme}
              className={`mm-filter-pill mm-pill-${theme}${activeBranch === theme ? " is-active" : ""}`}
              onClick={() => setActiveBranch(theme)}
            >
              <i className={`mm-dot mm-dot-${theme}`} aria-hidden="true" />
              {themes[theme].label}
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
              placeholder={config.searchPlaceholder}
              aria-label="搜索导图中的语法知识点"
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
            <button type="button" className="mm-tool-btn" onClick={collapseToOverview} title="收起细节分支，仅看主干">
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
              onClick={() => setZoom(DEFAULT_ZOOM)}
              title="重置缩放"
            >
              {zoom === DEFAULT_ZOOM ? `${DEFAULT_ZOOM}%` : <>{zoom}% <RotateCcw size={10} /></>}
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
            <p>没有找到包含「{query}」的 {name}节点。</p>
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
              {leftBranches.length > 0 && (
                <ul className="mm-branches mm-branches-left">
                  {leftBranches.map((branch) => renderBranch(branch, branch.theme ?? themeKeys[0], 1))}
                </ul>
              )}
              <div className="mm-root-node">
                <strong>{name}</strong>
                <span>{config.rootCaption}</span>
              </div>
              <ul className="mm-branches">
                {rightBranches.map((branch) => renderBranch(branch, branch.theme ?? themeKeys[0], 1))}
              </ul>
            </div>
          </div>
        )}
      </div>

      <div className="mm-legend">
        {themeKeys.map((theme) => (
          <button
            key={theme}
            type="button"
            className={`mm-legend-card mm-legend-${theme}${activeBranch === theme ? " is-active" : ""}`}
            onClick={() => setActiveBranch((prev) => (prev === theme ? "all" : theme))}
          >
            <strong><i className={`mm-dot mm-dot-${theme}`} aria-hidden="true" /> {themes[theme].label}</strong>
            <span>{themes[theme].desc}</span>
          </button>
        ))}
      </div>
    </section>
  );
}
