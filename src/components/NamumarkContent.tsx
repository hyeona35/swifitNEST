"use client";

import React, { useEffect, useRef, useState } from "react";
import { ChevronsDownUp, ChevronsUpDown } from "lucide-react";
import { formatRelativeTime } from "@/lib/wiki-utils";

interface FootnotePopoverState {
  id: string;
  label: string;
  html: string;
  x: number;
  y: number;
}

interface HoverCardData {
  title: string;
  namespace: string;
  revision: number;
  updatedAt: string;
  readingMinutes: number;
  redirectedFrom: string | null;
  excerpt: string;
}

interface HoverCardState {
  data: HoverCardData;
  x: number;
  y: number;
}

const previewCardCache = new Map<string, HoverCardData | null>();

interface NamumarkContentProps {
  html: string;
  showSectionControls?: boolean;
}

export function NamumarkContent({ html, showSectionControls = false }: NamumarkContentProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [popover, setPopover] = useState<FootnotePopoverState | null>(null);
  const [hoverCard, setHoverCard] = useState<HoverCardState | null>(null);
  const [allCollapsed, setAllCollapsed] = useState(false);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    let hoverTimer: ReturnType<typeof setTimeout> | null = null;
    let hideTimer: ReturnType<typeof setTimeout> | null = null;
    let activeTitle: string | null = null;

    function clearTimers() {
      if (hoverTimer) {
        clearTimeout(hoverTimer);
        hoverTimer = null;
      }
      if (hideTimer) {
        clearTimeout(hideTimer);
        hideTimer = null;
      }
    }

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
        setHoverCard(null);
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

    function handleMouseOver(e: MouseEvent) {
      const target = e.target as HTMLElement | null;
      const link = target?.closest<HTMLAnchorElement>("a.wiki-link:not(.wiki-link-missing)");
      if (!link) return;
      const docTitle = link.getAttribute("title")?.trim();
      if (!docTitle || docTitle.startsWith("분류:")) return;

      clearTimers();
      activeTitle = docTitle;
      const rect = link.getBoundingClientRect();
      const x = Math.min(window.innerWidth - 350, Math.max(12, rect.left));
      const y = rect.bottom + 10 + 150 > window.innerHeight ? Math.max(12, rect.top - 148) : rect.bottom + 8;

      hoverTimer = setTimeout(async () => {
        if (activeTitle !== docTitle) return;
        if (previewCardCache.has(docTitle)) {
          const cached = previewCardCache.get(docTitle);
          if (cached) setHoverCard({ data: cached, x, y });
          return;
        }
        try {
          const res = await fetch(`/api/preview-card?title=${encodeURIComponent(docTitle)}`);
          if (!res.ok) {
            previewCardCache.set(docTitle, null);
            return;
          }
          const data = (await res.json()) as HoverCardData;
          previewCardCache.set(docTitle, data);
          if (activeTitle === docTitle) {
            setHoverCard({ data, x, y });
          }
        } catch {
          // ignore network error
        }
      }, 320);
    }

    function handleMouseOut(e: MouseEvent) {
      const target = e.target as HTMLElement | null;
      if (!target?.closest("a.wiki-link:not(.wiki-link-missing)")) return;
      if (hoverTimer) {
        clearTimeout(hoverTimer);
        hoverTimer = null;
      }
      activeTitle = null;
      hideTimer = setTimeout(() => {
        setHoverCard(null);
      }, 180);
    }

    el.addEventListener("click", handleClick);
    el.addEventListener("mouseover", handleMouseOver);
    el.addEventListener("mouseout", handleMouseOut);
    return () => {
      clearTimers();
      el.removeEventListener("click", handleClick);
      el.removeEventListener("mouseover", handleMouseOver);
      el.removeEventListener("mouseout", handleMouseOut);
    };
  }, [html]);

  useEffect(() => {
    if (!popover && !hoverCard) return;
    function closeOnKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setPopover(null);
        setHoverCard(null);
      }
    }
    function closeOnScroll() {
      setHoverCard(null);
    }
    window.addEventListener("keydown", closeOnKey);
    window.addEventListener("scroll", closeOnScroll, { passive: true });
    return () => {
      window.removeEventListener("keydown", closeOnKey);
      window.removeEventListener("scroll", closeOnScroll);
    };
  }, [popover, hoverCard]);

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
      {hoverCard && (
        <div
          className="nm-hover-card"
          style={{ left: `${hoverCard.x}px`, top: `${hoverCard.y}px` }}
          role="tooltip"
        >
          <div className="nm-hover-card-head">
            <span className="nm-hover-card-title">{hoverCard.data.title}</span>
            <span className="badge badge-rev">{hoverCard.data.namespace}</span>
          </div>
          <p className="nm-hover-card-excerpt">{hoverCard.data.excerpt}</p>
          <div className="nm-hover-card-meta">
            <span>r{hoverCard.data.revision}</span>
            <span>·</span>
            <span>약 {hoverCard.data.readingMinutes}분 읽기</span>
            <span>·</span>
            <span>{formatRelativeTime(hoverCard.data.updatedAt)}</span>
          </div>
        </div>
      )}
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
