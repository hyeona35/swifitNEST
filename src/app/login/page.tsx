import type { Metadata } from "next";
import { AuthFormClient } from "@/components/AuthFormClient";

export const metadata: Metadata = {
  title: "로그인",
  description: "swifitNEST 위키 계정 로그인",
};

export default function LoginPage() {
  return (
    <section>
      <header className="doc-header">
        <div className="doc-title-group">
          <span className="doc-namespace-tag">계정</span>
          <h1 className="doc-title">로그인</h1>
          <div className="doc-meta">
            <span>로그인하면 편집·토론·편집 요청 시 작성자 닉네임이 자동으로 연동됩니다.</span>
          </div>
        </div>
      </header>
      <AuthFormClient mode="login" />
    </section>
  );
}
