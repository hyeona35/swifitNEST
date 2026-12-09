import type { Metadata } from "next";
import { JetBrains_Mono, Noto_Sans_KR } from "next/font/google";
import Link from "next/link";
import { ToastContainer } from "@/components/ToastContainer";
import { WikiHeader } from "@/components/WikiHeader";
import { WikiSidebar } from "@/components/WikiSidebar";
import { wikiHref, WIKI_ENGINE_NAME, WIKI_NAME } from "@/lib/wiki-utils";
import "katex/dist/katex.min.css";
import "./globals.css";

const notoSansKr = Noto_Sans_KR({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-noto-sans-kr",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-jetbrains-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: `${WIKI_NAME} — 나무마크 지원 Next.js 위키엔진`,
    template: `%s — ${WIKI_NAME}`,
  },
  description:
    "Next.js App Router, SQLite, 자체 나무마크(Namumark) 파서로 구동되는 현대적 위키엔진 swifitNEST (WikiON).",
};

const themeInitScript = `
(function() {
  try {
    var saved = localStorage.getItem('swifitnest-theme');
    if (saved === 'dark' || saved === 'light') {
      document.documentElement.dataset.theme = saved;
    } else if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
      document.documentElement.dataset.theme = 'dark';
    }
  } catch (e) {}
})();
`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="ko"
      className={`${notoSansKr.variable} ${jetbrainsMono.variable}`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body>
        <WikiHeader />
        <div className="wiki-shell">
          <main className="wiki-main-card">{children}</main>
          <WikiSidebar />
        </div>
        <footer className="wiki-footer">
          <div className="wiki-footer-inner">
            <span>
              <strong>{WIKI_ENGINE_NAME}</strong> · Next.js + Namumark Wiki Engine · Provided by RaonCity
            </span>
            <div style={{ display: "flex", gap: "14px", flexWrap: "wrap" }}>
              <Link href={wikiHref("대문")}>대문</Link>
              <Link href={wikiHref("나무마크:문법 도움말")}>나무마크 문법</Link>
              <Link href="/recent">최근 변경</Link>
              <Link href="/recent-discuss">토론</Link>
              <Link href="/stats">통계 · 백업</Link>
            </div>
          </div>
        </footer>
        <ToastContainer />
      </body>
    </html>
  );
}
