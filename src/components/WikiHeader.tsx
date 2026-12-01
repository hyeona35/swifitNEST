"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  BookOpen,
  Clock,
  FileStack,
  MessageSquare,
  Moon,
  Search,
  Shuffle,
  Sun,
} from "lucide-react";
import { wikiHref, WIKI_NAME } from "@/lib/wiki-utils";
import { useWikiTheme } from "@/lib/client-prefs";

interface SearchSuggestion {
  title: string;
  snippet: string;
  matchType: "title" | "content";
}

export function WikiHeader() {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [suggestions, setSuggestions] = useState<SearchSuggestion[]>([]);
  const [openDropdown, setOpenDropdown] = useState(false);
  const { theme, toggleTheme } = useWikiTheme();
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(trimmed)}&limit=7`, {
          signal: controller.signal,
        });
        if (res.ok) {
          const data = (await res.json()) as { results: SearchSuggestion[] };
          setSuggestions(data.results || []);
          setOpenDropdown(true);
        }
      } catch {
        // Ignore aborted fetch
      }
    }, 160);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  useEffect(() => {
    function handleOutsideClick(e: MouseEvent) {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpenDropdown(false);
      }
    }
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, []);

  function handleDirectGo(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) return;
    setOpenDropdown(false);
    router.push(wikiHref(trimmed));
  }

  function handleSearchPage() {
    const trimmed = query.trim();
    setOpenDropdown(false);
    router.push(trimmed ? `/search?q=${encodeURIComponent(trimmed)}` : "/search");
  }

  return (
    <header className="wiki-header">
      <div className="wiki-header-inner">
        <Link href="/" className="wiki-brand" id="nav-brand-link">
          <span className="wiki-brand-mark" aria-hidden="true">
            <BookOpen size={16} />
          </span>
          <span>{WIKI_NAME}</span>
        </Link>

        <nav className="wiki-nav-links" aria-label="주 메뉴">
          <Link href="/recent" className="wiki-nav-link" id="nav-recent">
            <Clock size={14} />
            <span>최근 변경</span>
          </Link>
          <Link href="/recent-discuss" className="wiki-nav-link" id="nav-discuss">
            <MessageSquare size={14} />
            <span>최근 토론</span>
          </Link>
          <Link href="/all" className="wiki-nav-link" id="nav-all">
            <FileStack size={14} />
            <span>전체 문서</span>
          </Link>
          <Link href="/random" className="wiki-nav-link" id="nav-random" prefetch={false}>
            <Shuffle size={14} />
            <span>임의 문서</span>
          </Link>
        </nav>

        <div className="wiki-header-spacer" />

        <div className="wiki-search-wrap" ref={wrapRef}>
          <form className="wiki-search-form" onSubmit={handleDirectGo}>
            <input
              id="wiki-global-search"
              type="text"
              className="wiki-search-input"
              placeholder="문서명 바로가기 또는 검색..."
              value={query}
              onChange={(e) => {
                const val = e.target.value;
                setQuery(val);
                if (!val.trim()) {
                  setSuggestions([]);
                  setOpenDropdown(false);
                }
              }}
              onFocus={() => suggestions.length > 0 && setOpenDropdown(true)}
              aria-label="문서 검색 및 바로가기"
              autoComplete="off"
            />
            <button
              type="button"
              className="wiki-search-btn"
              onClick={handleSearchPage}
              title="전체 검색"
              aria-label="검색"
            >
              <Search size={15} />
            </button>
            <button
              type="submit"
              className="wiki-search-btn"
              title="문서로 바로 이동"
              aria-label="바로가기"
            >
              <ArrowRight size={15} />
            </button>
          </form>

          {openDropdown && query.trim().length > 0 && (
            <div className="wiki-search-dropdown" role="listbox">
              {suggestions.map((item) => (
                <Link
                  key={item.title}
                  href={wikiHref(item.title)}
                  className="wiki-search-item"
                  onClick={() => setOpenDropdown(false)}
                >
                  <span className="wiki-search-item-title">{item.title}</span>
                  {item.snippet && (
                    <span className="wiki-search-item-snippet">{item.snippet}</span>
                  )}
                </Link>
              ))}
              <Link
                href={`/search?q=${encodeURIComponent(query.trim())}`}
                className="wiki-search-item"
                onClick={() => setOpenDropdown(false)}
              >
                <span className="wiki-search-item-title" style={{ color: "var(--accent)" }}>
                  &ldquo;{query.trim()}&rdquo; 전체 검색 결과 보기 →
                </span>
              </Link>
            </div>
          )}
        </div>

        <button
          type="button"
          id="theme-toggle-btn"
          className="wiki-icon-btn"
          onClick={toggleTheme}
          title={theme === "dark" ? "라이트 모드로 전환" : "다크 모드로 전환"}
          aria-label="테마 전환"
        >
          {theme === "dark" ? <Sun size={16} /> : <Moon size={16} />}
        </button>
      </div>
    </header>
  );
}
