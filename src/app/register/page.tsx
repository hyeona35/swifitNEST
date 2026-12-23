import type { Metadata } from "next";
import { AuthFormClient } from "@/components/AuthFormClient";

export const metadata: Metadata = {
  title: "회원가입",
  description: "swifitNEST 위키 새 계정 만들기",
};

export default function RegisterPage() {
  return (
    <section>
      <header className="doc-header">
        <div className="doc-title-group">
          <span className="doc-namespace-tag">계정</span>
          <h1 className="doc-title">회원가입</h1>
          <div className="doc-meta">
            <span>새 위키 계정을 생성합니다. 최초로 가입한 계정은 자동으로 관리자(admin) 권한을 부여받습니다.</span>
          </div>
        </div>
      </header>
      <AuthFormClient mode="register" />
    </section>
  );
}
