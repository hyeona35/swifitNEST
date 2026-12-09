import type { Metadata } from "next";
import Link from "next/link";
import { FileUploadClient } from "@/components/FileUploadClient";
import { listUploadedFiles } from "@/lib/files";
import { wikiHref } from "@/lib/wiki-utils";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "파일 올리기",
  description: "swifitNEST 위키에 이미지를 업로드하고 [[파일:...]] 문법으로 문서에 삽입합니다.",
};

export default function UploadPage() {
  const uploaded = listUploadedFiles();

  return (
    <section>
      <header className="doc-header">
        <div className="doc-title-group">
          <span className="doc-namespace-tag">파일 관리</span>
          <h1 className="doc-title">파일 올리기</h1>
          <div className="doc-meta">
            <span>
              업로드된 이미지는 <code>[[파일:파일명|width=400]]</code> 문법으로 모든 문서에서 바로 사용할 수 있습니다.
            </span>
          </div>
        </div>
      </header>

      <FileUploadClient />

      {uploaded.length > 0 && (
        <div style={{ marginTop: "28px" }}>
          <h2 className="section-sub-heading">업로드된 파일 ({uploaded.length}개)</h2>
          <div className="bookmark-grid">
            {uploaded.map((name) => (
              <Link
                key={name}
                href={wikiHref(`파일:${name}`)}
                className="bookmark-card"
                style={{ textDecoration: "none" }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={`/api/files/${encodeURIComponent(name)}`}
                  alt={name}
                  style={{ width: "100%", height: "120px", objectFit: "cover", borderRadius: "6px" }}
                />
                <span className="bookmark-title" style={{ fontSize: "13.5px" }}>
                  파일:{name}
                </span>
              </Link>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
