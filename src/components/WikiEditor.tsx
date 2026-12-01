"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Bold,
  Code2,
  Eye,
  FolderOpen,
  Heading2,
  Italic,
  Link2,
  List,
  MessageSquareQuote,
  Save,
  Strikethrough,
  Table2,
  Tag,
} from "lucide-react";
import { wikiHref } from "@/lib/wiki-utils";
import { useWikiAuthor } from "@/lib/client-prefs";
import { NamumarkContent } from "./NamumarkContent";

interface WikiEditorProps {
  title: string;
  initialContent: string;
  baseRevision: number | null;
  sectionIndex?: number | null;
  isNewDocument?: boolean;
}

type ViewMode = "split" | "edit" | "preview";

export function WikiEditor({
  title,
  initialContent,
  baseRevision,
  sectionIndex = null,
  isNewDocument = false,
}: WikiEditorProps) {
  const router = useRouter();
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const [content, setContent] = useState(initialContent);
  const [summary, setSummary] = useState("");
  const { author, setAuthor, persistAuthor } = useWikiAuthor();
  const [viewMode, setViewMode] = useState<ViewMode>("split");
  const [previewHtml, setPreviewHtml] = useState("");
  const [previewCategories, setPreviewCategories] = useState<string[]>([]);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Debounced live Namumark server preview
  useEffect(() => {
    if (viewMode === "edit") return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setPreviewLoading(true);
      try {
        const res = await fetch("/api/preview", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ title, content }),
          signal: controller.signal,
        });
        if (res.ok) {
          const data = (await res.json()) as {
            html: string;
            categories: string[];
          };
          setPreviewHtml(data.html);
          setPreviewCategories(data.categories || []);
        }
      } catch {
        // ignore abort
      } finally {
        setPreviewLoading(false);
      }
    }, 240);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [content, title, viewMode]);

  const handleSave = useCallback(async () => {
    setError(null);
    setSaving(true);
    try {
      persistAuthor(author);
      const res = await fetch("/api/documents", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          content,
          summary,
          author: author.trim() || "익명",
          baseRevision,
          section: sectionIndex,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setError(data.error || "저장에 실패했습니다.");
        return;
      }
      router.push(wikiHref(title));
      router.refresh();
    } catch {
      setError("네트워크 오류로 저장하지 못했습니다.");
    } finally {
      setSaving(false);
    }
  }, [author, baseRevision, content, persistAuthor, router, sectionIndex, summary, title]);

  // Ctrl+S / Cmd+S shortcut
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        if (!saving) void handleSave();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleSave, saving]);

  function insertWrap(before: string, after: string, placeholder: string) {
    const ta = textareaRef.current;
    if (!ta) return;
    const start = ta.selectionStart;
    const end = ta.selectionEnd;
    const selected = content.slice(start, end) || placeholder;
    const next = content.slice(0, start) + before + selected + after + content.slice(end);
    setContent(next);
    requestAnimationFrame(() => {
      ta.focus();
      ta.setSelectionRange(start + before.length, start + before.length + selected.length);
    });
  }

  const byteSize = new TextEncoder().encode(content).length;

  return (
    <div>
      {sectionIndex && (
        <div className="wiki-banner wiki-banner-info">
          <span>
            <strong>문단 #{sectionIndex}</strong> 부분 편집 모드입니다. 저장 시 해당 문단만 안전하게 병합됩니다.
          </span>
        </div>
      )}

      {error && <div className="wiki-banner wiki-banner-error">{error}</div>}

      <div className="editor-toolbar" role="toolbar" aria-label="나무마크 서식 도구">
        <button
          type="button"
          className="editor-tool-btn"
          title="굵게 ('''텍스트''')"
          onClick={() => insertWrap("'''", "'''", "굵은 글씨")}
        >
          <Bold size={14} />
        </button>
        <button
          type="button"
          className="editor-tool-btn"
          title="기울임 (''텍스트'')"
          onClick={() => insertWrap("''", "''", "기울임")}
        >
          <Italic size={14} />
        </button>
        <button
          type="button"
          className="editor-tool-btn"
          title="취소선 (~~텍스트~~)"
          onClick={() => insertWrap("~~", "~~", "취소선")}
        >
          <Strikethrough size={14} />
        </button>
        <button
          type="button"
          className="editor-tool-btn"
          title="문단 제목 (== 제목 ==)"
          onClick={() => insertWrap("\n== ", " ==\n", "문단 제목")}
        >
          <Heading2 size={14} />
          <span>문단</span>
        </button>
        <button
          type="button"
          className="editor-tool-btn"
          title="내부 링크 ([[문서명]])"
          onClick={() => insertWrap("[[", "]]", "문서명")}
        >
          <Link2 size={14} />
          <span>링크</span>
        </button>
        <button
          type="button"
          className="editor-tool-btn"
          title="각주 ([* 내용])"
          onClick={() => insertWrap("[* ", "]", "각주 내용")}
        >
          <MessageSquareQuote size={14} />
          <span>각주</span>
        </button>
        <button
          type="button"
          className="editor-tool-btn"
          title="목록 ( * 항목)"
          onClick={() => insertWrap("\n * ", "\n", "항목 내용")}
        >
          <List size={14} />
        </button>
        <button
          type="button"
          className="editor-tool-btn"
          title="표 삽입"
          onClick={() =>
            insertWrap(
              "\n||<tablewidth=100%><#e6f4f1,#1b2e2c> '''항목''' ||<#e6f4f1,#1b2e2c> '''내용''' ||\n|| ",
              " || 값 ||\n",
              "키",
            )
          }
        >
          <Table2 size={14} />
          <span>표</span>
        </button>
        <button
          type="button"
          className="editor-tool-btn"
          title="접기 블록"
          onClick={() => insertWrap("\n{{{#!folding [ 펼치기 · 접기 ]\n", "\n}}}\n", "접힌 내용")}
        >
          <FolderOpen size={14} />
          <span>접기</span>
        </button>
        <button
          type="button"
          className="editor-tool-btn"
          title="코드 블록"
          onClick={() => insertWrap("\n{{{#!syntax typescript\n", "\n}}}\n", "// 코드를 입력하세요")}
        >
          <Code2 size={14} />
          <span>코드</span>
        </button>
        <button
          type="button"
          className="editor-tool-btn"
          title="분류 추가"
          onClick={() => insertWrap("[[분류:", "]]\n", "분류명")}
        >
          <Tag size={14} />
          <span>분류</span>
        </button>

        <div className="editor-mode-tabs">
          <button
            type="button"
            className={`editor-mode-tab ${viewMode === "split" ? "is-active" : ""}`}
            onClick={() => setViewMode("split")}
          >
            분할 보기
          </button>
          <button
            type="button"
            className={`editor-mode-tab ${viewMode === "edit" ? "is-active" : ""}`}
            onClick={() => setViewMode("edit")}
          >
            편집
          </button>
          <button
            type="button"
            className={`editor-mode-tab ${viewMode === "preview" ? "is-active" : ""}`}
            onClick={() => setViewMode("preview")}
          >
            <Eye size={12} style={{ verticalAlign: "-1px", marginRight: 3 }} />
            미리보기
          </button>
        </div>
      </div>

      <div className={`editor-workspace ${viewMode === "split" ? "is-split" : ""}`}>
        {viewMode !== "preview" && (
          <textarea
            ref={textareaRef}
            id="wiki-editor-textarea"
            className="editor-textarea"
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="나무마크 문법으로 문서를 작성해 보세요. (예: == 개요 ==, '''굵게''', [[링크]], [* 각주])"
            spellCheck={false}
          />
        )}

        {viewMode !== "edit" && (
          <div className="editor-preview-pane" aria-live="polite">
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: "12px",
                paddingBottom: "8px",
                borderBottom: "1px solid var(--border)",
                fontSize: "12px",
                color: "var(--text-muted)",
              }}
            >
              <span>실시간 나무마크 미리보기</span>
              <span>{previewLoading ? "렌더링 중..." : `${byteSize.toLocaleString("ko-KR")} bytes`}</span>
            </div>

            {previewCategories.length > 0 && (
              <div className="doc-category-bar">
                <span className="doc-category-label">분류:</span>
                {previewCategories.map((cat) => (
                  <span key={cat} className="doc-category-chip">
                    {cat}
                  </span>
                ))}
              </div>
            )}

            {previewHtml ? (
              <NamumarkContent html={previewHtml} />
            ) : (
              <p style={{ color: "var(--text-muted)", fontSize: "13.5px" }}>
                본문을 입력하면 여기에 나무마크 렌더링 결과가 실시간으로 표시됩니다.
              </p>
            )}
          </div>
        )}
      </div>

      <div className="editor-footer-grid">
        <input
          id="editor-author-input"
          type="text"
          className="input"
          value={author}
          onChange={(e) => setAuthor(e.target.value)}
          placeholder="작성자 닉네임"
          aria-label="작성자"
        />
        <input
          id="editor-summary-input"
          type="text"
          className="input"
          value={summary}
          onChange={(e) => setSummary(e.target.value)}
          placeholder="편집 요약 (예: 문법 예시 추가, 오타 수정)"
          aria-label="편집 요약"
        />
        <button
          id="editor-save-btn"
          type="button"
          className="btn btn-primary"
          onClick={handleSave}
          disabled={saving}
        >
          <Save size={15} />
          <span>{saving ? "저장 중..." : isNewDocument ? "문서 생성" : "저장 (Ctrl+S)"}</span>
        </button>
      </div>
    </div>
  );
}
