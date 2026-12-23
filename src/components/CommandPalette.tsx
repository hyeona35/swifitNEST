"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  BarChart3,
  Clock,
  FilePlus2,
  FileStack,
  FileText,
  GitPullRequest,
  Lock,
  MessageSquare,
  Moon,
  Search,
  Shuffle,
  Star,
  Sun,
  X,
} from "lucide-react";
import { useRecentViews, useStarredDocs, useWikiTheme } from "@/lib/client-prefs";
import { wikiHref } from "@/lib/wiki-utils";

interface CommandItem {
  id: string;
  label: string;
  sublabel?: string;
  group: "검색 결과" | "관심 문서" | "최근 열람" | "빠른 이동";
  icon: React.ReactNode;
  onSelect: () => void;
}

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
}

export function CommandPalette({ open, onClose }: CommandPaletteProps) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [searchHits, setSearchHits] = useState<{ title: string; snippet: string }[]>([]);
  const [activeIndex, setActiveIndex] = useState(0);

  const { stars } = useStarredDocs();
  const { recentViews } = useRecentViews();
  const { theme, toggleTheme } = useWikiTheme();

  useEffect(() => {
    if (!open) return;
    requestAnimationFrame(() => inputRef.current?.focus());
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const trimmed = query.trim();
    if (!trimmed) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(trimmed)}&limit=6`, {
          signal: controller.signal,
        });
        if (res.ok) {
          const data = (await res.json()) as { results: { title: string; snippet: string }[] };
          setSearchHits(data.results || []);
          setActiveIndex(0);
        }
      } catch {
        // ignore abort
      }
    }, 120);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [open, query]);

  const items = useMemo<CommandItem[]>(() => {
    const go = (href: string) => {
      onClose();
      setQuery("");
      setSearchHits([]);
      router.push(href);
    };

    const trimmed = query.trim();
    const list: CommandItem[] = [];

    if (trimmed) {
      for (const hit of searchHits) {
        list.push({
          id: `hit-${hit.title}`,
          label: hit.title,
          sublabel: hit.snippet,
          group: "검색 결과",
          icon: <FileText size={15} />,
          onSelect: () => go(wikiHref(hit.title)),
        });
      }
      list.push({
        id: `direct-go-${trimmed}`,
        label: `"${trimmed}" 문서로 바로 이동`,
        sublabel: "문서가 없으면 새 문서 작성 화면으로 연결됩니다",
        group: "검색 결과",
        icon: <FilePlus2 size={15} />,
        onSelect: () => go(wikiHref(trimmed)),
      });
      return list;
    }

    for (const title of stars.slice(0, 4)) {
      list.push({
        id: `star-${title}`,
        label: title,
        group: "관심 문서",
        icon: <Star size={14} style={{ color: "#d97706" }} />,
        onSelect: () => go(wikiHref(title)),
      });
    }

    for (const rv of recentViews.slice(0, 4)) {
      if (stars.slice(0, 4).includes(rv.title)) continue;
      list.push({
        id: `recent-${rv.title}`,
        label: rv.title,
        group: "최근 열람",
        icon: <Clock size={14} />,
        onSelect: () => go(wikiHref(rv.title)),
      });
    }

    list.push(
      {
        id: "cmd-new",
        label: "새 문서 작성",
        sublabel: "원하는 이름공간에 새 문서 만들기",
        group: "빠른 이동",
        icon: <FilePlus2 size={15} />,
        onSelect: () => go("/new"),
      },
      {
        id: "cmd-bookmarks",
        label: "관심 문서 · 최근 열람",
        group: "빠른 이동",
        icon: <Star size={15} />,
        onSelect: () => go("/bookmarks"),
      },
      {
        id: "cmd-stats",
        label: "위키 통계 · 백업",
        sublabel: "전체 통계, 기여자 순위, JSON 백업",
        group: "빠른 이동",
        icon: <BarChart3 size={15} />,
        onSelect: () => go("/stats"),
      },
      {
        id: "cmd-recent",
        label: "최근 변경",
        group: "빠른 이동",
        icon: <Clock size={15} />,
        onSelect: () => go("/recent"),
      },
      {
        id: "cmd-discuss",
        label: "최근 토론",
        group: "빠른 이동",
        icon: <MessageSquare size={15} />,
        onSelect: () => go("/recent-discuss"),
      },
      {
        id: "cmd-edit-requests",
        label: "편집 요청",
        sublabel: "잠금 문서 수정 제안 검토 및 승인·반려",
        group: "빠른 이동",
        icon: <GitPullRequest size={15} />,
        onSelect: () => go("/edit-requests"),
      },
      {
        id: "cmd-locked",
        label: "편집 보호된 문서",
        sublabel: "잠금 처리된 문서 목록 보기",
        group: "빠른 이동",
        icon: <Lock size={15} />,
        onSelect: () => go("/locked"),
      },
      {
        id: "cmd-all",
        label: "전체 문서 색인",
        group: "빠른 이동",
        icon: <FileStack size={15} />,
        onSelect: () => go("/all"),
      },
      {
        id: "cmd-random",
        label: "임의 문서로 이동",
        group: "빠른 이동",
        icon: <Shuffle size={15} />,
        onSelect: () => go("/random"),
      },
      {
        id: "cmd-theme",
        label: theme === "dark" ? "라이트 모드로 전환" : "다크 모드로 전환",
        group: "빠른 이동",
        icon: theme === "dark" ? <Sun size={15} /> : <Moon size={15} />,
        onSelect: () => {
          toggleTheme();
          onClose();
        },
      },
    );

    return list;
  }, [onClose, query, recentViews, router, searchHits, stars, theme, toggleTheme]);

  if (!open) return null;

  const clampedIndex = Math.min(activeIndex, Math.max(0, items.length - 1));

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Escape") {
      e.preventDefault();
      onClose();
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((prev) => (items.length ? (prev + 1) % items.length : 0));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((prev) => (items.length ? (prev <= 0 ? items.length - 1 : prev - 1) : 0));
    } else if (e.key === "Enter" && items[clampedIndex]) {
      e.preventDefault();
      items[clampedIndex].onSelect();
    }
  }

  // Group items preserving order
  const groups: { name: string; entries: { item: CommandItem; flatIndex: number }[] }[] = [];
  items.forEach((item, flatIndex) => {
    let grp = groups.find((g) => g.name === item.group);
    if (!grp) {
      grp = { name: item.group, entries: [] };
      groups.push(grp);
    }
    grp.entries.push({ item, flatIndex });
  });

  return (
    <div
      className="cmdk-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="빠른 명령 팔레트"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      onKeyDown={handleKeyDown}
    >
      <div className="cmdk-dialog">
        <div className="cmdk-input-row">
          <Search size={17} style={{ color: "var(--text-muted)", flexShrink: 0 }} />
          <input
            ref={inputRef}
            type="text"
            className="cmdk-input"
            placeholder="문서 검색, 이동 또는 빠른 명령 실행..."
            value={query}
            onChange={(e) => {
              const val = e.target.value;
              setQuery(val);
              setActiveIndex(0);
              if (!val.trim()) setSearchHits([]);
            }}
            autoComplete="off"
          />
          <button type="button" className="cmdk-close" onClick={onClose} aria-label="닫기">
            <X size={16} />
          </button>
        </div>

        <div className="cmdk-list">
          {groups.map((grp) => (
            <div key={grp.name} className="cmdk-group">
              <div className="cmdk-group-title">{grp.name}</div>
              {grp.entries.map(({ item, flatIndex }) => (
                <button
                  key={item.id}
                  type="button"
                  className={`cmdk-item ${flatIndex === clampedIndex ? "is-active" : ""}`}
                  onMouseEnter={() => setActiveIndex(flatIndex)}
                  onClick={item.onSelect}
                >
                  <span className="cmdk-item-icon">{item.icon}</span>
                  <span className="cmdk-item-body">
                    <span className="cmdk-item-label">{item.label}</span>
                    {item.sublabel && <span className="cmdk-item-sub">{item.sublabel}</span>}
                  </span>
                </button>
              ))}
            </div>
          ))}
        </div>

        <div className="cmdk-footer">
          <span>↑↓ 이동 · Enter 선택 · Esc 닫기</span>
          <span>Ctrl/⌘+K</span>
        </div>
      </div>
    </div>
  );
}
