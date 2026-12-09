# swifitNEST (WikiON) — Next.js 기반 나무마크 지원 위키엔진

기존 Svelte 프로토타입에서 **Next.js (App Router) + TypeScript + SQLite + 자체 나무마크(Namumark) 파서**로 전면 리빌드된 풀스택 위키엔진입니다.

## 주요 기능

### 1. 자체 나무마크(Namumark) 파서 & 렌더러 (`src/lib/namumark/`)
- **문단 & 목차**: `=` ~ `======` 계층 자동 번호 부여, 기본 접힘 문단(`==# 제목 #==`), 클릭 접기/펼치기, 전체 문단 접기/펼치기, `[편집]` 문단 부분 편집, `[목차]` / `[tableofcontents]`
- **텍스트 서식**: `'''굵게'''`, `''기울임''`, `~~취소선~~`, `--취소선--`, `__밑줄__`, `^^위첨자^^`, `,,아래첨자,,`, `{{{+1~+5}}}`, `{{{-1~-5}}}`, `{{{#색상}}}`, 라이트/다크 이중 색상 `{{{#light,#dark}}}`
- **수식 (KaTeX)**: `<math>LaTeX</math>` 및 `[math(LaTeX)]` 서버 사이드 수식 렌더링
- **코드 구문 강조**: `{{{#!syntax lang ...}}}` 구문 하이라이팅(TS/JS/Python/SQL/Bash/JSON/HTML/C/Rust/Go 등) + 원클릭 복사 버튼
- **링크 · 분류 · 각주**: 내부/상대/외부 링크, 레드링크(미작성 문서) 자동 판별, `[[분류:...]]` 자동 추출 및 초성별 분류 페이지, `[* 내용]` / `[*이름 내용]` / `[*이름]` 각주 및 클릭 팝오버 미리보기
- **표 & 블록**: `||...||` 표(가로/세로 병합, 정렬, 셀/행/열/표 배경색 및 다크모드 색상, 캡션), `{{{#!folding}}}`, `{{{#!wiki style="..."}}}`, 인용문 `>`, 중첩 목록
- **매크로 & 넘겨주기**: `[date]`, `[datetime]`, `[age(...)]`, `[dday(...)]`, `[ruby(...)]`, `[anchor(이름)]`, `[pagecount]`, `[pagecount(이름공간)]`, `[youtube(...)]`, `[include(틀:..., key=val)]`, `#redirect` / `#넘겨주기`
- **보안**: HTML 이스케이프, 허용 CSS 속성 화이트리스트, 위험 URL 스킴(`javascript:`, `vbscript:`, `data:`) 차단

### 2. 완전한 위키 워크플로우 & 특수 문서
- **편집기 (`/edit/[...title]`)**: 분할 화면 실시간 나무마크 미리보기, 서식/수식/색상/표/코드 툴바, `localStorage` 자동 임시저장 초안 복원, `Tab` 들여쓰기, `Ctrl/Cmd+S` 저장, 편집 충돌 감지
- **문서 관리 & 보호**: 리비전 역사(`/history/[...title]`), 판본 간 Diff 비교(`/diff/[...title]`), 되돌리기, 삭제, 나무마크 원본 보기(`/raw/[...title]`), 문서 이동/이름 변경 + 넘겨주기 생성(`/move/[...title]`), **문서 편집 보호(잠금)**
- **문서 그래프 · 통계 · 백업**: 역링크(`/backlink/[...title]`), 최근 변경(`/recent`), 기여자 프로필(`/contribution/[author]`), **위키 통계·기여자 순위·JSON/나무마크 백업(`/stats`, `/api/export`)**, 작성 필요한 문서(`/wanted`), 고립된 문서(`/orphaned`), 분류가 없는 문서(`/uncategorized`), 전체 문서 색인(`/all`), 임의 문서(`/random`)
- **개인화 & 빠른 탐색**: **관심 문서 즐겨찾기 & 최근 열람 기록(`/bookmarks`)**, **`Cmd/Ctrl+K` 스포트라이트 커맨드 팔레트**, `/` 검색창 즉시 포커스 + 화살표 키 탐색, 하위 문서 브레드크럼 및 예상 읽기 시간 표시
- **토론 & UI/UX**: 나무마크 렌더링을 지원하는 문서별 토론(`/discuss/[...title]`) 및 최근 토론(`/recent-discuss`), 라이트/다크 테마 전환, 플로팅 독(맨 위로/목차/아래로), 글로벌 토스트 알림, 백과사전형 인쇄 스타일시트(`@media print`)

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
