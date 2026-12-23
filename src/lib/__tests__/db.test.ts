import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  acceptEditRequest,
  addDiscussionComment,
  checkDocumentAcl,
  createDiscussion,
  createEditRequest,
  createUser,
  deleteDocument,
  getAuthorContributions,
  getAllCategories,
  getBacklinks,
  getDocument,
  getDocumentAcl,
  getDiscussionWithComments,
  getEditRequests,
  getLockedPages,
  getOrphanedPages,
  getRevisions,
  getUncategorizedPages,
  getUserByUsername,
  getWantedPages,
  getWikiStats,
  moveDocument,
  rejectEditRequest,
  resetDbForTesting,
  revertDocument,
  saveDocument,
  setDiscussionCommentHidden,
  setDocumentAcl,
  setDocumentLock,
  updateUserPassword,
} from "../db";

describe("Wiki SQLite DB Layer", () => {
  beforeEach(() => {
    process.env.WIKI_DB_PATH = ":memory:";
    resetDbForTesting();
  });

  afterEach(() => {
    resetDbForTesting();
    delete process.env.WIKI_DB_PATH;
  });

  it("creates, edits, detects conflicts, reverts, and deletes documents", () => {
    const created = saveDocument({
      title: "테스트문서",
      content: "초기 내용 [[없는문서]]",
      summary: "최초 작성",
      author: "테스터",
    });
    expect(created.revision).toBe(1);

    const edited = saveDocument({
      title: "테스트문서",
      content: "수정된 내용 [[분류:연습]]",
      summary: "분류 추가",
      author: "테스터2",
      baseRevision: 1,
    });
    expect(edited.revision).toBe(2);

    expect(() =>
      saveDocument({
        title: "테스트문서",
        content: "충돌 내용",
        baseRevision: 1,
      }),
    ).toThrow(/편집 충돌/);

    const reverted = revertDocument("테스트문서", 1, "관리자");
    expect(reverted.revision).toBe(3);
    expect(reverted.content).toBe("초기 내용 [[없는문서]]");

    const deleted = deleteDocument("테스트문서", "관리자", "테스트 정리");
    expect(deleted?.is_deleted).toBe(1);
    expect(getDocument("테스트문서")).toBeNull();
  });

  it("moves documents preserving history & discussions and optionally leaves a redirect", () => {
    saveDocument({
      title: "옛이름",
      content: "[[분류:테스트]] 본문입니다.",
      author: "작성자",
    });
    const disc = createDiscussion({
      documentTitle: "옛이름",
      topic: "제목 변경 토론",
      author: "작성자",
      content: "새이름으로 옮깁시다.",
    });
    addDiscussionComment({
      discussionId: disc.id,
      author: "참여자",
      content: "찬성합니다.",
    });

    const moved = moveDocument({
      fromTitle: "옛이름",
      toTitle: "새이름",
      author: "이동자",
      leaveRedirect: true,
    });

    expect(moved.title).toBe("새이름");
    expect(moved.revision).toBe(2);

    const revs = getRevisions("새이름");
    expect(revs).toHaveLength(2);
    expect(revs[0].action).toBe("move");

    const oldStub = getDocument("옛이름");
    expect(oldStub?.redirect_target).toBe("새이름");

    const thread = getDiscussionWithComments(disc.id);
    expect(thread?.discussion.document_title).toBe("새이름");
    expect(thread?.comments).toHaveLength(2);
  });

  it("computes wanted, orphaned, uncategorized pages, and backlinks accurately", () => {
    saveDocument({
      title: "고립문서A",
      content: "링크 대상: [[아직없는대상]]",
      author: "테스터",
    });

    const wanted = getWantedPages(20);
    expect(wanted.some((w) => w.title === "아직없는대상" && w.linkCount === 1)).toBe(true);

    const backlinks = getBacklinks("아직없는대상");
    expect(backlinks.map((b) => b.title)).toContain("고립문서A");

    const orphaned = getOrphanedPages(50);
    expect(orphaned.some((o) => o.title === "고립문서A")).toBe(true);

    const uncategorized = getUncategorizedPages(50);
    expect(uncategorized.some((u) => u.title === "고립문서A")).toBe(true);
  });

  it("aggregates author edit and discussion contributions accurately", () => {
    saveDocument({
      title: "기여테스트1",
      content: "첫 번째 문서",
      author: "기여자X",
    });
    saveDocument({
      title: "기여테스트2",
      content: "두 번째 문서",
      author: "기여자X",
    });
    createDiscussion({
      documentTitle: "기여테스트1",
      topic: "기여 토론",
      author: "기여자X",
      content: "의견 남깁니다.",
    });

    const contrib = getAuthorContributions("기여자X");
    expect(contrib.totalEdits).toBe(2);
    expect(contrib.uniqueDocuments).toBe(2);
    expect(contrib.netBytes).toBeGreaterThan(0);
    expect(contrib.discussions).toHaveLength(1);
  });

  it("enforces document lock protection and computes wiki stats", () => {
    saveDocument({
      title: "보호문서",
      content: "중요한 내용",
      author: "관리자",
    });

    const locked = setDocumentLock("보호문서", true, "훼손 방지");
    expect(locked.is_locked).toBe(1);
    expect(locked.lock_reason).toBe("훼손 방지");

    expect(() =>
      saveDocument({ title: "보호문서", content: "반달 시도" }),
    ).toThrow(/편집 보호/);

    expect(() => deleteDocument("보호문서")).toThrow(/편집 보호/);
    expect(() => moveDocument({ fromTitle: "보호문서", toTitle: "다른이름" })).toThrow(/편집 보호/);

    const stats = getWikiStats();
    expect(stats.totalDocuments).toBeGreaterThanOrEqual(1);
    expect(stats.lockedDocuments).toBe(1);
    expect(stats.topContributors.length).toBeGreaterThan(0);

    const unlocked = setDocumentLock("보호문서", false);
    expect(unlocked.is_locked).toBe(0);
    const updated = saveDocument({ title: "보호문서", content: "해제 후 정상 수정" });
    expect(updated.revision).toBe(2);
  });

  it("tracks typed backlinks (link, redirect, include) accurately", () => {
    saveDocument({ title: "대상문서", content: "대상입니다." });
    saveDocument({ title: "일반참조", content: "[[대상문서]]로 링크합니다." });
    saveDocument({ title: "넘겨주기문서", content: "#redirect 대상문서" });
    saveDocument({ title: "틀포함문서", content: "[include(대상문서)]" });

    expect(getBacklinks("대상문서", "all")).toHaveLength(3);
    expect(getBacklinks("대상문서", "link").map((b) => b.title)).toEqual(["일반참조"]);
    expect(getBacklinks("대상문서", "redirect").map((b) => b.title)).toEqual(["넘겨주기문서"]);
    expect(getBacklinks("대상문서", "include").map((b) => b.title)).toEqual(["틀포함문서"]);
  });

  it("supports edit requests on locked documents (create, accept bypassing lock, reject)", () => {
    saveDocument({
      title: "잠금문서",
      content: "원본 내용",
      author: "관리자",
    });
    setDocumentLock("잠금문서", true, "편집 보호 테스트");

    const req1 = createEditRequest({
      documentTitle: "잠금문서",
      proposedContent: "원본 내용\n추가된 문단",
      summary: "오탈자 및 문단 보강",
      author: "기여자A",
    });
    expect(req1.status).toBe("open");
    expect(req1.base_revision).toBe(1);

    const req2 = createEditRequest({
      documentTitle: "잠금문서",
      proposedContent: "반려될 내용",
      summary: "불필요한 수정",
      author: "기여자B",
    });

    expect(getEditRequests({ documentTitle: "잠금문서", status: "open" })).toHaveLength(2);

    const accepted = acceptEditRequest({
      id: req1.id,
      reviewer: "관리자",
      reviewComment: "유용한 보강입니다.",
    });
    expect(accepted.request.status).toBe("accepted");
    expect(accepted.document.revision).toBe(2);
    expect(accepted.document.content).toBe("원본 내용\n추가된 문단");
    expect(accepted.document.is_locked).toBe(1);

    const rejected = rejectEditRequest({
      id: req2.id,
      reviewer: "관리자",
      reviewComment: "중복 제안",
    });
    expect(rejected.status).toBe("rejected");
    expect(rejected.review_comment).toBe("중복 제안");

    expect(() => acceptEditRequest({ id: req2.id })).toThrow(/이미 처리된/);
  });

  it("manages user accounts (first user admin, case-insensitive uniqueness) and lists locked pages", () => {
    const first = createUser({ username: "AdminUser", passwordHash: "hash1" });
    expect(first.role).toBe("admin");

    const second = createUser({ username: "NormalUser", passwordHash: "hash2" });
    expect(second.role).toBe("user");

    expect(() => createUser({ username: "adminuser", passwordHash: "hash3" })).toThrow(/이미 사용 중/);
    expect(getUserByUsername("ADMINUSER")?.id).toBe(first.id);

    saveDocument({ title: "보호목록테스트", content: "내용" });
    setDocumentLock("보호목록테스트", true, "문서 보호");
    const lockedList = getLockedPages(50);
    expect(lockedList.some((p) => p.title === "보호목록테스트" && p.lock_reason === "문서 보호")).toBe(true);
  });

  it("enforces granular per-document ACL rules (all, member, admin)", () => {
    const defaults = getDocumentAcl("ACL문서");
    expect(defaults.read).toBe("all");
    expect(defaults.edit).toBe("all");

    const updated = setDocumentAcl(
      "ACL문서",
      { read: "member", edit: "admin", discuss: "member" },
      "관리자",
    );
    expect(updated.read).toBe("member");
    expect(updated.edit).toBe("admin");
    expect(updated.move).toBe("all");

    expect(checkDocumentAcl("ACL문서", "read", null).allowed).toBe(false);
    expect(checkDocumentAcl("ACL문서", "read", { role: "user" }).allowed).toBe(true);
    expect(checkDocumentAcl("ACL문서", "edit", { role: "user" }).allowed).toBe(false);
    expect(checkDocumentAcl("ACL문서", "edit", { role: "admin" }).allowed).toBe(true);
  });

  it("lists all categories, updates user passwords, and hides/restores discussion comments", () => {
    saveDocument({ title: "분류테스트1", content: "[[분류:테스트분류A]][[분류:테스트분류B]]" });
    saveDocument({ title: "분류테스트2", content: "[[분류:테스트분류A]]" });
    const cats = getAllCategories();
    expect(cats.find((c) => c.name === "테스트분류A")?.count).toBe(2);
    expect(cats.find((c) => c.name === "테스트분류B")?.count).toBe(1);

    const user = createUser({ username: "비번유저", passwordHash: "oldhash" });
    updateUserPassword(user.id, "newhash");
    expect(getUserByUsername("비번유저")?.password_hash).toBe("newhash");

    const disc = createDiscussion({
      documentTitle: "분류테스트1",
      topic: "블라인드 테스트",
      author: "유저",
      content: "첫 댓글",
    });
    const thread = getDiscussionWithComments(disc.id);
    const commentId = thread!.comments[0].id;
    const hidden = setDiscussionCommentHidden(commentId, true, "관리자");
    expect(hidden?.is_hidden).toBe(1);
    expect(hidden?.hidden_by).toBe("관리자");

    const restored = setDiscussionCommentHidden(commentId, false);
    expect(restored?.is_hidden).toBe(0);
    expect(restored?.hidden_by).toBeNull();
  });
});
