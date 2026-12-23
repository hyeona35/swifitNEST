import type { Metadata } from "next";
import Link from "next/link";
import {
  AlertCircle,
  BarChart3,
  Clock,
  Download,
  FilePlus2,
  FileStack,
  FolderTree,
  FolderX,
  GitPullRequest,
  History,
  Lock,
  MessageSquare,
  Minimize2,
  Maximize2,
  Search,
  Shuffle,
  Star,
  Unlink,
  Upload,
} from "lucide-react";

export const metadata: Metadata = {
  title: "특수 문서",
  description: "미디어위키 Special:Pages 및 나무위키 특수 기능을 한곳에 모은 허브",
};

interface SpecialLinkItem {
  href: string;
  title: string;
  desc: string;
  icon: React.ReactNode;
}

const SPECIAL_GROUPS: { group: string; items: SpecialLinkItem[] }[] = [
  {
    group: "문서 유지보수 · 품질 관리",
    items: [
      {
        href: "/wanted",
        title: "작성 필요한 문서",
        desc: "다른 문서에서 빨간 링크로 참조되었지만 아직 생성되지 않은 문서 순위",
        icon: <AlertCircle size={16} />,
      },
      {
        href: "/orphaned",
        title: "고립된 문서",
        desc: "다른 문서에서 들어오는 링크(역링크)가 없는 일반 문서",
        icon: <Unlink size={16} />,
      },
      {
        href: "/uncategorized",
        title: "분류가 없는 문서",
        desc: "[[분류:...]] 태그가 아직 지정되지 않은 일반 문서",
        icon: <FolderX size={16} />,
      },
      {
        href: "/locked",
        title: "편집 보호된 문서",
        desc: "현재 잠금(편집 보호)이 설정된 문서 목록 및 편집 요청 바로가기",
        icon: <Lock size={16} />,
      },
      {
        href: "/short",
        title: "내용이 짧은 문서",
        desc: "토막글 보강이 필요한 바이트 크기 하위 문서 목록",
        icon: <Minimize2 size={16} />,
      },
      {
        href: "/long",
        title: "내용이 긴 문서",
        desc: "가장 방대한 서술을 담은 바이트 크기 상위 문서 목록",
        icon: <Maximize2 size={16} />,
      },
      {
        href: "/old",
        title: "편집된 지 오래된 문서",
        desc: "최신화가 필요한 오래된 일반 문서 목록",
        icon: <History size={16} />,
      },
    ],
  },
  {
    group: "위키 활동 · 통계 · 백업",
    items: [
      {
        href: "/recent",
        title: "최근 변경",
        desc: "작업 유형·이름공간 필터를 지원하는 실시간 편집 피드",
        icon: <Clock size={16} />,
      },
      {
        href: "/recent-discuss",
        title: "최근 토론",
        desc: "진행 중이거나 최근 활동이 있었던 토론 스레드 목록",
        icon: <MessageSquare size={16} />,
      },
      {
        href: "/edit-requests",
        title: "편집 요청",
        desc: "잠금 문서 등에 제출된 수정 제안을 검토하고 승인·반려",
        icon: <GitPullRequest size={16} />,
      },
      {
        href: "/stats",
        title: "위키 통계 · 리더보드",
        desc: "문서·리비전·이름공간 분포 차트 및 주요 기여자 순위",
        icon: <BarChart3 size={16} />,
      },
      {
        href: "/api/export",
        title: "전체 위키 JSON 백업",
        desc: "현재 등재된 모든 문서를 JSON 파일로 즉시 다운로드",
        icon: <Download size={16} />,
      },
    ],
  },
  {
    group: "탐색 · 개인화",
    items: [
      {
        href: "/all",
        title: "전체 문서 색인",
        desc: "이름공간별·초성별로 정리된 모든 문서 디렉터리",
        icon: <FileStack size={16} />,
      },
      {
        href: "/categories",
        title: "분류 목록",
        desc: "위키에 등재된 모든 분류와 소속 문서 수 디렉터리",
        icon: <FolderTree size={16} />,
      },
      {
        href: "/search",
        title: "전문 검색",
        desc: "문서 제목 및 본문 전체 키워드 검색",
        icon: <Search size={16} />,
      },
      {
        href: "/bookmarks",
        title: "관심 문서 · 최근 열람",
        desc: "즐겨찾기한 문서와 최근 방문한 문서 기록",
        icon: <Star size={16} />,
      },
      {
        href: "/new",
        title: "새 문서 작성",
        desc: "원하는 이름공간에 새 문서를 빠르게 생성",
        icon: <FilePlus2 size={16} />,
      },
      {
        href: "/upload",
        title: "파일 올리기",
        desc: "이미지를 업로드하고 [[파일:...]] 문법으로 문서에 삽입",
        icon: <Upload size={16} />,
      },
      {
        href: "/random",
        title: "임의 문서",
        desc: "무작위 위키 문서로 바로 이동",
        icon: <Shuffle size={16} />,
      },
    ],
  },
];

export default function SpecialPagesHub() {
  return (
    <section>
      <header className="doc-header">
        <div className="doc-title-group">
          <span className="doc-namespace-tag">특수 기능</span>
          <h1 className="doc-title">특수 문서 모음</h1>
          <div className="doc-meta">
            <span>미디어위키(Special:Pages)와 나무위키의 핵심 유지보수·탐색 도구 허브</span>
          </div>
        </div>
      </header>

      {SPECIAL_GROUPS.map((section) => (
        <div key={section.group} style={{ marginBottom: "26px" }}>
          <h2 className="section-sub-heading">{section.group}</h2>
          <div className="special-grid">
            {section.items.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="special-card"
                prefetch={item.href === "/random" || item.href === "/api/export" ? false : undefined}
              >
                <span className="special-card-icon">{item.icon}</span>
                <span className="special-card-body">
                  <span className="special-card-title">{item.title}</span>
                  <span className="special-card-desc">{item.desc}</span>
                </span>
              </Link>
            ))}
          </div>
        </div>
      ))}
    </section>
  );
}
