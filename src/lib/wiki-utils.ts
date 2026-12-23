export const DEFAULT_FRONT_PAGE = "대문";
export const WIKI_NAME = "swifitNEST";
export const WIKI_ENGINE_NAME = "WikiON / swifitNEST";

export const KNOWN_NAMESPACES = [
  "분류",
  "틀",
  "파일",
  "사용자",
  "나무마크",
  "swifitNEST",
  "위키",
] as const;

export function normalizeTitle(raw: string): string {
  return raw.trim().replace(/\s+/g, " ");
}

export function parseNamespace(title: string): { namespace: string; name: string } {
  const normalized = normalizeTitle(title);
  const colonIdx = normalized.indexOf(":");
  if (colonIdx > 0) {
    const prefix = normalized.slice(0, colonIdx).trim();
    if ((KNOWN_NAMESPACES as readonly string[]).includes(prefix)) {
      return {
        namespace: prefix,
        name: normalized.slice(colonIdx + 1).trim(),
      };
    }
  }
  return { namespace: "문서", name: normalized };
}

export function encodeWikiTitle(title: string): string {
  return title
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
}

export function decodeWikiSlug(segments: string[] | string): string {
  const joined = Array.isArray(segments) ? segments.join("/") : segments;
  try {
    return normalizeTitle(decodeURIComponent(joined));
  } catch {
    return normalizeTitle(joined);
  }
}

export function wikiHref(
  title: string,
  prefix:
    | "/w"
    | "/edit"
    | "/edit-request"
    | "/history"
    | "/diff"
    | "/backlink"
    | "/discuss"
    | "/raw"
    | "/move"
    | "/acl"
    | "/contribution" = "/w",
): string {
  return `${prefix}/${encodeWikiTitle(title)}`;
}

const CHOSEONG = [
  "ㄱ", "ㄲ", "ㄴ", "ㄷ", "ㄸ", "ㄹ", "ㅁ", "ㅂ", "ㅃ", "ㅅ",
  "ㅆ", "ㅇ", "ㅈ", "ㅉ", "ㅊ", "ㅋ", "ㅌ", "ㅍ", "ㅎ",
];

export function getInitialGroup(title: string): string {
  const trimmed = title.trim();
  if (!trimmed) return "#";
  const code = trimmed.charCodeAt(0);
  if (code >= 0xac00 && code <= 0xd7a3) {
    const idx = Math.floor((code - 0xac00) / 588);
    return CHOSEONG[idx] || "#";
  }
  const upper = trimmed[0].toUpperCase();
  if (upper >= "A" && upper <= "Z") return upper;
  if (upper >= "0" && upper <= "9") return "0-9";
  return "#";
}

export function formatRelativeTime(isoString: string): string {
  const date = new Date(isoString);
  const diffSec = Math.floor((Date.now() - date.getTime()) / 1000);
  if (Number.isNaN(diffSec)) return isoString;
  if (diffSec < 10) return "방금 전";
  if (diffSec < 60) return `${diffSec}초 전`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}분 전`;
  const diffHour = Math.floor(diffMin / 60);
  if (diffHour < 24) return `${diffHour}시간 전`;
  const diffDay = Math.floor(diffHour / 24);
  if (diffDay < 30) return `${diffDay}일 전`;
  return formatDateTime(isoString);
}

export function formatDateTime(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return isoString;
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

export function formatByteDiff(diff: number): string {
  if (diff > 0) return `+${diff}`;
  return String(diff);
}

export function authorHref(author: string): string {
  return `/contribution/${encodeURIComponent(author.trim() || "익명")}`;
}

export function estimateReadingMinutes(content: string): number {
  const plain = content
    .replace(/\{\{\{#![^\n]+\n?/g, "")
    .replace(/\{\{\{|\}\}\}/g, "")
    .replace(/\[\[분류:[^\]]+\]\]/g, "")
    .replace(/\[\[([^|\]]+\|)?([^\]]+)\]\]/g, "$2")
    .replace(/\s+/g, "");
  // Average Korean/mixed reading speed ~500 characters/min
  return Math.max(1, Math.round(plain.length / 500));
}

export function getSubpageBreadcrumbs(title: string): { label: string; fullTitle: string }[] {
  const parts = title.split("/").filter((p) => p.length > 0);
  if (parts.length <= 1) return [];
  const crumbs: { label: string; fullTitle: string }[] = [];
  for (let i = 0; i < parts.length; i++) {
    crumbs.push({
      label: parts[i],
      fullTitle: parts.slice(0, i + 1).join("/"),
    });
  }
  return crumbs;
}

