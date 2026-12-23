import katex from "katex";
import { encodeWikiTitle, normalizeTitle, wikiHref } from "@/lib/wiki-utils";
import { highlightCode } from "./highlight";
import {
  escapeAttr,
  escapeHtml,
  parseDualColor,
  sanitizeExternalUrl,
  sanitizeInlineStyle,
  sanitizeSize,
} from "./sanitize";
import type {
  CategoryRef,
  FootnoteItem,
  HeadingNode,
  NamumarkMetadata,
  NamumarkOptions,
  NamumarkResult,
} from "./types";

const TOC_PLACEHOLDER = "\u0000NAMU_TOC_PLACEHOLDER\u0000";
const MAX_INCLUDE_DEPTH = 5;

const HEADING_RE = /^(={1,6})(#?)\s+(.+?)\s+\2\1\s*$/;
const HR_RE = /^-{4,9}\s*$/;
const REDIRECT_RE = /^#(?:redirect|넘겨주기)\s+(.+)$/i;

interface ParsedTableCell {
  rawContent: string;
  colspan: number;
  rowspan: number;
  align: "left" | "center" | "right" | null;
  valign: "top" | "middle" | "bottom" | null;
  bgcolor: string | null;
  bgcolorDark: string | null;
  color: string | null;
  colorDark: string | null;
  width: string | null;
  height: string | null;
  nopad: boolean;
  keepall: boolean;
  colIndex: number;
}

interface ParsedTableRow {
  cells: ParsedTableCell[];
  rowbgcolor: string | null;
  rowbgcolorDark: string | null;
  rowcolor: string | null;
  rowcolorDark: string | null;
}

function stripTags(html: string): string {
  return html.replace(/<[^>]*>/g, "").trim();
}

function findBalancedTripleBraces(src: string, startIndex: number): number {
  let depth = 0;
  let i = startIndex;
  while (i < src.length) {
    if (src[i] === "\\" && i + 1 < src.length) {
      i += 2;
      continue;
    }
    if (src.startsWith("{{{", i)) {
      depth++;
      i += 3;
      continue;
    }
    if (src.startsWith("}}}", i)) {
      depth--;
      if (depth === 0) {
        return i;
      }
      i += 3;
      continue;
    }
    i++;
  }
  return -1;
}

function findBalancedBrackets(src: string, startIndex: number, openChar: string, closeChar: string): number {
  let depth = 0;
  let i = startIndex;
  while (i < src.length) {
    if (src[i] === "\\" && i + 1 < src.length) {
      i += 2;
      continue;
    }
    if (src.startsWith("{{{", i)) {
      const endBrace = findBalancedTripleBraces(src, i);
      if (endBrace !== -1) {
        i = endBrace + 3;
        continue;
      }
    }
    if (src[i] === openChar) {
      depth++;
    } else if (src[i] === closeChar) {
      depth--;
      if (depth === 0) return i;
    }
    i++;
  }
  return -1;
}

function computeAge(dateStr: string): string | null {
  const m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(dateStr.trim());
  if (!m) return null;
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  const now = new Date();
  let age = now.getFullYear() - year;
  const curMonth = now.getMonth() + 1;
  const curDay = now.getDate();
  if (curMonth < month || (curMonth === month && curDay < day)) {
    age--;
  }
  return String(age);
}

function computeDday(dateStr: string): string | null {
  const m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(dateStr.trim());
  if (!m) return null;
  const target = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const diffDays = Math.round((today.getTime() - target.getTime()) / (1000 * 60 * 60 * 24));
  if (diffDays === 0) return "D-Day";
  if (diffDays > 0) return `+${diffDays}`;
  return `${diffDays}`;
}

function formatCurrentDate(includeTime: boolean): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  const datePart = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  if (!includeTime) return datePart;
  return `${datePart} ${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;
}

function resolveRelativeTitle(target: string, currentTitle?: string): string {
  const trimmed = target.trim();
  if (!currentTitle) return normalizeTitle(trimmed);

  if (trimmed.startsWith("/")) {
    return normalizeTitle(`${currentTitle}${trimmed}`);
  }
  if (trimmed === ".." || trimmed.startsWith("../")) {
    const parts = currentTitle.split("/");
    let rel = trimmed;
    while (rel === ".." || rel.startsWith("../")) {
      if (parts.length > 1) parts.pop();
      rel = rel === ".." ? "" : rel.slice(3);
    }
    const base = parts.join("/");
    return normalizeTitle(rel ? `${base}/${rel}` : base);
  }
  return normalizeTitle(trimmed);
}

function buildDualColorStyle(
  prop: "color" | "background-color",
  light: string | null,
  dark: string | null,
  classes: string[],
  styles: string[],
) {
  if (!light && !dark) return;
  if (dark && light) {
    if (prop === "color") {
      classes.push("nm-dual-color");
      styles.push(`--nm-c-light: ${light}; --nm-c-dark: ${dark}`);
    } else {
      classes.push("nm-dual-bg");
      styles.push(`--nm-bg-light: ${light}; --nm-bg-dark: ${dark}`);
    }
  } else if (light) {
    styles.push(`${prop}: ${light}`);
  }
}

export class NamumarkParser {
  private options: NamumarkOptions;
  private headings: HeadingNode[] = [];
  private headingCounters: number[] = [0, 0, 0, 0, 0, 0];
  private footnotes: FootnoteItem[] = [];
  private footnoteByName = new Map<string, FootnoteItem>();
  private autoFootnoteNum = 0;
  private unflushedFootnoteStart = 0;
  private categories = new Map<string, boolean>();
  private links = new Set<string>();
  private includes = new Set<string>();
  private redirect: string | null = null;
  private openSectionDepth = 0;

  constructor(options: NamumarkOptions = {}) {
    this.options = {
      showSectionEdit: true,
      _includeDepth: 0,
      ...options,
    };
  }

  public parse(rawInput: string): NamumarkResult {
    const input = rawInput.replace(/\r\n/g, "\n");
    const firstNonEmptyLine = input.split("\n").find((l) => l.trim().length > 0 && !l.trim().startsWith("##"));
    if (firstNonEmptyLine) {
      const redirMatch = REDIRECT_RE.exec(firstNonEmptyLine.trim());
      if (redirMatch) {
        const rawTarget = redirMatch[1].trim();
        const hashIdx = rawTarget.indexOf("#");
        const docPart = hashIdx === -1 ? rawTarget : rawTarget.slice(0, hashIdx);
        const anchorPart = hashIdx === -1 ? "" : rawTarget.slice(hashIdx + 1).trim();
        const target = normalizeTitle(docPart);
        const fullTarget = anchorPart ? `${target}#${anchorPart}` : target;
        this.redirect = fullTarget;
        this.links.add(target);
        const href = `${wikiHref(target)}${anchorPart ? `#${encodeURIComponent(anchorPart)}` : ""}`;
        return {
          html: `<div class="nm-redirect-box">이 문서는 <a class="wiki-link" href="${escapeAttr(href)}">${escapeHtml(fullTarget)}</a> 문서로 넘겨줍니다.</div>`,
          headings: [],
          footnotes: [],
          categories: [],
          categoryRefs: [],
          links: Array.from(this.links),
          includes: [],
          redirect: fullTarget,
        };
      }
    }

    let html = this.parseBlocks(input, true);

    // Close any open heading section body
    if (this.openSectionDepth > 0) {
      html += "</div>".repeat(this.openSectionDepth);
      this.openSectionDepth = 0;
    }

    // Flush remaining footnotes at end of document if not explicitly flushed by [각주]
    if (this.unflushedFootnoteStart < this.footnotes.length) {
      html += this.renderFootnotesSection(this.unflushedFootnoteStart);
      this.unflushedFootnoteStart = this.footnotes.length;
    }

    // Replace TOC placeholders with generated TOC
    if (html.includes(TOC_PLACEHOLDER)) {
      const tocHtml = this.renderToc();
      html = html.split(TOC_PLACEHOLDER).join(tocHtml);
    }

    const categoryRefs: CategoryRef[] = Array.from(this.categories.entries()).map(([name, blur]) => ({
      name,
      blur,
    }));

    return {
      html,
      headings: this.headings,
      footnotes: this.footnotes,
      categories: categoryRefs.map((c) => c.name),
      categoryRefs,
      links: Array.from(this.links),
      includes: Array.from(this.includes),
      redirect: this.redirect,
    };
  }

  private parseBlocks(source: string, allowSections: boolean): string {
    const lines = source.split("\n");
    const output: string[] = [];
    let i = 0;

    while (i < lines.length) {
      const line = lines[i];
      const trimmed = line.trim();

      // Comment line (starts with ##)
      if (trimmed.startsWith("##")) {
        i++;
        continue;
      }

      // Blank line
      if (trimmed === "") {
        i++;
        continue;
      }

      // Horizontal rule
      if (HR_RE.test(trimmed)) {
        output.push('<hr class="nm-hr" />');
        i++;
        continue;
      }

      // Headings
      const headingMatch = HEADING_RE.exec(line);
      if (headingMatch && allowSections) {
        const level = headingMatch[1].length;
        const folded = headingMatch[2] === "#";
        const rawTitle = headingMatch[3];
        output.push(this.renderHeading(level, rawTitle, folded));
        i++;
        continue;
      }

      // Standalone block {{{...}}} starting at line start
      if (trimmed.startsWith("{{{")) {
        const blockResult = this.consumeTripleBraceBlock(lines, i);
        if (blockResult) {
          output.push(blockResult.html);
          i = blockResult.nextIndex;
          continue;
        }
      }

      // Table caption line followed by table OR table starting with ||
      if (
        (trimmed.startsWith("|") && trimmed.endsWith("|") && !trimmed.startsWith("||") && i + 1 < lines.length && lines[i + 1].trim().startsWith("||")) ||
        trimmed.startsWith("||")
      ) {
        const tableRes = this.consumeTable(lines, i);
        if (tableRes) {
          output.push(tableRes.html);
          i = tableRes.nextIndex;
          continue;
        }
      }

      // Blockquote
      if (trimmed.startsWith(">")) {
        const bqRes = this.consumeBlockquote(lines, i);
        output.push(bqRes.html);
        i = bqRes.nextIndex;
        continue;
      }

      // List item (Namumark requires leading space before * or 1. / a. / A. / i. / I., also support non-indented "* " gracefully if followed by space)
      if (this.matchListLine(line)) {
        const listRes = this.consumeList(lines, i);
        output.push(listRes.html);
        i = listRes.nextIndex;
        continue;
      }

      // Standalone block macros like [목차], [각주], [clearfix], [include(...)]
      if (/^\[(?:목차|tableofcontents)\]$/i.test(trimmed)) {
        output.push(TOC_PLACEHOLDER);
        i++;
        continue;
      }
      if (/^\[(?:각주|footnote)\]$/i.test(trimmed)) {
        if (this.unflushedFootnoteStart < this.footnotes.length) {
          output.push(this.renderFootnotesSection(this.unflushedFootnoteStart));
          this.unflushedFootnoteStart = this.footnotes.length;
        }
        i++;
        continue;
      }
      if (/^\[clearfix\]$/i.test(trimmed)) {
        output.push('<div class="nm-clearfix"></div>');
        i++;
        continue;
      }

      // Indented paragraph (Namumark: leading spaces on non-list line)
      const indentMatch = /^( +)(\S.*)$/.exec(line);
      if (indentMatch && !this.matchListLine(line)) {
        const level = Math.min(8, indentMatch[1].length);
        const bodyHtml = this.parseInline(indentMatch[2]);
        output.push(`<div class="nm-indent" style="padding-left: ${(level * 1.4).toFixed(2)}em">${bodyHtml}</div>`);
        i++;
        continue;
      }

      // Paragraph: gather consecutive normal lines
      const paraLines: string[] = [];
      while (i < lines.length) {
        const cur = lines[i];
        const curTrim = cur.trim();
        if (
          curTrim === "" ||
          curTrim.startsWith("##") ||
          HR_RE.test(curTrim) ||
          (allowSections && HEADING_RE.test(cur)) ||
          curTrim.startsWith("||") ||
          curTrim.startsWith(">") ||
          /^ +\S/.test(cur) ||
          this.matchListLine(cur) ||
          /^\[(?:목차|tableofcontents|각주|footnote|clearfix)\]$/i.test(curTrim)
        ) {
          break;
        }
        // Check if a multi-line {{{ block starts at start of this line
        if (curTrim.startsWith("{{{") && !curTrim.includes("}}}")) {
          break;
        }
        paraLines.push(cur);
        i++;
      }

      if (paraLines.length > 0) {
        const renderedLines = paraLines
          .map((pl) => this.parseInline(pl))
          .filter((rendered) => rendered !== "");
        if (renderedLines.length > 0) {
          const joined = renderedLines.join("<br />");
          // If the rendered content is purely block-level (e.g. an expanded [include(...)])
          if (joined.startsWith('<div class="nm-include-block"') || joined.startsWith('<div class="nm-youtube"')) {
            output.push(joined);
          } else {
            output.push(`<p class="nm-p">${joined}</p>`);
          }
        }
      }
    }

    return output.join("\n");
  }

  private renderHeading(level: number, rawTitle: string, folded: boolean): string {
    // Update hierarchical numbering counters
    const idx = level - 1;
    this.headingCounters[idx]++;
    for (let j = idx + 1; j < 6; j++) {
      this.headingCounters[j] = 0;
    }

    // Build section number omitting leading zero levels
    const firstNonZero = this.headingCounters.findIndex((n) => n > 0);
    const numParts: number[] = [];
    for (let j = Math.max(0, firstNonZero); j <= idx; j++) {
      numParts.push(this.headingCounters[j] || 1);
    }
    const numberStr = numParts.join(".");
    const id = `s-${numberStr}`;
    const titleHtml = this.parseInline(rawTitle);
    const plainText = stripTags(titleHtml);
    const sectionIndex = this.headings.length + 1;

    this.headings.push({
      id,
      number: numberStr,
      level,
      text: plainText,
      html: titleHtml,
      sectionIndex,
      folded,
    });

    const closePrev = this.openSectionDepth > 0 ? "</div>".repeat(this.openSectionDepth) : "";
    this.openSectionDepth = 1;

    const editLink =
      this.options.showSectionEdit && this.options.documentTitle
        ? `<a class="nm-section-edit" href="${escapeAttr(wikiHref(this.options.documentTitle, "/edit"))}?section=${sectionIndex}" title="이 문단 편집">[편집]</a>`
        : "";

    const tag = `h${Math.min(6, Math.max(1, level))}`;
    const collapsedClass = folded ? " is-collapsed" : "";

    return `${closePrev}<${tag} id="${escapeAttr(id)}" class="nm-heading nm-h${level}${collapsedClass}" data-section-toggle="${escapeAttr(id)}"><span class="nm-heading-left"><span class="nm-heading-chevron" aria-hidden="true">▾</span><a class="nm-heading-num" href="#toc">${escapeHtml(numberStr)}.</a><span class="nm-heading-text">${titleHtml}</span></span>${editLink}</${tag}><div class="nm-section-body${collapsedClass}" data-section-body="${escapeAttr(id)}">`;
  }

  private consumeTripleBraceBlock(
    lines: string[],
    startIdx: number,
  ): { html: string; nextIndex: number } | null {
    const startLine = lines[startIdx];
    const leadTrim = startLine.trimStart();
    if (!leadTrim.startsWith("{{{")) return null;

    // Check if it's a single-line inline styled span like {{{+1 big}}} or {{{#red text}}} -> let paragraph handle unless it's #!directive
    const restOfFirst = leadTrim.slice(3);
    const isDirective = /^#!(?:wiki|folding|syntax|html|if)\b/i.test(restOfFirst);

    // Join from startIdx onward and find balanced }}}
    const joined = lines.slice(startIdx).join("\n");
    const openPos = joined.indexOf("{{{");
    const closePos = findBalancedTripleBraces(joined, openPos);
    if (closePos === -1) return null;

    const inner = joined.slice(openPos + 3, closePos);
    const afterClose = joined.slice(closePos + 3);
    const consumedText = joined.slice(0, closePos + 3);
    const consumedNewlines = (consumedText.match(/\n/g) || []).length;

    // If single line and NOT a directive, let paragraph parser handle it inline
    if (consumedNewlines === 0 && !isDirective) {
      return null;
    }

    // Ensure there's nothing substantive after }}} on the closing line (if there is, only treat as block if directive)
    const firstNewlineAfter = afterClose.indexOf("\n");
    const trailingOnCloseLine = (firstNewlineAfter === -1 ? afterClose : afterClose.slice(0, firstNewlineAfter)).trim();
    if (trailingOnCloseLine.length > 0 && !isDirective) {
      return null;
    }

    let nextIndex = startIdx + consumedNewlines + 1;
    if (trailingOnCloseLine.length > 0) {
      lines[startIdx + consumedNewlines] = trailingOnCloseLine;
      nextIndex = startIdx + consumedNewlines;
    }

    // #!if condition\nbody
    const ifMatch = /^#!if\s+([^\n]+)\n?([\s\S]*)$/i.exec(inner);
    if (ifMatch) {
      const condExpr = ifMatch[1].trim();
      const bodyRaw = ifMatch[2] || "";
      const passed = this.evaluateIfCondition(condExpr);
      return {
        html: passed ? this.parseBlocks(bodyRaw, false) : "",
        nextIndex,
      };
    }

    // #!folding [title]\nbody
    const foldingMatch = /^#!folding(?:\s+([^\n]*))?\n?([\s\S]*)$/i.exec(inner);
    if (foldingMatch) {
      const titleRaw = (foldingMatch[1] || "펼치기 · 접기").trim() || "펼치기 · 접기";
      const bodyRaw = foldingMatch[2] || "";
      const titleHtml = this.parseInline(titleRaw);
      const bodyHtml = this.parseBlocks(bodyRaw, false);
      return {
        html: `<details class="nm-folding"><summary class="nm-folding-summary">${titleHtml}</summary><div class="nm-folding-body">${bodyHtml}</div></details>`,
        nextIndex,
      };
    }

    // #!wiki [style="..."] [dark-style="..."]\nbody
    const wikiMatch = /^#!wiki(?:\s+([^\n]*))?\n?([\s\S]*)$/i.exec(inner);
    if (wikiMatch) {
      const header = (wikiMatch[1] || "").trim();
      const bodyRaw = wikiMatch[2] || "";
      const classes = ["nm-wiki-block"];
      const styles: string[] = [];

      const lightStyleMatch = /(?:^|\s)style\s*=\s*"([^"]*)"/i.exec(header) || /(?:^|\s)style\s*=\s*'([^']*)'/i.exec(header);
      if (lightStyleMatch) {
        const safe = sanitizeInlineStyle(lightStyleMatch[1]);
        if (safe) styles.push(safe);
      }

      const darkStyleMatch = /dark-style\s*=\s*"([^"]*)"/i.exec(header) || /dark-style\s*=\s*'([^']*)'/i.exec(header);
      if (darkStyleMatch) {
        const safeDark = sanitizeInlineStyle(darkStyleMatch[1]);
        if (safeDark) {
          for (const decl of safeDark.split(";")) {
            const c = decl.indexOf(":");
            if (c <= 0) continue;
            const p = decl.slice(0, c).trim().toLowerCase();
            const v = decl.slice(c + 1).trim();
            if (p === "color") {
              classes.push("nm-wiki-dark-color");
              styles.push(`--nm-wd-color: ${v}`);
            } else if (p === "background-color" || p === "background") {
              classes.push("nm-wiki-dark-bg");
              styles.push(`--nm-wd-bg: ${v}`);
            } else if (p === "border-color") {
              classes.push("nm-wiki-dark-border");
              styles.push(`--nm-wd-border: ${v}`);
            }
          }
        }
      }

      const bodyHtml = this.parseBlocks(bodyRaw, false);
      const styleAttr = styles.length > 0 ? ` style="${escapeAttr(styles.join("; "))}"` : "";
      return {
        html: `<div class="${classes.join(" ")}"${styleAttr}>${bodyHtml}</div>`,
        nextIndex,
      };
    }

    // #!syntax lang\ncode
    const syntaxMatch = /^#!syntax(?:\s+([a-zA-Z0-9_+#.-]+))?\n?([\s\S]*)$/i.exec(inner);
    if (syntaxMatch) {
      const lang = (syntaxMatch[1] || "text").toLowerCase();
      const code = (syntaxMatch[2] || "").replace(/^\n/, "").replace(/\n$/, "");
      const highlighted = highlightCode(code, lang);
      return {
        html: `<div class="nm-code-block"><div class="nm-code-header"><span class="nm-code-lang">${escapeHtml(lang)}</span><button type="button" class="nm-code-copy" data-copy-code="${escapeAttr(code)}">복사</button></div><pre class="nm-code-pre"><code class="language-${escapeAttr(lang)}">${highlighted}</code></pre></div>`,
        nextIndex,
      };
    }

    // #!html -> safely escaped code notice (to prevent XSS while informing authors)
    const htmlMatch = /^#!html\s*\n?([\s\S]*)$/i.exec(inner);
    if (htmlMatch) {
      const rawHtml = (htmlMatch[1] || "").trim();
      return {
        html: `<div class="nm-raw-html-notice"><code>${escapeHtml(rawHtml)}</code></div>`,
        nextIndex,
      };
    }

    // Plain multi-line {{{ raw }}} block
    const rawContent = inner.replace(/^\n/, "").replace(/\n$/, "");
    return {
      html: `<pre class="nm-raw-block"><code>${escapeHtml(rawContent)}</code></pre>`,
      nextIndex,
    };
  }

  private consumeTable(
    lines: string[],
    startIdx: number,
  ): { html: string; nextIndex: number } | null {
    let i = startIdx;
    let caption: string | null = null;

    // Optional |caption| line
    const firstTrim = lines[i].trim();
    if (firstTrim.startsWith("|") && firstTrim.endsWith("|") && !firstTrim.startsWith("||")) {
      caption = firstTrim.slice(1, -1).trim();
      i++;
    }

    // Gather logical table rows (a row starts with || and ends with ||; handle multi-line cells)
    const rawRows: string[] = [];
    while (i < lines.length) {
      const curTrim = lines[i].trim();
      if (!curTrim.startsWith("||")) break;

      let rowBuf = curTrim;
      while (!rowBuf.endsWith("||") && i + 1 < lines.length) {
        i++;
        rowBuf += "\n" + lines[i].trimEnd();
      }
      rawRows.push(rowBuf);
      i++;
    }

    if (rawRows.length === 0) return null;

    let tableWidth: string | null = null;
    let tableAlign: "left" | "center" | "right" | null = null;
    let tableTextAlign: "left" | "center" | "right" | null = null;
    let tableBgLight: string | null = null;
    let tableBgDark: string | null = null;
    let tableBorderLight: string | null = null;
    let tableBorderDark: string | null = null;
    let tableColorLight: string | null = null;
    let tableColorDark: string | null = null;
    const colBgMap = new Map<number, { light: string; dark: string | null }>();
    const colColorMap = new Map<number, { light: string; dark: string | null }>();
    const colAlignMap = new Map<number, "left" | "center" | "right">();
    const colKeepallSet = new Set<number>();

    const parsedRows: (ParsedTableRow & {
      rowTextAlign: "left" | "center" | "right" | null;
      rowKeepall: boolean;
    })[] = [];

    for (const rawRow of rawRows) {
      const rowObj: ParsedTableRow & {
        rowTextAlign: "left" | "center" | "right" | null;
        rowKeepall: boolean;
      } = {
        cells: [],
        rowbgcolor: null,
        rowbgcolorDark: null,
        rowcolor: null,
        rowcolorDark: null,
        rowTextAlign: null,
        rowKeepall: false,
      };

      // Split row into cells respecting || delimiters (and consecutive |||| for colspan)
      // Strip trailing ||
      const body = rawRow.endsWith("||") ? rawRow.slice(0, -2) : rawRow;
      let pos = 0;
      let colCursor = 0;

      while (pos < body.length) {
        if (!body.startsWith("||", pos)) break;

        // Count consecutive || pairs -> colspan
        let pipes = 0;
        while (body.startsWith("||", pos)) {
          pipes++;
          pos += 2;
        }
        let colspan = pipes;

        // Read cell content until next || (not inside {{{...}}}, [[...]], or backslash-escaped)
        const cellStart = pos;
        while (pos < body.length) {
          if (body[pos] === "\\" && pos + 1 < body.length) {
            pos += 2;
            continue;
          }
          if (body.startsWith("{{{", pos)) {
            const endB = findBalancedTripleBraces(body, pos);
            if (endB !== -1) {
              pos = endB + 3;
              continue;
            }
          }
          if (body.startsWith("[[", pos)) {
            const endL = body.indexOf("]]", pos + 2);
            if (endL !== -1) {
              pos = endL + 2;
              continue;
            }
          }
          if (body.startsWith("||", pos)) {
            break;
          }
          pos++;
        }

        let cellRaw = body.slice(cellStart, pos);

        // Parse leading <...> cell & table directives
        let rowspan = 1;
        let align: "left" | "center" | "right" | null = null;
        let valign: "top" | "middle" | "bottom" | null = null;
        let bgcolor: string | null = null;
        let bgcolorDark: string | null = null;
        let color: string | null = null;
        let colorDark: string | null = null;
        let width: string | null = null;
        let height: string | null = null;
        let nopad = false;
        let keepall = false;

        while (cellRaw.startsWith("<")) {
          const closeAngle = cellRaw.indexOf(">");
          if (closeAngle === -1) break;
          const token = cellRaw.slice(1, closeAngle).trim();
          let matched = true;

          if (/^-(\d+)$/.test(token)) {
            colspan = Math.max(1, Number(token.slice(1)));
          } else if (/^\|(\d+)$/.test(token)) {
            rowspan = Math.max(1, Number(token.slice(1)));
            valign = "middle";
          } else if (/^\^\|(\d+)$/.test(token)) {
            rowspan = Math.max(1, Number(token.slice(2)));
            valign = "top";
          } else if (/^v\|(\d+)$/i.test(token)) {
            rowspan = Math.max(1, Number(token.slice(2)));
            valign = "bottom";
          } else if (token === "^") {
            valign = "top";
          } else if (token === "v" || token === "V") {
            valign = "bottom";
          } else if (token === "(") {
            align = "left";
          } else if (token === ":") {
            align = "center";
          } else if (token === ")") {
            align = "right";
          } else if (token.toLowerCase() === "nopad") {
            nopad = true;
          } else if (token.toLowerCase() === "keepall") {
            keepall = true;
          } else if (token.toLowerCase() === "rowkeepall") {
            rowObj.rowKeepall = true;
          } else if (token.toLowerCase() === "colkeepall") {
            colKeepallSet.add(colCursor);
          } else if (token.startsWith("#")) {
            const parsed = parseDualColor(token);
            if (parsed) {
              bgcolor = parsed.light;
              bgcolorDark = parsed.dark;
            } else {
              matched = false;
            }
          } else if (/^([a-zA-Z]+)\s*=\s*(.+)$/.test(token)) {
            const [, rawKey, rawVal] = /^([a-zA-Z]+)\s*=\s*(.+)$/.exec(token)!;
            const key = rawKey.toLowerCase();
            const val = rawVal.trim().replace(/^["']|["']$/g, "");

            if (key === "bgcolor") {
              const c = parseDualColor(val);
              if (c) {
                bgcolor = c.light;
                bgcolorDark = c.dark;
              }
            } else if (key === "color") {
              const c = parseDualColor(val);
              if (c) {
                color = c.light;
                colorDark = c.dark;
              }
            } else if (key === "rowbgcolor") {
              const c = parseDualColor(val);
              if (c) {
                rowObj.rowbgcolor = c.light;
                rowObj.rowbgcolorDark = c.dark;
              }
            } else if (key === "rowcolor") {
              const c = parseDualColor(val);
              if (c) {
                rowObj.rowcolor = c.light;
                rowObj.rowcolorDark = c.dark;
              }
            } else if (key === "rowtextalign") {
              if (val === "left" || val === "center" || val === "right") {
                rowObj.rowTextAlign = val;
              }
            } else if (key === "colbgcolor") {
              const c = parseDualColor(val);
              if (c) colBgMap.set(colCursor, c);
            } else if (key === "colcolor") {
              const c = parseDualColor(val);
              if (c) colColorMap.set(colCursor, c);
            } else if (key === "coltextalign") {
              if (val === "left" || val === "center" || val === "right") {
                colAlignMap.set(colCursor, val);
              }
            } else if (key === "width") {
              width = sanitizeSize(val);
            } else if (key === "height") {
              height = sanitizeSize(val);
            } else if (key === "tablewidth") {
              tableWidth = sanitizeSize(val);
            } else if (key === "tablealign") {
              if (val === "left" || val === "center" || val === "right") {
                tableAlign = val;
              }
            } else if (key === "tabletextalign") {
              if (val === "left" || val === "center" || val === "right") {
                tableTextAlign = val;
              }
            } else if (key === "tablebgcolor") {
              const c = parseDualColor(val);
              if (c) {
                tableBgLight = c.light;
                tableBgDark = c.dark;
              }
            } else if (key === "tablebordercolor") {
              const c = parseDualColor(val);
              if (c) {
                tableBorderLight = c.light;
                tableBorderDark = c.dark;
              }
            } else if (key === "tablecolor") {
              const c = parseDualColor(val);
              if (c) {
                tableColorLight = c.light;
                tableColorDark = c.dark;
              }
            } else {
              matched = false;
            }
          } else {
            matched = false;
          }

          if (!matched) break;
          cellRaw = cellRaw.slice(closeAngle + 1);
        }

        let effectiveAlign = align ?? rowObj.rowTextAlign ?? colAlignMap.get(colCursor) ?? tableTextAlign;

        // Auto alignment by spaces only when no explicit cell/row/col/table alignment was specified
        if (!effectiveAlign && cellRaw.length > 0) {
          const leadSpace = cellRaw.startsWith(" ");
          const trailSpace = cellRaw.endsWith(" ");
          if (leadSpace && trailSpace) effectiveAlign = "center";
          else if (leadSpace && !trailSpace) effectiveAlign = "right";
          else if (!leadSpace && trailSpace) effectiveAlign = "left";
        }

        rowObj.cells.push({
          rawContent: cellRaw.trim(),
          colspan,
          rowspan,
          align: effectiveAlign,
          valign,
          bgcolor,
          bgcolorDark,
          color,
          colorDark,
          width,
          height,
          nopad,
          keepall,
          colIndex: colCursor,
        });
        colCursor += colspan;
      }

      if (rowObj.cells.length > 0) {
        parsedRows.push(rowObj);
      }
    }

    const tableClasses = ["nm-table"];
    const tableStyles: string[] = [];
    if (tableWidth) tableStyles.push(`width: ${tableWidth}`);
    buildDualColorStyle("background-color", tableBgLight, tableBgDark, tableClasses, tableStyles);
    buildDualColorStyle("color", tableColorLight, tableColorDark, tableClasses, tableStyles);
    if (tableBorderLight) {
      tableStyles.push(`--nm-table-border: ${tableBorderLight}`);
      if (tableBorderDark) {
        tableStyles.push(`--nm-table-border-dark: ${tableBorderDark}`);
        tableClasses.push("nm-dual-border");
      }
    }

    const wrapClass = tableAlign ? `nm-table-wrap nm-table-align-${tableAlign}` : "nm-table-wrap";
    const styleAttr = tableStyles.length > 0 ? ` style="${escapeAttr(tableStyles.join("; "))}"` : "";

    const rowsHtml = parsedRows
      .map((row) => {
        const cellsHtml = row.cells
          .map((cell) => {
            const cellClasses: string[] = ["nm-td"];
            const cellStyles: string[] = [];

            if (cell.keepall || row.rowKeepall || colKeepallSet.has(cell.colIndex)) {
              cellClasses.push("nm-keepall");
            }

            const colBg = colBgMap.get(cell.colIndex);
            const colClr = colColorMap.get(cell.colIndex);

            const bgL = cell.bgcolor ?? row.rowbgcolor ?? colBg?.light ?? null;
            const bgD = cell.bgcolor ? cell.bgcolorDark : row.rowbgcolor ? row.rowbgcolorDark : colBg?.dark ?? null;
            const clrL = cell.color ?? row.rowcolor ?? colClr?.light ?? null;
            const clrD = cell.color ? cell.colorDark : row.rowcolor ? row.rowcolorDark : colClr?.dark ?? null;

            buildDualColorStyle("background-color", bgL, bgD, cellClasses, cellStyles);
            buildDualColorStyle("color", clrL, clrD, cellClasses, cellStyles);

            if (cell.align) cellStyles.push(`text-align: ${cell.align}`);
            if (cell.valign) cellStyles.push(`vertical-align: ${cell.valign}`);
            if (cell.width) cellStyles.push(`width: ${cell.width}`);
            if (cell.height) cellStyles.push(`height: ${cell.height}`);
            if (cell.nopad) cellStyles.push("padding: 0");

            const attrs: string[] = [`class="${cellClasses.join(" ")}"`];
            if (cell.colspan > 1) attrs.push(`colspan="${cell.colspan}"`);
            if (cell.rowspan > 1) attrs.push(`rowspan="${cell.rowspan}"`);
            if (cellStyles.length > 0) attrs.push(`style="${escapeAttr(cellStyles.join("; "))}"`);

            const innerHtml = cell.rawContent.includes("\n")
              ? this.parseBlocks(cell.rawContent, false)
              : this.parseInline(cell.rawContent);

            return `<td ${attrs.join(" ")}>${innerHtml}</td>`;
          })
          .join("");
        return `<tr>${cellsHtml}</tr>`;
      })
      .join("\n");

    const captionHtml = caption ? `<caption class="nm-table-caption">${this.parseInline(caption)}</caption>` : "";

    return {
      html: `<div class="${wrapClass}"><table class="${tableClasses.join(" ")}"${styleAttr}>${captionHtml}<tbody>${rowsHtml}</tbody></table></div>`,
      nextIndex: i,
    };
  }

  private consumeBlockquote(lines: string[], startIdx: number): { html: string; nextIndex: number } {
    const innerLines: string[] = [];
    let i = startIdx;
    while (i < lines.length && lines[i].trimStart().startsWith(">")) {
      const stripped = lines[i].trimStart().replace(/^>\s?/, "");
      innerLines.push(stripped);
      i++;
    }
    const innerHtml = this.parseBlocks(innerLines.join("\n"), false);
    return {
      html: `<blockquote class="nm-quote">${innerHtml}</blockquote>`,
      nextIndex: i,
    };
  }

  private matchListLine(line: string): {
    indent: number;
    ordered: boolean;
    listType: string;
    startNum: number | null;
    content: string;
  } | null {
    // Namumark lists: " * item", "  * item", " 1. item", " 1.#5 item", " a. item", " A. item", " i. item", " I. item"
    // Also tolerate 0-indent "* item" for ergonomics
    const ulMatch = /^(\s*)\*\s+(.*)$/.exec(line);
    if (ulMatch) {
      return {
        indent: Math.max(1, ulMatch[1].length),
        ordered: false,
        listType: "disc",
        startNum: null,
        content: ulMatch[2],
      };
    }

    const olMatch = /^(\s+)(1|a|A|i|I)\.(?:#(\d+))?\s+(.*)$/.exec(line);
    if (olMatch) {
      const marker = olMatch[2];
      const listType =
        marker === "1"
          ? "decimal"
          : marker === "a"
            ? "lower-alpha"
            : marker === "A"
              ? "upper-alpha"
              : marker === "i"
                ? "lower-roman"
                : "upper-roman";
      return {
        indent: olMatch[1].length,
        ordered: true,
        listType,
        startNum: olMatch[3] ? Number(olMatch[3]) : null,
        content: olMatch[4],
      };
    }

    return null;
  }

  private consumeList(lines: string[], startIdx: number): { html: string; nextIndex: number } {
    interface ListFrame {
      indent: number;
      ordered: boolean;
      tag: "ul" | "ol";
    }

    const stack: ListFrame[] = [];
    const out: string[] = [];
    let i = startIdx;

    while (i < lines.length) {
      const m = this.matchListLine(lines[i]);
      if (!m) break;

      while (stack.length > 0 && stack[stack.length - 1].indent > m.indent) {
        const closed = stack.pop()!;
        out.push(`</li></${closed.tag}>`);
      }

      const top = stack[stack.length - 1];
      if (!top || top.indent < m.indent) {
        const tag = m.ordered ? "ol" : "ul";
        const typeAttr = m.ordered ? ` style="list-style-type: ${m.listType}"` : "";
        const startAttr = m.ordered && m.startNum ? ` start="${m.startNum}"` : "";
        out.push(`<${tag} class="nm-list nm-${tag}"${typeAttr}${startAttr}><li>${this.parseInline(m.content)}`);
        stack.push({ indent: m.indent, ordered: m.ordered, tag });
      } else if (top.ordered !== m.ordered) {
        const closed = stack.pop()!;
        out.push(`</li></${closed.tag}>`);
        const tag = m.ordered ? "ol" : "ul";
        const typeAttr = m.ordered ? ` style="list-style-type: ${m.listType}"` : "";
        const startAttr = m.ordered && m.startNum ? ` start="${m.startNum}"` : "";
        out.push(`<${tag} class="nm-list nm-${tag}"${typeAttr}${startAttr}><li>${this.parseInline(m.content)}`);
        stack.push({ indent: m.indent, ordered: m.ordered, tag });
      } else {
        out.push(`</li><li>${this.parseInline(m.content)}`);
      }

      i++;
    }

    while (stack.length > 0) {
      const closed = stack.pop()!;
      out.push(`</li></${closed.tag}>`);
    }

    return { html: out.join(""), nextIndex: i };
  }

  public parseInline(text: string): string {
    let out = "";
    let i = 0;

    while (i < text.length) {
      // Backslash escape
      if (text[i] === "\\" && i + 1 < text.length) {
        out += escapeHtml(text[i + 1]);
        i += 2;
        continue;
      }

      // Inline triple braces {{{...}}}
      if (text.startsWith("{{{", i)) {
        const end = findBalancedTripleBraces(text, i);
        if (end !== -1) {
          const inner = text.slice(i + 3, end);
          out += this.renderInlineBraces(inner);
          i = end + 3;
          continue;
        }
      }

      // Inline <math>...</math> LaTeX expression
      if (text.slice(i, i + 6).toLowerCase() === "<math>") {
        const lowerRest = text.slice(i + 6).toLowerCase();
        const closeRel = lowerRest.indexOf("</math>");
        if (closeRel !== -1) {
          const tex = text.slice(i + 6, i + 6 + closeRel).trim();
          out += this.renderMath(tex);
          i = i + 6 + closeRel + 7;
          continue;
        }
      }

      // Links [[...]]
      if (text.startsWith("[[", i)) {
        const end = this.findClosingDoubleBracket(text, i + 2);
        if (end !== -1) {
          const inner = text.slice(i + 2, end);
          out += this.renderLink(inner);
          i = end + 2;
          continue;
        }
      }

      // Footnotes [*...]
      if (text.startsWith("[*", i)) {
        const end = findBalancedBrackets(text, i, "[", "]");
        if (end !== -1) {
          const inner = text.slice(i + 2, end);
          out += this.renderFootnoteTrigger(inner);
          i = end + 1;
          continue;
        }
      }

      // Macros [...]
      if (text[i] === "[") {
        const end = findBalancedBrackets(text, i, "[", "]");
        if (end !== -1) {
          const macroBody = text.slice(i + 1, end);
          const rendered = this.tryRenderMacro(macroBody);
          if (rendered !== null) {
            out += rendered;
            i = end + 1;
            continue;
          }
        }
      }

      // Bold + Italic '''''...'''''
      if (text.startsWith("'''''", i)) {
        const end = text.indexOf("'''''", i + 5);
        if (end !== -1) {
          out += `<strong><em>${this.parseInline(text.slice(i + 5, end))}</em></strong>`;
          i = end + 5;
          continue;
        }
      }

      // Bold '''...'''
      if (text.startsWith("'''", i)) {
        const end = text.indexOf("'''", i + 3);
        if (end !== -1) {
          out += `<strong>${this.parseInline(text.slice(i + 3, end))}</strong>`;
          i = end + 3;
          continue;
        }
      }

      // Italic ''...''
      if (text.startsWith("''", i)) {
        const end = text.indexOf("''", i + 2);
        if (end !== -1) {
          out += `<em>${this.parseInline(text.slice(i + 2, end))}</em>`;
          i = end + 2;
          continue;
        }
      }

      // Strikethrough ~~...~~ or --...--
      if (text.startsWith("~~", i)) {
        const end = text.indexOf("~~", i + 2);
        if (end !== -1) {
          out += `<del class="nm-del">${this.parseInline(text.slice(i + 2, end))}</del>`;
          i = end + 2;
          continue;
        }
      }
      if (text.startsWith("--", i)) {
        const end = text.indexOf("--", i + 2);
        if (end !== -1) {
          out += `<del class="nm-del">${this.parseInline(text.slice(i + 2, end))}</del>`;
          i = end + 2;
          continue;
        }
      }

      // Underline __...__
      if (text.startsWith("__", i)) {
        const end = text.indexOf("__", i + 2);
        if (end !== -1) {
          out += `<u class="nm-u">${this.parseInline(text.slice(i + 2, end))}</u>`;
          i = end + 2;
          continue;
        }
      }

      // Superscript ^^...^^
      if (text.startsWith("^^", i)) {
        const end = text.indexOf("^^", i + 2);
        if (end !== -1) {
          out += `<sup class="nm-sup">${this.parseInline(text.slice(i + 2, end))}</sup>`;
          i = end + 2;
          continue;
        }
      }

      // Subscript ,,...,,
      if (text.startsWith(",,", i)) {
        const end = text.indexOf(",,", i + 2);
        if (end !== -1) {
          out += `<sub class="nm-sub">${this.parseInline(text.slice(i + 2, end))}</sub>`;
          i = end + 2;
          continue;
        }
      }

      out += escapeHtml(text[i]);
      i++;
    }

    return out;
  }

  private findClosingDoubleBracket(text: string, start: number): number {
    let i = start;
    while (i < text.length - 1) {
      if (text[i] === "\\" && i + 1 < text.length) {
        i += 2;
        continue;
      }
      if (text.startsWith("{{{", i)) {
        const endB = findBalancedTripleBraces(text, i);
        if (endB !== -1) {
          i = endB + 3;
          continue;
        }
      }
      if (text[i] === "]" && text[i + 1] === "]") {
        return i;
      }
      i++;
    }
    return -1;
  }

  private renderInlineBraces(inner: string): string {
    // Font size: {{{+1 .. +5 text}}} or {{{-1 .. -5 text}}}
    const sizeMatch = /^([+-][1-5])\s+([\s\S]+)$/.exec(inner);
    if (sizeMatch) {
      const sizeKey = sizeMatch[1];
      const scaleMap: Record<string, string> = {
        "+1": "1.15em",
        "+2": "1.32em",
        "+3": "1.52em",
        "+4": "1.78em",
        "+5": "2.1em",
        "-1": "0.9em",
        "-2": "0.82em",
        "-3": "0.75em",
        "-4": "0.68em",
        "-5": "0.62em",
      };
      const fontSize = scaleMap[sizeKey] || "1em";
      return `<span class="nm-size" style="font-size: ${fontSize}">${this.parseInline(sizeMatch[2])}</span>`;
    }

    // Color: {{{#color text}}} or {{{#light,#dark text}}}
    const colorMatch = /^#([^\s]+)\s+([\s\S]+)$/.exec(inner);
    if (colorMatch) {
      const parsed = parseDualColor(colorMatch[1].startsWith("#") ? colorMatch[1] : `#${colorMatch[1]}`);
      // Also try named colors like {{{#red text}}}
      const colorVal = parsed || parseDualColor(colorMatch[1]);
      if (colorVal) {
        const classes: string[] = [];
        const styles: string[] = [];
        buildDualColorStyle("color", colorVal.light, colorVal.dark, classes, styles);
        const classAttr = classes.length > 0 ? ` class="${classes.join(" ")}"` : "";
        return `<span${classAttr} style="${escapeAttr(styles.join("; "))}">${this.parseInline(colorMatch[2])}</span>`;
      }
    }

    // Inline #!if condition\nbody (e.g., inside table cells or paragraphs)
    const inlineIfMatch = /^#!if\s+([^\n]+)\n([\s\S]*)$/i.exec(inner);
    if (inlineIfMatch) {
      const passed = this.evaluateIfCondition(inlineIfMatch[1].trim());
      if (!passed) return "";
      const bodyRaw = inlineIfMatch[2] || "";
      return bodyRaw.includes("\n") ? this.parseBlocks(bodyRaw, false) : this.parseInline(bodyRaw.trim());
    }

    // Inline #!folding title\nbody (e.g., inside table cells)
    const inlineFoldMatch = /^#!folding(?:\s+([^\n]*))?\n([\s\S]*)$/i.exec(inner);
    if (inlineFoldMatch) {
      const titleRaw = (inlineFoldMatch[1] || "펼치기 · 접기").trim() || "펼치기 · 접기";
      const bodyRaw = inlineFoldMatch[2] || "";
      const titleHtml = this.parseInline(titleRaw);
      const bodyHtml = this.parseBlocks(bodyRaw, false);
      return `<details class="nm-folding"><summary class="nm-folding-summary">${titleHtml}</summary><div class="nm-folding-body">${bodyHtml}</div></details>`;
    }

    // Inline #!wiki [style="..."] [dark-style="..."] body
    const inlineWikiMatch = /^#!wiki\s+([^\n]*?)(?:\n([\s\S]*)|(?<=["'])\s+([\s\S]+))$/i.exec(inner);
    if (inlineWikiMatch) {
      const header = inlineWikiMatch[1] || "";
      const bodyRaw = inlineWikiMatch[2] ?? inlineWikiMatch[3] ?? "";
      const classes = ["nm-inline-wiki"];
      const styles: string[] = [];

      const lightStyleMatch =
        /(?:^|\s)style\s*=\s*"([^"]*)"/i.exec(header) ||
        /(?:^|\s)style\s*=\s*'([^']*)'/i.exec(header);
      if (lightStyleMatch) {
        const safe = sanitizeInlineStyle(lightStyleMatch[1]);
        if (safe) styles.push(safe);
      }

      const darkStyleMatch =
        /dark-style\s*=\s*"([^"]*)"/i.exec(header) ||
        /dark-style\s*=\s*'([^']*)'/i.exec(header);
      if (darkStyleMatch) {
        const safeDark = sanitizeInlineStyle(darkStyleMatch[1]);
        if (safeDark) {
          for (const decl of safeDark.split(";")) {
            const c = decl.indexOf(":");
            if (c <= 0) continue;
            const p = decl.slice(0, c).trim().toLowerCase();
            const v = decl.slice(c + 1).trim();
            if (p === "color") {
              classes.push("nm-wiki-dark-color");
              styles.push(`--nm-wd-color: ${v}`);
            } else if (p === "background-color" || p === "background") {
              classes.push("nm-wiki-dark-bg");
              styles.push(`--nm-wd-bg: ${v}`);
            } else if (p === "border-color") {
              classes.push("nm-wiki-dark-border");
              styles.push(`--nm-wd-border: ${v}`);
            }
          }
        }
      }

      const styleAttr = styles.length > 0 ? ` style="${escapeAttr(styles.join("; "))}"` : "";
      const renderedBody = bodyRaw.includes("\n")
        ? this.parseBlocks(bodyRaw, false)
        : this.parseInline(bodyRaw);
      return `<span class="${classes.join(" ")}"${styleAttr}>${renderedBody}</span>`;
    }

    // Raw literal / inline code
    return `<code class="nm-inline-code">${escapeHtml(inner)}</code>`;
  }

  private renderLink(inner: string): string {
    // Split target|label at first unescaped | outside {{{...}}}
    let pipeIdx = -1;
    for (let i = 0; i < inner.length; i++) {
      if (inner[i] === "\\" && i + 1 < inner.length) {
        i++;
        continue;
      }
      if (inner.startsWith("{{{", i)) {
        const endB = findBalancedTripleBraces(inner, i);
        if (endB !== -1) {
          i = endB + 2;
          continue;
        }
      }
      if (inner[i] === "|") {
        pipeIdx = i;
        break;
      }
    }

    const rawTarget = (pipeIdx === -1 ? inner : inner.slice(0, pipeIdx)).trim();
    const rawLabel = pipeIdx === -1 ? null : inner.slice(pipeIdx + 1);

    // Category tag: [[분류:이름]] or [[분류:이름#blur]]
    if (rawTarget.startsWith("분류:")) {
      const catRaw = rawTarget.slice(3).trim();
      const isBlur = /#blur$/i.test(catRaw);
      const catName = normalizeTitle(catRaw.replace(/#blur$/i, ""));
      if (catName) {
        const prevBlur = this.categories.get(catName) ?? false;
        this.categories.set(catName, prevBlur || isBlur);
      }
      return "";
    }

    // Explicit link to category: [[:분류:이름]]
    const isEscapedColon = rawTarget.startsWith(":");
    const target = isEscapedColon ? rawTarget.slice(1).trim() : rawTarget;

    // File / image link: [[파일:파일명.png|width=300&align=center]] or [[파일:https://...|width=300]]
    if (!isEscapedColon && (target.startsWith("파일:") || target.startsWith("외부이미지:"))) {
      const imgTarget = target.replace(/^(?:파일:|외부이미지:)/, "").trim();
      let safeSrc = sanitizeExternalUrl(imgTarget);
      if (!safeSrc && target.startsWith("파일:") && this.options.resolveFileUrl) {
        const localUrl = this.options.resolveFileUrl(imgTarget);
        if (localUrl) safeSrc = sanitizeExternalUrl(localUrl);
      }
      if (safeSrc) {
        const imgClasses = ["nm-image"];
        const imgStyles: string[] = [];
        let alt = imgTarget;
        if (rawLabel) {
          const opts = rawLabel.split("&");
          for (const opt of opts) {
            const eqIdx = opt.indexOf("=");
            if (eqIdx > 0) {
              const key = opt.slice(0, eqIdx).trim().toLowerCase();
              const rawVal = opt.slice(eqIdx + 1).trim();
              if (key === "width") {
                const val = sanitizeSize(rawVal);
                if (val) imgStyles.push(`width: ${val}`);
              } else if (key === "height") {
                const val = sanitizeSize(rawVal);
                if (val) imgStyles.push(`height: ${val}`);
              } else if (key === "border-radius") {
                const val = sanitizeSize(rawVal);
                if (val) imgStyles.push(`border-radius: ${val}`);
              } else if (key === "align" && /^(left|center|right)$/i.test(rawVal)) {
                imgClasses.push(`nm-img-align-${rawVal.toLowerCase()}`);
              } else if (key === "theme" && /^(light|dark)$/i.test(rawVal)) {
                imgClasses.push(`nm-theme-${rawVal.toLowerCase()}`);
              } else if (key === "bgcolor") {
                const c = parseDualColor(rawVal);
                if (c) buildDualColorStyle("background-color", c.light, c.dark, imgClasses, imgStyles);
              }
            } else if (opt.trim()) {
              alt = opt.trim();
            }
          }
        }
        const styleAttr = imgStyles.length > 0 ? ` style="${escapeAttr(imgStyles.join("; "))}"` : "";
        return `<img class="${imgClasses.join(" ")}" src="${escapeAttr(safeSrc)}" alt="${escapeAttr(alt)}" loading="lazy"${styleAttr} />`;
      }
    }

    // Block dangerous URI schemes explicitly
    if (/^(?:javascript|vbscript|data):/i.test(target)) {
      return rawLabel !== null ? this.parseInline(rawLabel) : escapeHtml(target);
    }

    // External URL: [[https://...|label]]
    if (/^https?:\/\//i.test(target)) {
      const safeUrl = sanitizeExternalUrl(target);
      if (!safeUrl) return escapeHtml(`[[${inner}]]`);
      const labelHtml = rawLabel !== null ? this.parseInline(rawLabel) : escapeHtml(target);
      return `<a class="wiki-link-external" href="${escapeAttr(safeUrl)}" target="_blank" rel="noopener noreferrer">${labelHtml}<span class="nm-ext-icon" aria-hidden="true">↗</span></a>`;
    }

    // Anchor-only link: [[#s-1.2|label]]
    if (target.startsWith("#")) {
      const anchor = target.slice(1);
      const labelHtml = rawLabel !== null ? this.parseInline(rawLabel) : escapeHtml(target);
      return `<a class="wiki-link" href="#${escapeAttr(anchor)}">${labelHtml}</a>`;
    }

    // Internal wiki document link (with optional #anchor)
    const hashIdx = target.indexOf("#");
    const docPart = hashIdx === -1 ? target : target.slice(0, hashIdx);
    const anchorPart = hashIdx === -1 ? "" : target.slice(hashIdx + 1);
    const resolvedTitle = resolveRelativeTitle(docPart, this.options.documentTitle);

    if (!resolvedTitle) {
      return escapeHtml(`[[${inner}]]`);
    }

    this.links.add(resolvedTitle);
    const href = `${wikiHref(resolvedTitle)}${anchorPart ? `#${encodeURIComponent(anchorPart)}` : ""}`;
    const labelHtml = rawLabel !== null ? this.parseInline(rawLabel) : escapeHtml(target);

    const isMissing =
      this.options.existingTitles !== undefined &&
      !this.options.existingTitles.has(resolvedTitle) &&
      !resolvedTitle.startsWith("분류:");

    const linkClass = isMissing ? "wiki-link wiki-link-missing" : "wiki-link";
    return `<a class="${linkClass}" href="${escapeAttr(href)}" title="${escapeAttr(resolvedTitle)}">${labelHtml}</a>`;
  }

  private renderFootnoteTrigger(inner: string): string {
    // Forms:
    // [* content] -> space after * means anonymous numbered footnote
    // [*name content] -> named footnote definition
    // [*name] -> reference to existing named footnote
    let label = "";
    let body = "";

    if (inner.startsWith(" ") || inner === "") {
      this.autoFootnoteNum++;
      label = String(this.autoFootnoteNum);
      body = inner.trim();
    } else {
      const spaceIdx = inner.search(/\s/);
      if (spaceIdx === -1) {
        // Reuse existing named footnote
        label = inner.trim();
        const existing = this.footnoteByName.get(label);
        if (existing) {
          existing.refCount++;
          const refId = `rfn-${existing.id}-${existing.refCount}`;
          return `<sup class="nm-fn-wrap"><a id="${escapeAttr(refId)}" class="nm-fn-ref" href="#${escapeAttr(existing.id)}" data-fn-id="${escapeAttr(existing.id)}" data-fn-label="${escapeAttr(existing.label)}" data-fn-html="${escapeAttr(existing.html)}">[${escapeHtml(existing.label)}]</a></sup>`;
        }
        body = "";
      } else {
        label = inner.slice(0, spaceIdx).trim();
        body = inner.slice(spaceIdx + 1).trim();
      }
    }

    const bodyHtml = this.parseInline(body);
    const id = `fn-${this.footnotes.length + 1}`;
    const item: FootnoteItem = {
      id,
      label,
      html: bodyHtml,
      refCount: 1,
    };
    this.footnotes.push(item);
    if (!this.footnoteByName.has(label)) {
      this.footnoteByName.set(label, item);
    }

    const refId = `rfn-${id}-1`;
    return `<sup class="nm-fn-wrap"><a id="${escapeAttr(refId)}" class="nm-fn-ref" href="#${escapeAttr(id)}" data-fn-id="${escapeAttr(id)}" data-fn-label="${escapeAttr(label)}" data-fn-html="${escapeAttr(bodyHtml)}">[${escapeHtml(label)}]</a></sup>`;
  }

  private tryRenderMacro(body: string): string | null {
    const trimmed = body.trim();
    const lower = trimmed.toLowerCase();

    if (lower === "br") return "<br />";
    if (lower === "clearfix") return '<div class="nm-clearfix"></div>';
    if (lower === "목차" || lower === "tableofcontents") return TOC_PLACEHOLDER;
    if (lower === "각주" || lower === "footnote") {
      if (this.unflushedFootnoteStart < this.footnotes.length) {
        const html = this.renderFootnotesSection(this.unflushedFootnoteStart);
        this.unflushedFootnoteStart = this.footnotes.length;
        return html;
      }
      return "";
    }
    if (lower === "date") {
      return `<time class="nm-macro-date">${escapeHtml(formatCurrentDate(false))}</time>`;
    }
    if (lower === "datetime" || lower === "now") {
      return `<time class="nm-macro-date">${escapeHtml(formatCurrentDate(true))}</time>`;
    }
    if (lower === "pagecount") {
      const count = this.options.pageCount ?? 0;
      return `<span class="nm-macro-pagecount">${count.toLocaleString("ko-KR")}</span>`;
    }

    // [pagecount(분류:이름)] or [pagecount(namespace)]
    const pageCountNsMatch = /^pagecount\(([^)]+)\)$/i.exec(trimmed);
    if (pageCountNsMatch) {
      const arg = pageCountNsMatch[1].trim();
      if (arg.startsWith("분류:") && this.options.getCategoryCount) {
        const count = this.options.getCategoryCount(arg.slice(3).trim());
        return `<span class="nm-macro-pagecount">${count.toLocaleString("ko-KR")}</span>`;
      }
      const count = this.options.getNamespaceCount
        ? this.options.getNamespaceCount(arg)
        : (this.options.pageCount ?? 0);
      return `<span class="nm-macro-pagecount">${count.toLocaleString("ko-KR")}</span>`;
    }

    // [math(LaTeX)]
    const mathMatch = /^math\(([\s\S]+)\)$/i.exec(trimmed);
    if (mathMatch) {
      return this.renderMath(mathMatch[1].trim());
    }

    // [anchor(name)]
    const anchorMatch = /^anchor\(([^)]+)\)$/i.exec(trimmed);
    if (anchorMatch) {
      const name = anchorMatch[1].trim();
      if (name) {
        return `<span id="${escapeAttr(name)}" class="nm-anchor"></span>`;
      }
    }

    // [age(YYYY-MM-DD)]
    const ageMatch = /^age\(([^)]+)\)$/i.exec(trimmed);
    if (ageMatch) {
      const age = computeAge(ageMatch[1]);
      if (age !== null) return `<span class="nm-macro-age">${escapeHtml(age)}</span>`;
    }

    // [dday(YYYY-MM-DD)]
    const ddayMatch = /^dday\(([^)]+)\)$/i.exec(trimmed);
    if (ddayMatch) {
      const dday = computeDday(ddayMatch[1]);
      if (dday !== null) return `<span class="nm-macro-dday">${escapeHtml(dday)}</span>`;
    }

    // [ruby(text, ruby=reading, color=#light,#dark)]
    const rubyMatch = /^ruby\((.+)\)$/i.exec(trimmed);
    if (rubyMatch) {
      const parts = rubyMatch[1].split(/,(?=\s*[a-zA-Z]+\s*=)/).map((p) => p.trim());
      const base = parts[0] || "";
      let rt = "";
      const rtClasses: string[] = [];
      const rtStyles: string[] = [];
      for (const p of parts.slice(1)) {
        const kv = /^([a-zA-Z]+)\s*=\s*(.+)$/.exec(p);
        if (!kv) continue;
        const k = kv[1].toLowerCase();
        const v = kv[2].trim();
        if (k === "ruby") rt = v;
        if (k === "color") {
          const parsed = parseDualColor(v);
          if (parsed) {
            buildDualColorStyle("color", parsed.light, parsed.dark, rtClasses, rtStyles);
          }
        }
      }
      const rtClassAttr = rtClasses.length > 0 ? ` class="${rtClasses.join(" ")}"` : "";
      const rtStyleAttr = rtStyles.length > 0 ? ` style="${escapeAttr(rtStyles.join("; "))}"` : "";
      return `<ruby class="nm-ruby">${this.parseInline(base)}<rp>(</rp><rt${rtClassAttr}${rtStyleAttr}>${escapeHtml(rt)}</rt><rp>)</rp></ruby>`;
    }

    // [youtube(VIDEO_ID, width=..., height=..., start=..., end=...)]
    const ytMatch = /^youtube\(([a-zA-Z0-9_-]{6,20})(?:,(.*))?\)$/i.exec(trimmed);
    if (ytMatch) {
      const videoId = ytMatch[1];
      const { styleAttr, qs } = this.parseVideoOptions(ytMatch[2] || "", true);
      return `<div class="nm-youtube"${styleAttr}><iframe src="https://www.youtube-nocookie.com/embed/${escapeAttr(videoId)}${qs}" title="YouTube video" frameborder="0" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen loading="lazy"></iframe></div>`;
    }

    // [vimeo(VIDEO_ID, width=..., height=...)]
    const vimeoMatch = /^vimeo\((\d{4,16})(?:,(.*))?\)$/i.exec(trimmed);
    if (vimeoMatch) {
      const videoId = vimeoMatch[1];
      const { styleAttr } = this.parseVideoOptions(vimeoMatch[2] || "", false);
      return `<div class="nm-youtube"${styleAttr}><iframe src="https://player.vimeo.com/video/${escapeAttr(videoId)}" title="Vimeo video" frameborder="0" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen loading="lazy"></iframe></div>`;
    }

    // [kakaotv(VIDEO_ID, width=..., height=...)]
    const kakaoMatch = /^kakaotv\(([a-zA-Z0-9_-]{4,24})(?:,(.*))?\)$/i.exec(trimmed);
    if (kakaoMatch) {
      const videoId = kakaoMatch[1];
      const { styleAttr } = this.parseVideoOptions(kakaoMatch[2] || "", false);
      return `<div class="nm-youtube"${styleAttr}><iframe src="https://play-tv.kakao.com/embed/player/cliplink/${escapeAttr(videoId)}" title="KakaoTV video" frameborder="0" allowfullscreen loading="lazy"></iframe></div>`;
    }

    // [nico(smVIDEO_ID, width=..., height=...)]
    const nicoMatch = /^nico\(((?:sm|nm|so)\d{1,14})(?:,(.*))?\)$/i.exec(trimmed);
    if (nicoMatch) {
      const videoId = nicoMatch[1];
      const { styleAttr } = this.parseVideoOptions(nicoMatch[2] || "", false);
      return `<div class="nm-youtube"${styleAttr}><iframe src="https://embed.nicovideo.jp/watch/${escapeAttr(videoId)}" title="Niconico video" frameborder="0" allowfullscreen loading="lazy"></iframe></div>`;
    }

    // [include(틀:문서명, key=val, ...)]
    const includeMatch = /^include\(([\s\S]+)\)$/i.exec(trimmed);
    if (includeMatch) {
      return this.renderInclude(includeMatch[1]);
    }

    return null;
  }

  private parseVideoOptions(optStr: string, allowTimeRange: boolean): { styleAttr: string; qs: string } {
    const wrapStyles: string[] = [];
    const queryParams: string[] = [];
    for (const part of optStr.split(",")) {
      const eq = part.indexOf("=");
      if (eq <= 0) continue;
      const k = part.slice(0, eq).trim().toLowerCase();
      const v = part.slice(eq + 1).trim();
      if (k === "width") {
        const s = sanitizeSize(v);
        if (s) wrapStyles.push(`max-width: ${s}`);
      } else if (k === "height") {
        const s = sanitizeSize(v);
        if (s) wrapStyles.push(`height: ${s}; aspect-ratio: auto`);
      } else if (allowTimeRange && (k === "start" || k === "end") && /^\d+$/.test(v)) {
        queryParams.push(`${k}=${v}`);
      }
    }
    return {
      styleAttr: wrapStyles.length > 0 ? ` style="${escapeAttr(wrapStyles.join("; "))}"` : "",
      qs: queryParams.length > 0 ? `?${queryParams.join("&")}` : "",
    };
  }

  private evaluateIfCondition(expr: string): boolean {
    const params = this.options._templateParams ?? {};
    // Support OR (||) clauses
    const orParts = expr.split("||").map((s) => s.trim()).filter(Boolean);
    if (orParts.length > 1) {
      return orParts.some((part) => this.evaluateIfCondition(part));
    }
    // Support AND (&&) clauses
    const andParts = expr.split("&&").map((s) => s.trim()).filter(Boolean);
    if (andParts.length > 1) {
      return andParts.every((part) => this.evaluateIfCondition(part));
    }

    // Comparison: var == "val", var != "val", var >= 10, var <= 5, var > 0, var < 3
    const cmpMatch = /^([a-zA-Z0-9_가-힣.-]+)\s*(==|!=|>=|<=|>|<)\s*(.+)$/.exec(expr);
    if (cmpMatch) {
      const key = cmpMatch[1].trim();
      const op = cmpMatch[2];
      const rawRhs = cmpMatch[3].trim();
      const actual = Object.prototype.hasOwnProperty.call(params, key) ? params[key] : null;

      if (op === ">" || op === "<" || op === ">=" || op === "<=") {
        const lhsNum = Number(actual);
        const rhsNum = Number(rawRhs.replace(/^["']|["']$/g, ""));
        if (!Number.isFinite(lhsNum) || !Number.isFinite(rhsNum)) return false;
        if (op === ">") return lhsNum > rhsNum;
        if (op === "<") return lhsNum < rhsNum;
        if (op === ">=") return lhsNum >= rhsNum;
        return lhsNum <= rhsNum;
      }

      if (rawRhs === "null") {
        const isNull = actual === null || actual === "";
        return op === "==" ? isNull : !isNull;
      }
      const unquoted = rawRhs.replace(/^["']|["']$/g, "");
      const eq = (actual ?? "") === unquoted;
      return op === "==" ? eq : !eq;
    }

    // Negation: !var
    if (expr.startsWith("!")) {
      const key = expr.slice(1).trim();
      const val = params[key];
      return val === undefined || val === "" || val === "false" || val === "0";
    }

    // Truthy: var
    const val = params[expr];
    return val !== undefined && val !== "" && val !== "false" && val !== "0";
  }

  private renderMath(tex: string): string {
    if (!tex) return "";
    try {
      const rendered = katex.renderToString(tex, {
        throwOnError: false,
        strict: false,
        trust: false,
        maxExpand: 200,
      });
      return `<span class="nm-math">${rendered}</span>`;
    } catch {
      return `<code class="nm-inline-code">${escapeHtml(tex)}</code>`;
    }
  }

  private splitIncludeArgs(argsRaw: string): string[] {
    const parts: string[] = [];
    let current = "";
    for (let i = 0; i < argsRaw.length; i++) {
      if (argsRaw[i] === "\\" && i + 1 < argsRaw.length && argsRaw[i + 1] === ",") {
        current += ",";
        i++;
        continue;
      }
      if (argsRaw[i] === ",") {
        parts.push(current.trim());
        current = "";
        continue;
      }
      current += argsRaw[i];
    }
    if (current.trim().length > 0 || parts.length > 0) {
      parts.push(current.trim());
    }
    return parts;
  }

  private renderInclude(argsRaw: string): string {
    const parts = this.splitIncludeArgs(argsRaw);
    const targetTitle = normalizeTitle(parts[0] || "");
    if (!targetTitle) return "";

    this.includes.add(targetTitle);
    this.links.add(targetTitle);

    const depth = this.options._includeDepth ?? 0;
    const stack = new Set(this.options._includedStack ?? []);
    if (this.options.documentTitle) {
      stack.add(this.options.documentTitle);
    }

    if (depth >= MAX_INCLUDE_DEPTH || stack.has(targetTitle)) {
      return `<div class="nm-include-error">순환 또는 중첩 제한으로 인해 <a class="wiki-link" href="${escapeAttr(wikiHref(targetTitle))}">${escapeHtml(targetTitle)}</a> 틀을 포함할 수 없습니다.</div>`;
    }

    if (!this.options.resolveInclude) {
      return `<a class="wiki-link" href="${escapeAttr(wikiHref(targetTitle))}">[include(${escapeHtml(targetTitle)})]</a>`;
    }

    const templateContent = this.options.resolveInclude(targetTitle);
    if (templateContent === null) {
      return `<div class="nm-include-missing">포함할 문서 <a class="wiki-link wiki-link-missing" href="${escapeAttr(wikiHref(targetTitle))}">${escapeHtml(targetTitle)}</a>를 찾을 수 없습니다.</div>`;
    }

    // Parse key=value parameters
    const params = new Map<string, string>();
    const paramsObj: Record<string, string> = {};
    for (const part of parts.slice(1)) {
      const eq = part.indexOf("=");
      if (eq > 0) {
        const k = part.slice(0, eq).trim();
        const v = part.slice(eq + 1).trim();
        params.set(k, v);
        paramsObj[k] = v;
      }
    }

    // Replace @key@ and @key=default@ placeholders in template
    const expanded = templateContent.replace(/@([^@\s=]+)(?:=([^@]*))?@/g, (_full, key: string, defaultVal?: string) => {
      if (params.has(key)) return params.get(key)!;
      if (defaultVal !== undefined) return defaultVal;
      return "";
    });

    stack.add(targetTitle);
    const subParser = new NamumarkParser({
      ...this.options,
      documentTitle: targetTitle,
      showSectionEdit: false,
      _includeDepth: depth + 1,
      _includedStack: stack,
      _templateParams: paramsObj,
    });
    const subResult = subParser.parse(expanded);
    for (const lnk of subResult.links) this.links.add(lnk);

    return `<div class="nm-include-block" data-include="${escapeAttr(targetTitle)}">${subResult.html}</div>`;
  }

  private renderToc(): string {
    if (this.headings.length === 0) return "";
    const items = this.headings
      .map((h) => {
        const indent = Math.max(0, h.level - 1);
        return `<li class="nm-toc-item nm-toc-l${Math.min(6, indent + 1)}"><a class="nm-toc-link" href="#${escapeAttr(h.id)}"><span class="nm-toc-num">${escapeHtml(h.number)}.</span> ${escapeHtml(h.text)}</a></li>`;
      })
      .join("");
    return `<nav id="toc" class="nm-toc" aria-label="목차"><div class="nm-toc-title">목차</div><ol class="nm-toc-list">${items}</ol></nav>`;
  }

  private renderFootnotesSection(startIndex: number): string {
    const slice = this.footnotes.slice(startIndex);
    if (slice.length === 0) return "";

    const items = slice
      .map((fn) => {
        const backHref = `#rfn-${fn.id}-1`;
        return `<li id="${escapeAttr(fn.id)}" class="nm-fn-item"><a class="nm-fn-back" href="${escapeAttr(backHref)}" title="본문으로 돌아가기">[${escapeHtml(fn.label)}]</a> <span class="nm-fn-content">${fn.html}</span></li>`;
      })
      .join("");

    return `<section class="nm-footnotes" aria-label="각주"><ol class="nm-fn-list">${items}</ol></section>`;
  }
}

export function renderNamumark(content: string, options: NamumarkOptions = {}): NamumarkResult {
  const parser = new NamumarkParser(options);
  return parser.parse(content);
}

export function extractNamumarkMetadata(content: string, documentTitle?: string): NamumarkMetadata {
  const result = renderNamumark(content, {
    documentTitle,
    showSectionEdit: false,
  });
  return {
    categories: result.categories,
    links: result.links,
    includes: result.includes,
    redirect: result.redirect,
  };
}

interface SectionRange {
  startLine: number;
  endLine: number; // exclusive
  level: number;
}

function findSectionRanges(content: string): SectionRange[] {
  const lines = content.replace(/\r\n/g, "\n").split("\n");
  const headings: { line: number; level: number }[] = [];
  let braceDepth = 0;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    // Track {{{ and }}} roughly to skip headings inside raw/syntax blocks
    let idx = 0;
    while (idx < line.length) {
      if (line.startsWith("{{{", idx)) {
        braceDepth++;
        idx += 3;
      } else if (line.startsWith("}}}", idx)) {
        braceDepth = Math.max(0, braceDepth - 1);
        idx += 3;
      } else {
        idx++;
      }
    }

    if (braceDepth === 0) {
      const m = HEADING_RE.exec(line);
      if (m) {
        headings.push({ line: i, level: m[1].length });
      }
    }
  }

  return headings.map((h, idx) => {
    let endLine = lines.length;
    for (let next = idx + 1; next < headings.length; next++) {
      if (headings[next].level <= h.level) {
        endLine = headings[next].line;
        break;
      }
    }
    return { startLine: h.line, endLine, level: h.level };
  });
}

export function extractSection(content: string, sectionIndex: number): string | null {
  const ranges = findSectionRanges(content);
  const target = ranges[sectionIndex - 1];
  if (!target) return null;
  const lines = content.replace(/\r\n/g, "\n").split("\n");
  return lines.slice(target.startLine, target.endLine).join("\n");
}

export function replaceSection(content: string, sectionIndex: number, newSectionContent: string): string {
  const ranges = findSectionRanges(content);
  const target = ranges[sectionIndex - 1];
  if (!target) return newSectionContent;
  const lines = content.replace(/\r\n/g, "\n").split("\n");
  const replacementLines = newSectionContent.replace(/\r\n/g, "\n").split("\n");
  const merged = [
    ...lines.slice(0, target.startLine),
    ...replacementLines,
    ...lines.slice(target.endLine),
  ];
  return merged.join("\n");
}

export function encodeWikiAnchor(anchor: string): string {
  return encodeWikiTitle(anchor);
}
