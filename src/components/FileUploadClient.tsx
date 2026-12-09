"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Copy, ImagePlus, Upload } from "lucide-react";
import { useWikiAuthor } from "@/lib/client-prefs";
import { showToast } from "@/lib/toast";
import { wikiHref } from "@/lib/wiki-utils";

interface UploadResult {
  filename: string;
  documentTitle: string;
  url: string;
  namumark: string;
}

export function FileUploadClient() {
  const { author, setAuthor, persistAuthor } = useWikiAuthor();
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [filename, setFilename] = useState("");
  const [license, setLicense] = useState("CC BY-NC-SA 2.0 KR");
  const [description, setDescription] = useState("");
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<UploadResult | null>(null);

  function handleFilePick(selected: File | null) {
    setError(null);
    setResult(null);
    setFile(selected);
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    if (selected) {
      setPreviewUrl(URL.createObjectURL(selected));
      if (!filename) setFilename(selected.name);
    } else {
      setPreviewUrl(null);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!file) {
      setError("업로드할 이미지 파일을 선택해 주세요.");
      return;
    }

    setError(null);
    setUploading(true);
    try {
      persistAuthor(author);
      const fd = new FormData();
      fd.append("file", file);
      fd.append("filename", filename.trim() || file.name);
      fd.append("license", license);
      fd.append("description", description.trim());
      fd.append("author", author.trim() || "익명");

      const res = await fetch("/api/upload", {
        method: "POST",
        body: fd,
      });
      const data = (await res.json().catch(() => ({}))) as UploadResult & { error?: string };
      if (!res.ok) {
        setError(data.error || "업로드에 실패했습니다.");
        return;
      }
      setResult(data);
      showToast(`"${data.documentTitle}" 파일이 업로드되었습니다.`, "success");
    } finally {
      setUploading(false);
    }
  }

  async function copySnippet(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      showToast("나무마크 삽입 문법이 복사되었습니다.", "success");
    } catch {
      showToast("복사에 실패했습니다.", "error");
    }
  }

  return (
    <div style={{ maxWidth: "660px" }}>
      {error && <div className="wiki-banner wiki-banner-error">{error}</div>}

      {result && (
        <div className="wiki-banner wiki-banner-info" style={{ flexDirection: "column", alignItems: "stretch" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px" }}>
            <strong>업로드 완료: {result.documentTitle}</strong>
            <Link href={wikiHref(result.documentTitle)} className="btn btn-primary btn-sm">
              파일 문서 보기
            </Link>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: "8px", marginTop: "6px" }}>
            <code className="nm-inline-code" style={{ flex: 1, padding: "6px 10px" }}>
              {result.namumark}
            </code>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => copySnippet(result.namumark)}
            >
              <Copy size={13} />
              <span>복사</span>
            </button>
          </div>
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        style={{
          display: "grid",
          gap: "14px",
          padding: "20px",
          border: "1px solid var(--border)",
          borderRadius: "var(--radius-md)",
          background: "var(--bg-subtle)",
        }}
      >
        <label className="upload-dropzone">
          <input
            type="file"
            accept="image/png,image/jpeg,image/gif,image/webp"
            onChange={(e) => handleFilePick(e.target.files?.[0] ?? null)}
            style={{ display: "none" }}
          />
          {previewUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={previewUrl}
              alt="업로드 미리보기"
              style={{ maxHeight: "220px", maxWidth: "100%", borderRadius: "8px" }}
            />
          ) : (
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "8px" }}>
              <ImagePlus size={28} style={{ color: "var(--accent)" }} />
              <span style={{ fontWeight: 700, fontSize: "14px" }}>클릭하여 이미지 선택</span>
              <span style={{ fontSize: "12px", color: "var(--text-muted)" }}>
                PNG, JPG, GIF, WEBP · 최대 5MB
              </span>
            </div>
          )}
        </label>

        <label style={{ display: "grid", gap: "6px", fontSize: "13.5px", fontWeight: 600 }}>
          <span>저장할 파일명 (파일: 이름공간에 자동 등록)</span>
          <input
            type="text"
            className="input"
            value={filename}
            onChange={(e) => setFilename(e.target.value)}
            placeholder="예: 위키_로고.png"
            required
          />
        </label>

        <div style={{ display: "grid", gridTemplateColumns: "1fr 180px", gap: "10px" }}>
          <label style={{ display: "grid", gap: "6px", fontSize: "13.5px", fontWeight: 600 }}>
            <span>라이선스</span>
            <select className="select" value={license} onChange={(e) => setLicense(e.target.value)}>
              <option value="CC BY-NC-SA 2.0 KR">CC BY-NC-SA 2.0 KR</option>
              <option value="CC BY-SA 4.0">CC BY-SA 4.0</option>
              <option value="CC0 (퍼블릭 도메인)">CC0 (퍼블릭 도메인)</option>
              <option value="직접 제작 / 저작권 허용">직접 제작 / 저작권 허용</option>
            </select>
          </label>

          <label style={{ display: "grid", gap: "6px", fontSize: "13.5px", fontWeight: 600 }}>
            <span>업로더</span>
            <input
              type="text"
              className="input"
              value={author}
              onChange={(e) => setAuthor(e.target.value)}
            />
          </label>
        </div>

        <label style={{ display: "grid", gap: "6px", fontSize: "13.5px", fontWeight: 600 }}>
          <span>파일 설명</span>
          <textarea
            className="textarea"
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="이 이미지의 출처나 용도를 간단히 적어주세요."
          />
        </label>

        <div style={{ display: "flex", justifyContent: "flex-end" }}>
          <button type="submit" className="btn btn-primary" disabled={uploading}>
            <Upload size={15} />
            <span>{uploading ? "업로드 중..." : "파일 올리기"}</span>
          </button>
        </div>
      </form>
    </div>
  );
}
