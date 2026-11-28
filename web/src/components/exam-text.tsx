"use client";

import { Fragment } from "react";
import { Star } from "lucide-react";
import { parseExamInline } from "@/lib/exam-models";
import type { ExamInlineToken } from "@/lib/exam-models";

interface ExamTextProps {
  text: string;
  showRuby?: boolean;
  /** Filled text for [[blank]] tokens (split by "／" for double blanks) */
  filledBlank?: string | null;
  /** Map of cloze slot number -> filled option text */
  filledSlots?: Record<string, string | null>;
  activeSlot?: string;
  onSlotClick?: (slotNumber: string) => void;
  /** Anchor id currently highlighted (e.g. "u1") */
  activeAnchor?: string | null;
  onAnchorClick?: (anchorId: string) => void;
  /** Footnote lookup for [[note:k]] */
  onNoteClick?: (noteId: number) => void;
  /** For star-ordering [[star-slots]] rendering */
  starSlots?: {
    starIndex: number;
    placements: (number | null)[];
    options: string[];
    onSlotClick?: (slotIdx: number) => void;
    readOnly?: boolean;
  };
}

export function ExamText({
  text,
  showRuby = true,
  filledBlank,
  filledSlots,
  activeSlot,
  onSlotClick,
  activeAnchor,
  onAnchorClick,
  onNoteClick,
  starSlots,
}: ExamTextProps) {
  const tokens = parseExamInline(text);
  const blankParts = filledBlank ? filledBlank.split("／") : null;

  function renderTokens(list: ExamInlineToken[], prefix: string): React.ReactNode {
    return list.map((token, idx) => {
      const key = `${prefix}-${idx}`;
      switch (token.type) {
        case "text":
          return <Fragment key={key}>{token.value}</Fragment>;
        case "ruby":
          return showRuby ? (
            <ruby key={key} className="exam-ruby">
              {token.base}
              <rt>{token.reading}</rt>
            </ruby>
          ) : (
            <Fragment key={key}>{token.base}</Fragment>
          );
        case "underline": {
          const isAnchor = !!token.anchorId;
          const highlighted = isAnchor && activeAnchor === token.anchorId;
          const badge = token.anchorId ? ["①", "②", "③", "④"][Number(token.anchorId.slice(1)) - 1] ?? "" : "";
          if (isAnchor && onAnchorClick) {
            return (
              <button
                key={key}
                type="button"
                data-exam-anchor={token.anchorId}
                onClick={() => onAnchorClick(token.anchorId!)}
                className={`exam-underline exam-underline-anchor${highlighted ? " is-highlighted" : ""}`}
              >
                {badge && <span className="exam-anchor-badge">{badge}</span>}
                {renderTokens(token.tokens, key)}
              </button>
            );
          }
          return (
            <span
              key={key}
              data-exam-anchor={token.anchorId}
              className={`exam-underline${highlighted ? " is-highlighted" : ""}`}
            >
              {badge && <span className="exam-anchor-badge">{badge}</span>}
              {renderTokens(token.tokens, key)}
            </span>
          );
        }
        case "blank": {
          const val = blankParts ? (blankParts[token.index] ?? blankParts[0]) : null;
          return (
            <span key={key} className={`exam-blank${val ? " filled" : ""}`}>
              {val ? <ExamText text={val} showRuby={showRuby} /> : "　　　"}
            </span>
          );
        }
        case "slot": {
          const val = filledSlots?.[token.number] ?? null;
          const isCurrent = activeSlot === token.number;
          return (
            <button
              key={key}
              type="button"
              onClick={() => onSlotClick?.(token.number)}
              className={`exam-cloze-slot${isCurrent ? " is-active" : ""}${val ? " is-filled" : ""}`}
            >
              <span className="exam-cloze-num">{token.number}</span>
              {val && <span className="exam-cloze-val"><ExamText text={val} showRuby={showRuby} /></span>}
            </button>
          );
        }
        case "note":
          return (
            <button
              key={key}
              type="button"
              className="exam-note-pill"
              onClick={() => onNoteClick?.(token.id)}
              aria-label={`查看注释 ${token.id}`}
            >
              (注{token.id})
            </button>
          );
        case "star-slots": {
          if (!starSlots) return <span key={key} className="exam-blank">＿ ＿ ★ ＿</span>;
          return (
            <span key={key} className="exam-star-slots-inline">
              {[0, 1, 2, 3].map((slotIdx) => {
                const placedOpt = starSlots.placements[slotIdx];
                const isStar = slotIdx === starSlots.starIndex;
                return (
                  <button
                    key={slotIdx}
                    type="button"
                    disabled={starSlots.readOnly || placedOpt === null}
                    onClick={() => starSlots.onSlotClick?.(slotIdx)}
                    className={`exam-star-slot${isStar ? " is-star" : ""}${placedOpt !== null ? " is-filled" : ""}`}
                    aria-label={isStar ? `星标槽位 ${slotIdx + 1}` : `槽位 ${slotIdx + 1}`}
                  >
                    {isStar && (
                      <span className="exam-star-badge" aria-hidden="true">
                        <Star size={12} fill="currentColor" />
                      </span>
                    )}
                    {placedOpt !== null ? (
                      <span className="exam-star-slot-text">
                        <small>{placedOpt + 1}</small>
                        <ExamText text={starSlots.options[placedOpt]} showRuby={showRuby} />
                      </span>
                    ) : (
                      <span className="exam-star-slot-empty">{isStar ? "★" : "　"}</span>
                    )}
                  </button>
                );
              })}
            </span>
          );
        }
      }
    });
  }

  return <>{renderTokens(tokens, "t")}</>;
}
