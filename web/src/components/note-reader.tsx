"use client";

import Link from "next/link";
import ReactMarkdown, { defaultUrlTransform } from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeRaw from "rehype-raw";
import rehypeSanitize, { defaultSchema } from "rehype-sanitize";
import rehypeSlug from "rehype-slug";
import { ArrowLeft, ArrowRight, Clock3, List } from "lucide-react";
import { noteOutline, resolveNoteUrl } from "@/lib/note-markdown";
import type { Note, NoteSummary } from "@/lib/models";
import { NoteReadingPanel, ReadingMeter } from "./note-actions";
import { NoteLink } from "./note-link";
import { N4GrammarMindMap } from "./n4-grammar-mindmap";
import { N3GrammarMindMap } from "./n3-grammar-mindmap";

// Stub notes whose body is replaced by an interactive mind map, keyed by `<level>/<filename>`.
const MIND_MAPS: Partial<Record<string, typeof N4GrammarMindMap>> = {
  "N4/0.N4语法导图.md": N4GrammarMindMap,
  "N3/0.N3语法框架.md": N3GrammarMindMap,
};

// Notes may embed small inline SVG diagrams; only static shapes and presentation attributes pass.
const SVG_SHAPE = ["fill", "stroke", "strokeWidth", "strokeLinecap", "strokeLinejoin", "strokeDasharray", "opacity", "transform"];
const SVG_TEXT = [...SVG_SHAPE, "x", "y", "dx", "dy", "fontSize", "fontWeight", "textAnchor"];
const NOTE_SCHEMA = {
  ...defaultSchema,
  tagNames: [...(defaultSchema.tagNames ?? []), "svg", "g", "path", "rect", "circle", "ellipse", "line", "polyline", "polygon", "text", "tspan"],
  attributes: {
    ...defaultSchema.attributes,
    svg: [...SVG_TEXT, "viewBox", "width", "height", "role", "ariaLabel"],
    g: SVG_TEXT,
    path: [...SVG_SHAPE, "d"],
    rect: [...SVG_SHAPE, "x", "y", "width", "height", "rx", "ry"],
    circle: [...SVG_SHAPE, "cx", "cy", "r"],
    ellipse: [...SVG_SHAPE, "cx", "cy", "rx", "ry"],
    line: [...SVG_SHAPE, "x1", "y1", "x2", "y2"],
    polyline: [...SVG_SHAPE, "points"],
    polygon: [...SVG_SHAPE, "points"],
    text: SVG_TEXT,
    tspan: SVG_TEXT,
  },
};

export function NoteReader({ note, notes, embedded = false }: { note: Note; notes: NoteSummary[]; embedded?: boolean }) {
  const MindMap = MIND_MAPS[`${note.level}/${note.filename.normalize("NFC")}`];
  const outline = MindMap ? [] : noteOutline(note.markdown);
  const siblings = notes.filter((item) => item.level === note.level);
  const index = siblings.findIndex((item) => item.id === note.id);
  const previous = siblings[index - 1];
  const next = siblings[index + 1];
  const toc = outline.length > 0 && <nav className="note-toc" aria-label="笔记目录"><h2><List size={17} /> 目录</h2>
    {outline.map((heading) => <a key={heading.id} href={`#${heading.id}`} className={heading.depth === 3 ? "toc-nested" : ""}>{heading.text}</a>)}</nav>;
  const challenge = note.quizId && <div className="note-challenge"><Link href={`/quiz/${note.quizId}`} className="button primary full">同课测验 <ArrowRight size={16} /></Link></div>;
  const content = <>
      <Link href={`/notes?level=${note.level}`} className="back-link"><ArrowLeft size={17} /> 返回笔记森林 <span>/ {note.level}</span></Link>
      <div className={`reader-layout${MindMap ? " reader-layout-wide" : ""}`}>
        <div className="reader-column">
          <article className={`note-paper${MindMap ? " note-paper-mindmap" : ""}`}>
            <header className="note-header"><h1>{note.title}</h1><span className="note-duration"><Clock3 size={14} /> {MindMap ? "全景导图" : `${note.minutes} 分钟`}</span></header>
            {embedded && toc && <details className="note-inline-toc"><summary><List size={17} /> 目录</summary>{toc}</details>}
            {MindMap ? (
              <MindMap notes={notes} />
            ) : (
              <div className="note-prose">
                <ReactMarkdown remarkPlugins={[remarkGfm]} rehypePlugins={[rehypeRaw, [rehypeSanitize, NOTE_SCHEMA], rehypeSlug]}
                  urlTransform={(url) => defaultUrlTransform(resolveNoteUrl(note, url, notes))}
                  components={{
                    table: ({ children }) => <div className="table-scroll" tabIndex={0} role="region" aria-label="语法表格"><table>{children}</table></div>,
                    a: ({ children, href }) => href ? <a href={href} {...(/^https?:/.test(href) ? { target: "_blank", rel: "noopener noreferrer" } : {})}>{children}</a> : <span>{children}</span>,
                  }}>
                  {note.markdown.replace(/^#\s+[^\n]+\r?\n/, "")}
                </ReactMarkdown>
              </div>
            )}
            {embedded && challenge}
          </article>
          <nav className="note-pagination" aria-label="相邻笔记">
            {previous ? <NoteLink noteId={previous.id} level={note.level} direction={-1}><ArrowLeft size={18} /><span className="note-previous-label"><small>上一篇</small>{previous.title}</span></NoteLink> : <span />}
            {next ? <NoteLink noteId={next.id} level={note.level} direction={1}><span className="note-next-label"><small>下一篇</small>{next.title}</span><ArrowRight size={18} /></NoteLink> : <span />}
          </nav>
        </div>
        {!embedded && !MindMap && <aside className="note-aside">
          {toc}
          {challenge}
        </aside>}
      </div>
  </>;
  return embedded ? <NoteReadingPanel>{content}</NoteReadingPanel> :
    <div className="reader-page"><ReadingMeter />{content}</div>;
}
