# swifitNEST (WikiON) — Next.js 기반 나무마크 지원 위키엔진

기존 Svelte 프로토타입에서 **Next.js (App Router) + TypeScript + SQLite + 자체 나무마크(Namumark) 파서**로 전면 리빌드된 풀스택 위키엔진입니다.

## 주요 기능

### 1. 자체 나무마크(Namumark) 파서 & 렌더러 (`src/lib/namumark/`)
- **문단 & 목차**: `=` ~ `======` 계층 자동 번호 부여, 기본 접힘 문단(`==# 제목 #==`), 클릭 접기/펼치기, 전체 문단 접기/펼치기, `[편집]` 문단 부분 편집, `[목차]` / `[tableofcontents]`
- **텍스트 서식**: `'''굵게'''`, `''기울임''`, `~~취소선~~`, `--취소선--`, `__밑줄__`, `^^위첨자^^`, `,,아래첨자,,`, `{{{+1~+5}}}`, `{{{-1~-5}}}`, `{{{#색상}}}`, 라이트/다크 이중 색상 `{{{#light,#dark}}}`
- **수식 (KaTeX)**: `<math>LaTeX</math>` 및 `[math(LaTeX)]` 서버 사이드 수식 렌더링
- **코드 구문 강조**: `{{{#!syntax lang ...}}}` 구문 하이라이팅(TS/JS/Python/SQL/Bash/JSON/HTML/C/Rust/Go 등) + 원클릭 복사 버튼
- **링크 · 분류 · 각주 · 파일**: 내부/상대/외부 링크, 레드링크(미작성 문서) 자동 판별, `[[분류:...]]` 및 **스포일러 흐림 분류(`[[분류:이름#blur]]`)**, 하위 분류 자동 분리, **로컬 이미지 업로드(`/upload`) 및 `[[파일:파일명|width=&align=&border-radius=&bgcolor=&theme=light|dark]]` 네이티브 임베드**, `[* 내용]` / `[*이름 내용]` / `[*이름]` 각주 및 클릭 팝오버 미리보기
- **표 & 블록**: `||...||` 표(가로/세로 병합, `<^>`/`<v>`/`<rowtextalign>`/`<coltextalign>`/`<tabletextalign>`/`<keepall>`/`<rowkeepall>`/`<colkeepall>`, `\|\|` 이스케이프, 셀 내부 인라인 `#!if`/`#!folding`/`#!wiki`, 셀/행/열/표 배경색 및 다크모드 색상, 캡션), `{{{#!folding}}}`, **`{{{#!wiki style="..." dark-style="..."}}}`**, **`{{{#!if 조건 ...}}}` 틀 조건문**(문자열·숫자 비교 연산자), 공백 들여쓰기 문단, 인용문 `>`, 중첩 목록
- **매크로 & 넘겨주기**: `[date]`, `[datetime]`/`[now]`, `[age(...)]`, `[dday(...)]`, `[ruby(..., color=#light,#dark)]`, `[anchor(이름)]`, `[pagecount]`, `[pagecount(이름공간|분류:...)]`, `[youtube]`/`[vimeo]`/`[kakaotv]`/`[nico]` (`width=`, `height=`, `start=`, `end=` 옵션), `[include(틀:..., key=val)]` (`\,` 이스케이프 지원), `#redirect` / `#넘겨주기` (`#문단` 앵커 리다이렉트 지원)
- **보안**: HTML 이스케이프, 허용 CSS 속성 화이트리스트, 위험 URL 스킴(`javascript:`, `vbscript:`, `data:`) 차단, 업로드 이미지 확장자·용량·경로 검증

### 2. 완전한 위키 워크플로우 & 특수 문서
- **편집기 (`/edit/[...title]`)**: 분할 화면 실시간 나무마크 미리보기, 저장 전 변경점 Diff 탭, 서식/수식/색상/표/코드 툴바, `localStorage` 자동 임시저장 초안 복원, `Tab` 들여쓰기, `Ctrl/Cmd+S` 저장, 편집 충돌 감지
- **문서별 ACL · 편집 요청 · 사용자 계정**: 문서별 세부 권한 제어(`/acl/[...title]` — 읽기/편집/이동/삭제/토론/편집 요청별 `all`/`member`/`admin` 설정 및 API 강제), 잠금 문서 수정 제안 작성(`/edit-request/[...title]`), 전체 요청 대기열(`/edit-requests`) 및 Diff 검토 후 승인(잠금 우회 반영)/반려(`/edit-requests/[id]`), Zero-dependency `scrypt` + HMAC-SHA256 서명 쿠키 기반 회원가입·로그인·내 정보/비밀번호 변경(`/register`, `/login`, `/mypage`, `/api/auth/*`)
- **문서 관리 · 인용 · 보호**: 리비전 역사(`/history/[...title]`, 행별 원본 보기 및 사유 지정 되돌리기), 판본 간 Diff 비교(`/diff/[...title]`), 삭제, 나무마크 원본 보기(`/raw/[...title]`), 문서 이동/이름 변경 + 넘겨주기 생성(`/move/[...title]`), 이 문서 인용하기 & 영구 링크 모달, 문서 편집 보호(잠금) 및 **보호된 문서 목록(`/locked`)**, **파일 올리기(`/upload`)**
- **특수 문서 & 통계 · 백업**: 특수 문서 허브(`/special`), **분류 목록(`/categories`)**, 작성 필요한 문서(`/wanted`), 고립된 문서(`/orphaned`), 분류가 없는 문서(`/uncategorized`), 편집 보호된 문서(`/locked`), 짧은/긴/오래된 문서(`/short`, `/long`, `/old`), **링크·넘겨주기·틀 포함 유형별 역링크(`/backlink/[...title]`)**, 작업·이름공간 필터 지원 최근 변경(`/recent`), 기여자 프로필(`/contribution/[author]`), 위키 통계·기여자 순위·JSON/나무마크 백업(`/stats`, `/api/export`), 전체 문서 색인(`/all`), 임의 문서(`/random`)
- **개인화 & 빠른 탐색**: **위키백과식 내부 링크 호버 미리보기 카드**, 관심 문서 즐겨찾기 & 최근 열람 기록(`/bookmarks`), `Cmd/Ctrl+K` 스포트라이트 커맨드 팔레트, `/` 검색창 즉시 포커스 + 화살표 키 탐색, 하위 문서 브레드크럼 및 예상 읽기 시간 표시
- **토론 & UI/UX**: 나무마크 렌더링과 **댓글 숨김(블라인드)/복구**를 지원하는 문서별 토론(`/discuss/[...title]`) 및 최근 토론(`/recent-discuss`), 라이트/다크 테마 전환, 플로팅 독(맨 위로/목차/아래로), 글로벌 토스트 알림, 백과사전형 인쇄 스타일시트(`@media print`)

### 3. Zero-config 내장 데이터베이스
- Node.js 22 내장 `node:sqlite` 사용 (`data/wiki.db` 자동 생성 및 초기 시드 문서 탑재)

## 요구 사항

- Node.js `>= 22.5.0`

## 실행 방법

```bash
npm install
npm run dev
```

브라우저에서 `http://localhost:3000`으로 접속하면 초기 시드 문서(`대문`, `나무마크:문법 도움말`, `swifitNEST`, `틀:안내`, `위키엔진`)가 자동으로 준비됩니다.

## 테스트 및 빌드

```bash
npm test        # 나무마크 파서, Diff 엔진, SQLite DB 단위 테스트
npm run lint    # ESLint 검사
npm run build   # 프로덕션 빌드 검증
```
