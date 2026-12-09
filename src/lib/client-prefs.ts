"use client";

import { useCallback, useState, useSyncExternalStore } from "react";

const THEME_EVENT = "swifitnest-theme-change";
const AUTHOR_EVENT = "swifitnest-author-change";
const STARS_EVENT = "swifitnest-stars-change";
const RECENT_VIEWS_EVENT = "swifitnest-recent-views-change";

const STARS_KEY = "swifitnest-stars";
const RECENT_VIEWS_KEY = "swifitnest-recent-views";

function subscribeTheme(callback: () => void) {
  window.addEventListener(THEME_EVENT, callback);
  return () => window.removeEventListener(THEME_EVENT, callback);
}

function getThemeSnapshot(): "light" | "dark" {
  return document.documentElement.dataset.theme === "dark" ? "dark" : "light";
}

function getServerThemeSnapshot(): "light" | "dark" {
  return "light";
}

export function useWikiTheme() {
  const theme = useSyncExternalStore(subscribeTheme, getThemeSnapshot, getServerThemeSnapshot);

  const toggleTheme = useCallback(() => {
    const next = getThemeSnapshot() === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    try {
      localStorage.setItem("swifitnest-theme", next);
    } catch {
      // ignore storage errors
    }
    window.dispatchEvent(new Event(THEME_EVENT));
  }, []);

  return { theme, toggleTheme };
}

function subscribeAuthor(callback: () => void) {
  window.addEventListener(AUTHOR_EVENT, callback);
  window.addEventListener("storage", callback);
  return () => {
    window.removeEventListener(AUTHOR_EVENT, callback);
    window.removeEventListener("storage", callback);
  };
}

function getAuthorSnapshot(): string {
  try {
    return localStorage.getItem("swifitnest-author") || "익명";
  } catch {
    return "익명";
  }
}

function getServerAuthorSnapshot(): string {
  return "익명";
}

export function useWikiAuthor() {
  const stored = useSyncExternalStore(subscribeAuthor, getAuthorSnapshot, getServerAuthorSnapshot);
  const [draft, setDraft] = useState<string | null>(null);
  const author = draft ?? stored;

  const setAuthor = useCallback((val: string) => {
    setDraft(val);
  }, []);

  const persistAuthor = useCallback((val: string) => {
    const clean = val.trim() || "익명";
    try {
      localStorage.setItem("swifitnest-author", clean);
    } catch {
      // ignore
    }
    window.dispatchEvent(new Event(AUTHOR_EVENT));
  }, []);

  return { author, setAuthor, persistAuthor };
}

// ============================================================================
// Starred Documents (Watchlist)
// ============================================================================

const EMPTY_STARS: string[] = [];
let cachedStarsRaw: string | null = null;
let cachedStarsParsed: string[] = EMPTY_STARS;

function subscribeStars(callback: () => void) {
  window.addEventListener(STARS_EVENT, callback);
  window.addEventListener("storage", callback);
  return () => {
    window.removeEventListener(STARS_EVENT, callback);
    window.removeEventListener("storage", callback);
  };
}

function getStarsSnapshot(): string[] {
  try {
    const raw = localStorage.getItem(STARS_KEY);
    if (raw === cachedStarsRaw) return cachedStarsParsed;
    cachedStarsRaw = raw;
    if (!raw) {
      cachedStarsParsed = EMPTY_STARS;
    } else {
      const parsed = JSON.parse(raw);
      cachedStarsParsed = Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === "string") : EMPTY_STARS;
    }
    return cachedStarsParsed;
  } catch {
    return EMPTY_STARS;
  }
}

function getServerStarsSnapshot(): string[] {
  return EMPTY_STARS;
}

export function useStarredDocs() {
  const stars = useSyncExternalStore(subscribeStars, getStarsSnapshot, getServerStarsSnapshot);

  const toggleStar = useCallback((title: string) => {
    const cur = getStarsSnapshot();
    const exists = cur.includes(title);
    const next = exists ? cur.filter((t) => t !== title) : [title, ...cur].slice(0, 100);
    try {
      localStorage.setItem(STARS_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
    window.dispatchEvent(new Event(STARS_EVENT));
    return !exists;
  }, []);

  const isStarred = useCallback((title: string) => stars.includes(title), [stars]);

  return { stars, isStarred, toggleStar };
}

// ============================================================================
// Recently Viewed Documents
// ============================================================================

export interface RecentViewItem {
  title: string;
  visitedAt: string;
}

const EMPTY_RECENT: RecentViewItem[] = [];
let cachedRecentRaw: string | null = null;
let cachedRecentParsed: RecentViewItem[] = EMPTY_RECENT;

function subscribeRecentViews(callback: () => void) {
  window.addEventListener(RECENT_VIEWS_EVENT, callback);
  window.addEventListener("storage", callback);
  return () => {
    window.removeEventListener(RECENT_VIEWS_EVENT, callback);
    window.removeEventListener("storage", callback);
  };
}

function getRecentViewsSnapshot(): RecentViewItem[] {
  try {
    const raw = localStorage.getItem(RECENT_VIEWS_KEY);
    if (raw === cachedRecentRaw) return cachedRecentParsed;
    cachedRecentRaw = raw;
    if (!raw) {
      cachedRecentParsed = EMPTY_RECENT;
    } else {
      const parsed = JSON.parse(raw);
      cachedRecentParsed = Array.isArray(parsed) ? parsed : EMPTY_RECENT;
    }
    return cachedRecentParsed;
  } catch {
    return EMPTY_RECENT;
  }
}

function getServerRecentViewsSnapshot(): RecentViewItem[] {
  return EMPTY_RECENT;
}

export function recordDocumentView(title: string) {
  if (typeof window === "undefined" || !title.trim()) return;
  try {
    const cur = getRecentViewsSnapshot();
    const filtered = cur.filter((item) => item.title !== title);
    const next: RecentViewItem[] = [
      { title, visitedAt: new Date().toISOString() },
      ...filtered,
    ].slice(0, 15);
    localStorage.setItem(RECENT_VIEWS_KEY, JSON.stringify(next));
    window.dispatchEvent(new Event(RECENT_VIEWS_EVENT));
  } catch {
    // ignore
  }
}

export function useRecentViews() {
  const recentViews = useSyncExternalStore(
    subscribeRecentViews,
    getRecentViewsSnapshot,
    getServerRecentViewsSnapshot,
  );

  const clearRecentViews = useCallback(() => {
    try {
      localStorage.removeItem(RECENT_VIEWS_KEY);
    } catch {
      // ignore
    }
    window.dispatchEvent(new Event(RECENT_VIEWS_EVENT));
  }, []);

  return { recentViews, clearRecentViews };
}
