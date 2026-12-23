import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, BookMarked } from "lucide-react";
import { WikiEditor } from "@/components/WikiEditor";
import { getDocumentIncludingDeleted } from "@/lib/db";
import { extractSection } from "@/lib/namumark";
import { decodeWikiSlug, wikiHref } from "@/lib/wiki-utils";

export const dynamic = "force-dynamic";

interface PageProps {
  params: Promise<{ title: string[] }>;
  searchParams: Promise<{ section?: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { title: segments } = await params;
  const title = decodeWikiSlug(segments);
  return { title: `${title} (편집)` };
}

export default async function EditDocumentPage({ params, searchParams }: PageProps) {
  const { title: segments } = await params;
  const sp = await searchParams;
  const title = decodeWikiSlug(segments);
  const existing = getDocumentIncludingDeleted(title);
  const activeDoc = existing && !existing.is_deleted ? existing : null;

  const sectionNum = sp.section ? Number(sp.section) : null;
  let initialContent = activeDoc ? activeDoc.content : "";
  let validSection: number | null = null;

  if (activeDoc && sectionNum && Number.isInteger(sectionNum) && sectionNum > 0) {
    const extracted = extractSection(activeDoc.content, sectionNum);
    if (extracted !== null) {
      initialContent = extracted;
      validSection = sectionNum;
    }
  }

  return (
    <section>
      <header className="doc-header">
        <div className="doc-title-group">
          <span className="doc-namespace-tag">
            {activeDoc ? (validSection ? `문단 #${validSection} 편집` : "문서 편집") : "새 문서 작성"}
          </span>
          <h1 className="doc-title">{title}</h1>
        </div>

        <div className="doc-toolbar">
          <Link href={wikiHref(title)} className="doc-tool-btn">
            <ArrowLeft size={14} />
            <span>문서로 돌아가기</span>
          </Link>
          <Link
            href={wikiHref("나무마크:문법 도움말")}
            target="_blank"
            className="doc-tool-btn"
          >
            <BookMarked size={14} />
            <span>문법 도움말</span>
          </Link>
        </div>
      </header>

      {activeDoc && activeDoc.is_locked === 1 && (
        <div className="wiki-banner wiki-banner-error">
          <span>
            이 문서는 현재 <strong>편집 보호(잠금)</strong> 상태입니다.
            {activeDoc.lock_reason ? ` (사유: ${activeDoc.lock_reason})` : ""} 직접 저장할 수 없으며, 편집 요청을 통해 변경을 제안할 수 있습니다.
          </span>
          <Link href={wikiHref(title, "/edit-request")} className="btn btn-sm">
            편집 요청 작성
          </Link>
        </div>
      )}

      <WikiEditor
        title={title}
        initialContent={initialContent}
        baseRevision={existing ? existing.revision : null}
        sectionIndex={validSection}
        isNewDocument={!activeDoc}
      />
    </section>
  );
}
