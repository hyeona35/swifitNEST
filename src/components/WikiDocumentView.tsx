import Link from "next/link";
import { redirect } from "next/navigation";
import {
  ArrowRightLeft,
  FileCode2,
  FileEdit,
  FilePlus2,
  History,
  Link2,
  Lock,
  MessageSquare,
  Shield,
} from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import {
  checkDocumentAcl,
  getCategoryMembers,
  getDocument,
  getRevision,
  renderWikiDocument,
  searchDocuments,
} from "@/lib/db";
import {
  estimateReadingMinutes,
  formatDateTime,
  getInitialGroup,
  getSubpageBreadcrumbs,
  parseNamespace,
  wikiHref,
} from "@/lib/wiki-utils";
import { CiteDocumentButton } from "./CiteDocumentButton";
import { DocumentDeleteButton } from "./DocumentDeleteButton";
import { DocumentLockButton } from "./DocumentLockButton";
import { DocumentStarButton } from "./DocumentStarButton";
import { NamumarkContent } from "./NamumarkContent";
import { ReaderFloatingDock } from "./ReaderFloatingDock";

interface WikiDocumentViewProps {
  title: string;
  requestedRev?: number | null;
  noRedirect?: boolean;
  redirectedFrom?: string | null;
}

export async function WikiDocumentView({
  title,
  requestedRev = null,
  noRedirect = false,
  redirectedFrom = null,
}: WikiDocumentViewProps) {
  const { namespace, name } = parseNamespace(title);
  const currentUser = await getCurrentUser();
  const readAcl = checkDocumentAcl(title, "read", currentUser);

  if (!readAcl.allowed) {
    return (
      <article>
        <header className="doc-header">
          <div className="doc-title-group">
            <span className="doc-namespace-tag">접근 제한 (ACL)</span>
            <h1 className="doc-title">{title}</h1>
          </div>
          <div className="doc-toolbar">
            <Link href={wikiHref(title, "/acl")} className="doc-tool-btn">
              <Shield size={14} />
              <span>ACL</span>
            </Link>
          </div>
        </header>
        <div className="wiki-empty-box">
          <h2 className="wiki-empty-title">문서 열람 권한이 부족합니다.</h2>
          <p className="wiki-empty-desc">{readAcl.reason}</p>
          <div style={{ display: "flex", gap: "10px", justifyContent: "center", marginTop: "14px" }}>
            <Link href="/login" className="btn btn-primary">
              로그인
            </Link>
            <Link href={wikiHref(title, "/acl")} className="btn">
              ACL 확인
            </Link>
          </div>
        </div>
      </article>
    );
  }

  const isCategoryPage = namespace === "분류";
  const doc = getDocument(title);
  const breadcrumbs = getSubpageBreadcrumbs(title);

  // Follow #redirect unless ?noredirect=1 or viewing an old revision
  if (doc && doc.redirect_target && !noRedirect && !requestedRev) {
    const hashIdx = doc.redirect_target.indexOf("#");
    const targetDoc = hashIdx === -1 ? doc.redirect_target : doc.redirect_target.slice(0, hashIdx);
    const targetAnchor = hashIdx === -1 ? "" : doc.redirect_target.slice(hashIdx + 1);
    const anchorSuffix = targetAnchor ? `#${encodeURIComponent(targetAnchor)}` : "";
    redirect(`${wikiHref(targetDoc)}?from=${encodeURIComponent(title)}${anchorSuffix}`);
  }

  let displayContent: string | null = null;
  let displayRevNumber: number | null = null;
  let displayUpdatedAt: string | null = null;
  let viewingOldRev = false;

  if (requestedRev && requestedRev > 0) {
    const rev = getRevision(title, requestedRev);
    if (rev) {
      displayContent = rev.content;
      displayRevNumber = rev.revision;
      displayUpdatedAt = rev.created_at;
      viewingOldRev = !doc || rev.revision !== doc.revision;
    }
  } else if (doc) {
    displayContent = doc.content;
    displayRevNumber = doc.revision;
    displayUpdatedAt = doc.updated_at;
  }

  const rendered =
    displayContent !== null
      ? renderWikiDocument(title, displayContent, { showSectionEdit: !viewingOldRev })
      : null;

  const readingMinutes = displayContent !== null ? estimateReadingMinutes(displayContent) : null;
  const byteSize = displayContent !== null ? Buffer.byteLength(displayContent, "utf8") : null;

  const categoryMembers = isCategoryPage ? getCategoryMembers(name) : [];
  const subCategories = categoryMembers.filter((m) => m.namespace === "분류");
  const regularMembers = categoryMembers.filter((m) => m.namespace !== "분류");
  const groupedMembers = new Map<string, { title: string; namespace: string }[]>();
  for (const member of regularMembers) {
    const group = getInitialGroup(member.title);
    const list = groupedMembers.get(group) ?? [];
    list.push(member);
    groupedMembers.set(group, list);
  }
  const sortedGroups = Array.from(groupedMembers.entries()).sort(([a], [b]) =>
    a.localeCompare(b, "ko"),
  );

  const similarHits =
    !doc && !isCategoryPage ? searchDocuments(title, 5) : [];

  return (
    <article>
      <header className="doc-header">
        <div className="doc-title-group">
          {breadcrumbs.length > 0 && (
            <nav className="doc-breadcrumbs" aria-label="상위 문서 경로">
              {breadcrumbs.map((crumb, idx) => (
                <span key={crumb.fullTitle}>
                  {idx > 0 && <span className="doc-breadcrumb-sep">›</span>}
                  {idx < breadcrumbs.length - 1 ? (
                    <Link href={wikiHref(crumb.fullTitle)}>{crumb.label}</Link>
                  ) : (
                    <span>{crumb.label}</span>
                  )}
                </span>
              ))}
            </nav>
          )}
          {namespace !== "문서" && (
            <span className="doc-namespace-tag">{namespace}</span>
          )}
          <h1 className="doc-title">{title}</h1>
          {displayUpdatedAt && (
            <div className="doc-meta">
              <span>최종 수정: {formatDateTime(displayUpdatedAt)}</span>
              {displayRevNumber && <span>판본: r{displayRevNumber}</span>}
              {readingMinutes !== null && <span>약 {readingMinutes}분 읽기</span>}
              {byteSize !== null && <span>{byteSize.toLocaleString("ko-KR")} B</span>}
            </div>
          )}
        </div>

        <div className="doc-toolbar" role="toolbar" aria-label="문서 작업">
          <Link href={wikiHref(title, "/edit")} className="doc-tool-btn is-primary" id="doc-edit-btn">
            <FileEdit size={14} />
            <span>{doc ? "편집" : "새 문서 작성"}</span>
          </Link>
          <DocumentStarButton title={title} />
          <Link href={wikiHref(title, "/discuss")} className="doc-tool-btn" id="doc-discuss-btn">
            <MessageSquare size={14} />
            <span>토론</span>
          </Link>
          <Link href={wikiHref(title, "/history")} className="doc-tool-btn" id="doc-history-btn">
            <History size={14} />
            <span>역사</span>
          </Link>
          <Link href={wikiHref(title, "/backlink")} className="doc-tool-btn" id="doc-backlink-btn">
            <Link2 size={14} />
            <span>역링크</span>
          </Link>
          {doc && (
            <>
              <Link
                href={
                  viewingOldRev && displayRevNumber
                    ? `${wikiHref(title, "/raw")}?rev=${displayRevNumber}`
                    : wikiHref(title, "/raw")
                }
                className="doc-tool-btn"
                id="doc-raw-btn"
              >
                <FileCode2 size={14} />
                <span>원본</span>
              </Link>
              <Link href={wikiHref(title, "/move")} className="doc-tool-btn" id="doc-move-btn">
                <ArrowRightLeft size={14} />
                <span>이동</span>
              </Link>
              {displayRevNumber && displayUpdatedAt && (
                <CiteDocumentButton
                  title={title}
                  revision={displayRevNumber}
                  updatedAt={displayUpdatedAt}
                />
              )}
              <Link href={wikiHref(title, "/acl")} className="doc-tool-btn" id="doc-acl-btn">
                <Shield size={14} />
                <span>ACL</span>
              </Link>
              <DocumentLockButton title={title} isLocked={Boolean(doc.is_locked)} />
              <DocumentDeleteButton title={title} />
            </>
          )}
        </div>
      </header>

      {doc && doc.is_locked === 1 && (
        <div className="wiki-banner wiki-banner-warn">
          <span style={{ display: "inline-flex", alignItems: "center", gap: "7px" }}>
            <Lock size={14} />
            <span>
              <strong>편집 보호됨</strong>
              {doc.lock_reason ? ` — ${doc.lock_reason}` : ""}
            </span>
          </span>
          <Link href={wikiHref(title, "/edit-request")} className="btn btn-sm">
            편집 요청 작성
          </Link>
        </div>
      )}

      {redirectedFrom && (
        <div className="wiki-banner wiki-banner-info">
          <span>
            <Link href={`${wikiHref(redirectedFrom)}?noredirect=1`} style={{ fontWeight: 700 }}>
              {redirectedFrom}
            </Link>{" "}
            문서에서 넘어왔습니다.
          </span>
          <Link href={`${wikiHref(redirectedFrom)}?noredirect=1`} className="btn btn-sm">
            원래 문서 보기
          </Link>
        </div>
      )}

      {viewingOldRev && displayRevNumber && (
        <div className="wiki-banner wiki-banner-warn">
          <span>
            현재 이 문서의 과거 판본(<strong>r{displayRevNumber}</strong>)을 열람하고 있습니다.
          </span>
          <Link href={wikiHref(title)} className="btn btn-sm">
            최신 판본으로 이동
          </Link>
        </div>
      )}

      {rendered && rendered.categoryRefs.length > 0 && (
        <nav className="doc-category-bar" aria-label="문서 분류">
          <span className="doc-category-label">분류:</span>
          {rendered.categoryRefs.map((cat) => (
            <Link
              key={cat.name}
              href={wikiHref(`분류:${cat.name}`)}
              className={`doc-category-chip ${cat.blur ? "is-blur" : ""}`}
              title={cat.blur ? "스포일러 방지 분류 (마우스를 올리면 표시됩니다)" : undefined}
            >
              {cat.name}
            </Link>
          ))}
        </nav>
      )}

      {rendered ? (
        <>
          <NamumarkContent
            html={rendered.html}
            showSectionControls={rendered.headings.length >= 2}
          />
          {rendered.headings.length >= 2 && (
            <ReaderFloatingDock hasToc={rendered.html.includes('id="toc"')} />
          )}
        </>
      ) : !isCategoryPage ? (
        <div className="wiki-empty-box">
          <h2 className="wiki-empty-title">해당 문서를 찾을 수 없습니다.</h2>
          <p className="wiki-empty-desc">
            <strong>&ldquo;{title}&rdquo;</strong> 문서는 아직 작성되지 않았습니다. 직접 새 문서를 만들어 위키를 채워 보세요!
          </p>
          <div style={{ display: "flex", justifyContent: "center", gap: "10px", flexWrap: "wrap" }}>
            <Link href={wikiHref(title, "/edit")} className="btn btn-primary">
              <FilePlus2 size={15} />
              <span>&ldquo;{title}&rdquo; 문서 작성하기</span>
            </Link>
            <Link href={wikiHref(title, "/history")} className="btn">
              <History size={15} />
              <span>과거 기록 확인</span>
            </Link>
          </div>

          {similarHits.length > 0 && (
            <div style={{ marginTop: "24px", textAlign: "left", maxWidth: "520px", marginInline: "auto" }}>
              <div style={{ fontSize: "13px", fontWeight: 700, marginBottom: "8px", color: "var(--text-secondary)" }}>
                비슷한 문서 검색 결과
              </div>
              <ul style={{ margin: 0, paddingLeft: "18px", fontSize: "13.5px" }}>
                {similarHits.map((hit) => (
                  <li key={hit.title} style={{ marginBottom: "4px" }}>
                    <Link href={wikiHref(hit.title)}>{hit.title}</Link>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      ) : null}

      {isCategoryPage && (
        <section style={{ marginTop: rendered ? "28px" : "4px" }}>
          {subCategories.length > 0 && (
            <div style={{ marginBottom: "22px" }}>
              <h2 className="section-sub-heading" style={{ marginTop: 0 }}>
                하위 분류 ({subCategories.length}개)
              </h2>
              <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
                {subCategories.map((sub) => (
                  <Link
                    key={sub.title}
                    href={wikiHref(sub.title)}
                    className="doc-category-chip"
                  >
                    {sub.title.replace(/^분류:/, "")}
                  </Link>
                ))}
              </div>
            </div>
          )}

          <h2 className="section-sub-heading" style={{ marginTop: 0 }}>
            &ldquo;{name}&rdquo; 분류에 속하는 문서 ({regularMembers.length}개)
          </h2>

          {sortedGroups.length > 0 ? (
            <div className="cat-group-grid">
              {sortedGroups.map(([group, members]) => (
                <div key={group} className="cat-group-card">
                  <h3 className="cat-group-heading">{group}</h3>
                  <ul className="cat-group-list">
                    {members.map((m) => (
                      <li key={m.title}>
                        <Link href={wikiHref(m.title)}>{m.title}</Link>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          ) : (
            <p style={{ color: "var(--text-muted)", fontSize: "14px" }}>
              이 분류에 속한 문서가 아직 없습니다. 문서 본문에 <code>[[분류:{name}]]</code>을 추가해 보세요.
            </p>
          )}
        </section>
      )}
    </article>
  );
}
