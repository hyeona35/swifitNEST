"use client";

import React, { useEffect, useRef, useState } from "react";
import { ChevronsDownUp, ChevronsUpDown } from "lucide-react";

interface FootnotePopoverState {
  id: string;
  label: string;
  html: string;
  x: number;
  y: number;
}

interface NamumarkContentProps {
  html: string;
  showSectionControls?: boolean;
}

export function NamumarkContent({ html, showSectionControls = false }: NamumarkContentProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [popover, setPopover] = useState<FootnotePopoverState | null>(null);
  const [allCollapsed, setAllCollapsed] = useState(false);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    function handleClick(e: MouseEvent) {
      const target = e.target as HTMLElement | null;
      if (!target) return;

      // 0. Code block copy button
      const copyBtn = target.closest<HTMLButtonElement>("button.nm-code-copy");
      if (copyBtn) {
        const rawCode = copyBtn.dataset.copyCode ?? "";
        void navigator.clipboard?.writeText(rawCode).then(() => {
          const prev = copyBtn.textContent;
          copyBtn.textContent = "복사됨 ✓";
          copyBtn.classList.add("is-copied");
          setTimeout(() => {
            copyBtn.textContent = prev || "복사";
            copyBtn.classList.remove("is-copied");
          }, 1600);
        });
        return;
      }

      // 1. Footnote reference click -> show interactive popover instead of abrupt scroll
      const fnLink = target.closest<HTMLAnchorElement>("a.nm-fn-ref");
      if (fnLink) {
        e.preventDefault();
        const rect = fnLink.getBoundingClientRect();
        const x = Math.min(window.innerWidth - 380, Math.max(12, rect.left));
        const y = Math.min(window.innerHeight - 160, rect.bottom + 8);
        setPopover({
          id: fnLink.dataset.fnId || "",
          label: fnLink.dataset.fnLabel || "",
          html: fnLink.dataset.fnHtml || "",
          x,
          y,
        });
        return;
      }

      // 2. Heading click -> toggle collapsible section (ignore clicks on [편집] or #toc number link)
      if (target.closest("a.nm-section-edit") || target.closest("a.nm-heading-num")) {
        return;
      }
      const heading = target.closest<HTMLElement>("[data-section-toggle]");
      if (heading) {
        const secId = heading.dataset.sectionToggle;
        if (!secId || !el) return;
        const body = el.querySelector<HTMLElement>(`[data-section-body="${CSS.escape(secId)}"]`);
        if (body) {
          heading.classList.toggle("is-collapsed");
          body.classList.toggle("is-collapsed");
        }
      }
    }

    el.addEventListener("click", handleClick);
    return () => el.removeEventListener("click", handleClick);
  }, [html]);

  useEffect(() => {
    if (!popover) return;
    function closeOnKey(e: KeyboardEvent) {
      if (e.key === "Escape") setPopover(null);
    }
    window.addEventListener("keydown", closeOnKey);
    return () => window.removeEventListener("keydown", closeOnKey);
  }, [popover]);

  function handleToggleAllSections() {
    const el = containerRef.current;
    if (!el) return;
    const nextCollapsed = !allCollapsed;
    const headings = el.querySelectorAll<HTMLElement>("[data-section-toggle]");
    const bodies = el.querySelectorAll<HTMLElement>("[data-section-body]");
    headings.forEach((h) => h.classList.toggle("is-collapsed", nextCollapsed));
    bodies.forEach((b) => b.classList.toggle("is-collapsed", nextCollapsed));
    setAllCollapsed(nextCollapsed);
  }

  return (
    <>
      {showSectionControls && (
        <div className="nm-section-controls">
          <button
            type="button"
            className="btn btn-sm"
            onClick={handleToggleAllSections}
            title={allCollapsed ? "모든 문단 펼치기" : "모든 문단 접기"}
          >
            {allCollapsed ? <ChevronsUpDown size={13} /> : <ChevronsDownUp size={13} />}
            <span>{allCollapsed ? "모든 문단 펼치기" : "모든 문단 접기"}</span>
          </button>
        </div>
      )}
      <div
        ref={containerRef}
        className="nm-content"
        dangerouslySetInnerHTML={{ __html: html }}
      />
      {popover && (
        <div
          className="nm-fn-popover"
          style={{ left: `${popover.x}px`, top: `${popover.y}px` }}
          role="dialog"
          aria-label={`각주 ${popover.label}`}
        >
          <div className="nm-fn-popover-header">
            <a
              href={`#${popover.id}`}
              onClick={() => setPopover(null)}
              style={{ color: "var(--accent)" }}
            >
              [{popover.label}] 각주로 이동
            </a>
            <button
              type="button"
              className="nm-fn-popover-close"
              onClick={() => setPopover(null)}
              aria-label="닫기"
            >
              ×
            </button>
          </div>
          <div dangerouslySetInnerHTML={{ __html: popover.html }} />
        </div>
      )}
    </>
  );
}
