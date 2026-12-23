import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, Shield } from "lucide-react";
import { DocumentAclClient } from "@/components/DocumentAclClient";
import { getDocumentAcl } from "@/lib/db";
import { decodeWikiSlug, wikiHref } from "@/lib/wiki-utils";

export const dynamic = "force-dynamic";

interface PageProps {
  params: Promise<{ title: string[] }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { title: segments } = await params;
  const title = decodeWikiSlug(segments);
  return { title: `${title} (ACL)` };
}

export default async function DocumentAclPage({ params }: PageProps) {
  const { title: segments } = await params;
  const title = decodeWikiSlug(segments);
  const acl = getDocumentAcl(title);

  return (
    <section>
      <header className="doc-header">
        <div className="doc-title-group">
          <span className="doc-namespace-tag">접근 제어 목록 (ACL)</span>
          <h1 className="doc-title" style={{ display: "inline-flex", alignItems: "center", gap: "8px" }}>
            <Shield size={22} />
            <span>{title}</span>
          </h1>
          <div className="doc-meta">
            <span>이 문서의 읽기·편집·이동·삭제·토론·편집 요청 권한을 세부적으로 설정합니다.</span>
          </div>
        </div>
        <div className="doc-toolbar">
          <Link href={wikiHref(title)} className="doc-tool-btn">
            <ArrowLeft size={14} />
            <span>문서로 돌아가기</span>
          </Link>
        </div>
      </header>

      <DocumentAclClient title={title} initialAcl={acl} />
    </section>
  );
}
