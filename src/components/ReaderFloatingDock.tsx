"use client";

import React from "react";
import { ArrowDown, ArrowUp, ListTree } from "lucide-react";

interface ReaderFloatingDockProps {
  hasToc?: boolean;
}

export function ReaderFloatingDock({ hasToc = false }: ReaderFloatingDockProps) {
  function scrollToTop() {
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function scrollToBottom() {
    window.scrollTo({ top: document.documentElement.scrollHeight, behavior: "smooth" });
  }

  function scrollToToc() {
    const toc = document.getElementById("toc");
    if (toc) {
      toc.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }

  return (
    <div className="reader-dock" aria-label="빠른 탐색 도구">
      <button
        type="button"
        className="reader-dock-btn"
        onClick={scrollToTop}
        title="맨 위로"
        aria-label="맨 위로"
      >
        <ArrowUp size={16} />
      </button>
      {hasToc && (
        <button
          type="button"
          className="reader-dock-btn"
          onClick={scrollToToc}
          title="목차로 이동"
          aria-label="목차로 이동"
        >
          <ListTree size={16} />
        </button>
      )}
      <button
        type="button"
        className="reader-dock-btn"
        onClick={scrollToBottom}
        title="맨 아래로"
        aria-label="맨 아래로"
      >
        <ArrowDown size={16} />
      </button>
    </div>
  );
}
