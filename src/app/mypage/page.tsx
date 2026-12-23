import type { Metadata } from "next";
import Link from "next/link";
import { FileText, GitPullRequest, History, Shield, Star, User } from "lucide-react";
import { MyPageClient } from "@/components/MyPageClient";
import { getCurrentUser } from "@/lib/auth";
import { getAuthorContributions } from "@/lib/db";
import { wikiHref } from "@/lib/wiki-utils";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "내 정보",
  description: "swifitNEST 위키 계정 정보, 기여 요약, 비밀번호 설정",
};

export default async function MyPage() {
  const user = await getCurrentUser();

  if (!user) {
    return (
      <section>
        <header className="doc-header">
          <div className="doc-title-group">
            <span className="doc-namespace-tag">계정</span>
            <h1 className="doc-title">내 정보</h1>
          </div>
        </header>
        <div className="wiki-empty-box">
          <h2 className="wiki-empty-title">로그인이 필요합니다.</h2>
          <p className="wiki-empty-desc">
            계정 설정과 개인 기여 요약은 로그인 후 이용할 수 있습니다.
          </p>
          <div style={{ display: "flex", gap: "10px", justifyContent: "center", marginTop: "14px" }}>
            <Link href="/login" className="btn btn-primary">
              로그인
            </Link>
            <Link href="/register" className="btn">
              회원가입
            </Link>
          </div>
        </div>
      </section>
    );
  }

  const contrib = getAuthorContributions(user.username, 10);

  return (
    <section>
      <header className="doc-header">
        <div className="doc-title-group">
          <span className="doc-namespace-tag">
            {user.role === "admin" ? "관리자 (admin)" : "일반 사용자 (user)"}
          </span>
          <h1 className="doc-title" style={{ display: "inline-flex", alignItems: "center", gap: "8px" }}>
            <User size={22} />
            <span>{user.username}</span>
          </h1>
          <div className="doc-meta">
            <span>총 편집 {contrib.totalEdits}회</span>
            <span>기여 문서 {contrib.uniqueDocuments}건</span>
            <span>
              순 증감 {contrib.netBytes >= 0 ? `+${contrib.netBytes}` : contrib.netBytes} B
            </span>
          </div>
        </div>
      </header>

      <div className="special-grid">
        <Link href={wikiHref(`사용자:${user.username}`)} className="special-card">
          <span className="special-card-icon">
            <FileText size={16} />
          </span>
          <span className="special-card-body">
            <span className="special-card-title">사용자:{user.username}</span>
            <span className="special-card-desc">내 사용자 문서 열기 또는 작성하기</span>
          </span>
        </Link>
        <Link href={wikiHref(user.username, "/contribution")} className="special-card">
          <span className="special-card-icon">
            <History size={16} />
          </span>
          <span className="special-card-body">
            <span className="special-card-title">내 기여 내역</span>
            <span className="special-card-desc">편집 기록 및 참여한 토론 전체 보기</span>
          </span>
        </Link>
        <Link href="/bookmarks" className="special-card">
          <span className="special-card-icon">
            <Star size={16} />
          </span>
          <span className="special-card-body">
            <span className="special-card-title">관심 문서 · 최근 열람</span>
            <span className="special-card-desc">즐겨찾기한 문서와 방문 기록 관리</span>
          </span>
        </Link>
        <Link href="/edit-requests" className="special-card">
          <span className="special-card-icon">
            <GitPullRequest size={16} />
          </span>
          <span className="special-card-body">
            <span className="special-card-title">편집 요청 대기열</span>
            <span className="special-card-desc">제출된 편집 요청 확인 및 검토</span>
          </span>
        </Link>
        {user.role === "admin" && (
          <Link href="/locked" className="special-card">
            <span className="special-card-icon">
              <Shield size={16} />
            </span>
            <span className="special-card-body">
              <span className="special-card-title">편집 보호된 문서</span>
              <span className="special-card-desc">잠금 처리된 문서 및 ACL 현황 관리</span>
            </span>
          </Link>
        )}
      </div>

      <MyPageClient />
    </section>
  );
}
