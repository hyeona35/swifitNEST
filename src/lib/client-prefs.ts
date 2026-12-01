"use client";

import { useCallback, useState, useSyncExternalStore } from "react";

const THEME_EVENT = "swifitnest-theme-change";
const AUTHOR_EVENT = "swifitnest-author-change";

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
