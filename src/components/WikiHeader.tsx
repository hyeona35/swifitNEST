"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Clock,
  Command,
  FileStack,
  LogIn,
  LogOut,
  MessageSquare,
  Moon,
  Search,
  Shuffle,
  Star,
  Sun,
  User,
} from "lucide-react";
import { useWikiTheme } from "@/lib/client-prefs";
import { showToast } from "@/lib/toast";
import { wikiHref, WIKI_NAME } from "@/lib/wiki-utils";
import { CommandPalette } from "./CommandPalette";

interface SearchSuggestion {
  title: string;
  snippet: string;
  matchType: "title" | "content";
}

interface HeaderAuthUser {
  id: number;
  username: string;
  role: "user" | "admin";
}

export function WikiHeader() {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [suggestions, setSuggestions] = useState<SearchSuggestion[]>([]);
  const [openDropdown, setOpenDropdown] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [authUser, setAuthUser] = useState<HeaderAuthUser | null>(null);
  const { theme, toggleTheme } = useWikiTheme();
  const wrapRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let active = true;
    async function loadMe() {
      try {
        const res = await fetch("/api/auth/me", { cache: "no-store" });
        if (!res.ok) return;
        const data = (await res.json()) as { user: HeaderAuthUser | null };
        if (active) setAuthUser(data.user ?? null);
      } catch {
        // ignore network errors
      }
    }
    loadMe();
    window.addEventListener("swifitnest-auth-change", loadMe);
    return () => {
      active = false;
      window.removeEventListener("swifitnest-auth-change", loadMe);
    };
  }, []);

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    setAuthUser(null);
    window.dispatchEvent(new Event("swifitnest-auth-change"));
    showToast("로그아웃했습니다.", "info");
    router.refresh();
  }

  // Global keyboard shortcuts: Cmd/Ctrl+K opens Command Palette, '/' focuses header search
  useEffect(() => {
    function onGlobalKeyDown(e: KeyboardEvent) {
      const target = e.target as HTMLElement | null;
      const isEditable =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable);

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((prev) => !prev);
        return;
      }

      if (e.key === "/" && !isEditable && !e.metaKey && !e.ctrlKey && !e.altKey) {
        e.preventDefault();
        inputRef.current?.focus();
      }
    }
    window.addEventListener("keydown", onGlobalKeyDown);
    return () => window.removeEventListener("keydown", onGlobalKeyDown);
  }, []);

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
          setActiveIndex(-1);
          setOpenDropdown(true);
        }
      } catch {
        // Ignore aborted fetch
      }
    }, 150);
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
    if (openDropdown && activeIndex >= 0 && activeIndex < suggestions.length) {
      const picked = suggestions[activeIndex];
      setOpenDropdown(false);
      setQuery("");
      router.push(wikiHref(picked.title));
      return;
    }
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

  function handleInputKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (!openDropdown || suggestions.length === 0) {
      if (e.key === "Escape") {
        setOpenDropdown(false);
        inputRef.current?.blur();
      }
      return;
    }
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((prev) => (prev + 1) % suggestions.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((prev) => (prev <= 0 ? suggestions.length - 1 : prev - 1));
    } else if (e.key === "Escape") {
      setOpenDropdown(false);
      setActiveIndex(-1);
    }
  }

  return (
    <header className="wiki-header">
      <div className="wiki-header-inner">
        <Link href="/" className="wiki-brand" id="nav-brand-link">
          <span className="wiki-brand-mark" aria-hidden="true">
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none">
              <path
                d="M12 3L4 8.5V15.5L12 21L20 15.5V8.5L12 3Z"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinejoin="round"
              />
              <path
                d="M12 12L20 8.5M12 12L4 8.5M12 12V21"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinejoin="round"
              />
            </svg>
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
              ref={inputRef}
              id="wiki-global-search"
              type="text"
              className="wiki-search-input"
              placeholder="문서 바로가기 또는 검색..."
              value={query}
              onChange={(e) => {
                const val = e.target.value;
                setQuery(val);
                if (!val.trim()) {
                  setSuggestions([]);
                  setOpenDropdown(false);
                  setActiveIndex(-1);
                }
              }}
              onKeyDown={handleInputKeyDown}
              onFocus={() => suggestions.length > 0 && setOpenDropdown(true)}
              aria-label="문서 검색 및 바로가기"
              autoComplete="off"
            />
            {!query && <kbd className="wiki-search-kbd" aria-hidden="true">/</kbd>}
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
              {suggestions.map((item, idx) => (
                <Link
                  key={item.title}
                  href={wikiHref(item.title)}
                  className={`wiki-search-item ${idx === activeIndex ? "is-active" : ""}`}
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

        <Link
          href="/bookmarks"
          className="wiki-icon-btn"
          title="관심 문서 · 최근 열람"
          aria-label="관심 문서"
        >
          <Star size={16} />
        </Link>

        <button
          type="button"
          id="cmdk-open-btn"
          className="wiki-icon-btn"
          onClick={() => setPaletteOpen(true)}
          title="빠른 명령 팔레트 (Ctrl/⌘+K)"
          aria-label="빠른 명령 팔레트"
        >
          <Command size={16} />
        </button>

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

        {authUser ? (
          <>
            <Link
              href={wikiHref(authUser.username, "/contribution")}
              className="wiki-nav-link"
              title={`${authUser.username} (${authUser.role}) 기여 내역`}
              style={{
                border: "1px solid var(--border)",
                borderRadius: "999px",
                padding: "4px 10px",
                fontSize: "12.5px",
                fontWeight: 600,
              }}
            >
              <User size={14} />
              <span>{authUser.username}</span>
            </Link>
            <button
              type="button"
              className="wiki-icon-btn"
              onClick={handleLogout}
              title="로그아웃"
              aria-label="로그아웃"
            >
              <LogOut size={16} />
            </button>
          </>
        ) : (
          <Link
            href="/login"
            className="wiki-icon-btn"
            title="로그인 / 회원가입"
            aria-label="로그인"
          >
            <LogIn size={16} />
          </Link>
        )}
      </div>
      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} />
    </header>
  );
}
