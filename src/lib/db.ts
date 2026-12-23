import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { hasUploadedFile } from "./files";
import { extractNamumarkMetadata, renderNamumark } from "./namumark";
import type { NamumarkResult } from "./namumark";
import { SEED_DOCUMENTS } from "./seed";
import { normalizeTitle, parseNamespace } from "./wiki-utils";

export interface WikiDocument {
  id: number;
  title: string;
  namespace: string;
  content: string;
  revision: number;
  is_deleted: number;
  is_locked: number;
  lock_reason: string | null;
  redirect_target: string | null;
  created_at: string;
  updated_at: string;
}

export interface WikiRevision {
  id: number;
  document_title: string;
  revision: number;
  content: string;
  summary: string;
  author: string;
  byte_diff: number;
  byte_length: number;
  action: "create" | "edit" | "revert" | "delete" | "restore" | "move";
  created_at: string;
}

export interface WikiDiscussion {
  id: number;
  document_title: string;
  topic: string;
  status: "open" | "closed";
  author: string;
  comment_count: number;
  created_at: string;
  updated_at: string;
}

export interface WikiDiscussionComment {
  id: number;
  discussion_id: number;
  comment_number: number;
  author: string;
  content: string;
  is_hidden?: number;
  hidden_by?: string | null;
  created_at: string;
}

export interface SearchHit {
  title: string;
  namespace: string;
  snippet: string;
  updated_at: string;
  matchType: "title" | "content";
}

function toPlain<T>(row: unknown): T {
  return { ...(row as Record<string, unknown>) } as T;
}

function toPlainList<T>(rows: unknown[]): T[] {
  return rows.map((r) => toPlain<T>(r));
}

const globalForDb = globalThis as unknown as {
  __swifitnestDb?: DatabaseSync;
};

function getDbPath(): string {
  if (process.env.WIKI_DB_PATH) return process.env.WIKI_DB_PATH;
  return path.join(process.cwd(), "data", "wiki.db");
}

function initSchema(db: DatabaseSync) {
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS documents (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL UNIQUE,
      namespace TEXT NOT NULL DEFAULT '문서',
      content TEXT NOT NULL DEFAULT '',
      revision INTEGER NOT NULL DEFAULT 1,
      is_deleted INTEGER NOT NULL DEFAULT 0,
      is_locked INTEGER NOT NULL DEFAULT 0,
      lock_reason TEXT,
      redirect_target TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_documents_namespace ON documents(namespace);
    CREATE INDEX IF NOT EXISTS idx_documents_updated_at ON documents(updated_at DESC);

    CREATE TABLE IF NOT EXISTS revisions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      document_title TEXT NOT NULL,
      revision INTEGER NOT NULL,
      content TEXT NOT NULL,
      summary TEXT NOT NULL DEFAULT '',
      author TEXT NOT NULL DEFAULT '익명',
      byte_diff INTEGER NOT NULL DEFAULT 0,
      byte_length INTEGER NOT NULL DEFAULT 0,
      action TEXT NOT NULL DEFAULT 'edit',
      created_at TEXT NOT NULL,
      UNIQUE(document_title, revision)
    );

    CREATE INDEX IF NOT EXISTS idx_revisions_doc ON revisions(document_title, revision DESC);
    CREATE INDEX IF NOT EXISTS idx_revisions_created ON revisions(created_at DESC);

    CREATE TABLE IF NOT EXISTS document_links (
      source_title TEXT NOT NULL,
      target_title TEXT NOT NULL,
      link_type TEXT NOT NULL DEFAULT 'link',
      PRIMARY KEY (source_title, target_title)
    );

    CREATE INDEX IF NOT EXISTS idx_links_target ON document_links(target_title);

    CREATE TABLE IF NOT EXISTS document_categories (
      document_title TEXT NOT NULL,
      category_name TEXT NOT NULL,
      PRIMARY KEY (document_title, category_name)
    );

    CREATE INDEX IF NOT EXISTS idx_categories_name ON document_categories(category_name);

    CREATE TABLE IF NOT EXISTS discussions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      document_title TEXT NOT NULL,
      topic TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'open',
      author TEXT NOT NULL DEFAULT '익명',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_discussions_doc ON discussions(document_title, updated_at DESC);

    CREATE TABLE IF NOT EXISTS discussion_comments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      discussion_id INTEGER NOT NULL,
      comment_number INTEGER NOT NULL,
      author TEXT NOT NULL DEFAULT '익명',
      content TEXT NOT NULL,
      created_at TEXT NOT NULL,
      FOREIGN KEY (discussion_id) REFERENCES discussions(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_comments_disc ON discussion_comments(discussion_id, comment_number ASC);

    CREATE TABLE IF NOT EXISTS edit_requests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      document_title TEXT NOT NULL,
      base_revision INTEGER NOT NULL DEFAULT 0,
      proposed_content TEXT NOT NULL,
      summary TEXT NOT NULL DEFAULT '',
      author TEXT NOT NULL DEFAULT '익명',
      status TEXT NOT NULL DEFAULT 'open',
      reviewer TEXT,
      review_comment TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_edit_requests_status ON edit_requests(status, id DESC);
    CREATE INDEX IF NOT EXISTS idx_edit_requests_doc ON edit_requests(document_title, id DESC);

    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT NOT NULL UNIQUE COLLATE NOCASE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'user',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS document_acls (
      document_title TEXT NOT NULL,
      action TEXT NOT NULL,
      condition TEXT NOT NULL DEFAULT 'all',
      updated_by TEXT NOT NULL DEFAULT '관리자',
      updated_at TEXT NOT NULL,
      PRIMARY KEY (document_title, action)
    );
  `);

  // Safe migration for existing SQLite databases created before document lock / link_type support
  const cols = db.prepare("PRAGMA table_info(documents)").all() as { name: string }[];
  const colNames = new Set(cols.map((c) => c.name));
  if (!colNames.has("is_locked")) {
    db.exec("ALTER TABLE documents ADD COLUMN is_locked INTEGER NOT NULL DEFAULT 0");
  }
  if (!colNames.has("lock_reason")) {
    db.exec("ALTER TABLE documents ADD COLUMN lock_reason TEXT");
  }
  const linkCols = db.prepare("PRAGMA table_info(document_links)").all() as { name: string }[];
  const linkColNames = new Set(linkCols.map((c) => c.name));
  if (!linkColNames.has("link_type")) {
    db.exec("ALTER TABLE document_links ADD COLUMN link_type TEXT NOT NULL DEFAULT 'link'");
  }
  const commentCols = db.prepare("PRAGMA table_info(discussion_comments)").all() as { name: string }[];
  const commentColNames = new Set(commentCols.map((c) => c.name));
  if (!commentColNames.has("is_hidden")) {
    db.exec("ALTER TABLE discussion_comments ADD COLUMN is_hidden INTEGER NOT NULL DEFAULT 0");
  }
  if (!commentColNames.has("hidden_by")) {
    db.exec("ALTER TABLE discussion_comments ADD COLUMN hidden_by TEXT");
  }
}

function seedIfEmpty(db: DatabaseSync) {
  const countRow = db.prepare("SELECT COUNT(*) as cnt FROM documents").get() as { cnt: number };
  if (countRow.cnt > 0) return;

  for (const doc of SEED_DOCUMENTS) {
    saveDocumentInternal(db, {
      title: doc.title,
      content: doc.content,
      summary: doc.summary,
      author: doc.author,
    });
  }

  // Seed one initial discussion thread on 대문
  const now = new Date().toISOString();
  const res = db
    .prepare(
      "INSERT INTO discussions (document_title, topic, status, author, created_at, updated_at) VALUES (?, ?, 'open', ?, ?, ?)",
    )
    .run("대문", "swifitNEST Next.js 리빌드 오픈 안내 및 피드백 스레드", "RaonCity", now, now);

  const discussionId = Number(res.lastInsertRowid);
  db.prepare(
    "INSERT INTO discussion_comments (discussion_id, comment_number, author, content, created_at) VALUES (?, 1, ?, ?, ?)",
  ).run(
    discussionId,
    "RaonCity",
    "기존 Svelte 프로토타입에서 Next.js App Router + 자체 나무마크 엔진으로 리빌드되었습니다! 필요한 문법이나 기능 제안이 있다면 이곳에 자유롭게 남겨주세요.",
    now,
  );
}

export function getDb(): DatabaseSync {
  if (!globalForDb.__swifitnestDb) {
    const dbPath = getDbPath();
    if (dbPath !== ":memory:") {
      fs.mkdirSync(path.dirname(dbPath), { recursive: true });
    }
    const db = new DatabaseSync(dbPath);
    initSchema(db);
    seedIfEmpty(db);
    globalForDb.__swifitnestDb = db;
  }
  return globalForDb.__swifitnestDb;
}

function updateDocumentIndexes(db: DatabaseSync, title: string, content: string, isDeleted: boolean): string | null {
  db.prepare("DELETE FROM document_links WHERE source_title = ?").run(title);
  db.prepare("DELETE FROM document_categories WHERE document_title = ?").run(title);

  if (isDeleted) return null;

  const meta = extractNamumarkMetadata(content, title);

  const insertLink = db.prepare(
    "INSERT OR IGNORE INTO document_links (source_title, target_title, link_type) VALUES (?, ?, ?)",
  );
  if (meta.redirect && meta.redirect !== title) {
    insertLink.run(title, meta.redirect, "redirect");
  }
  const includeSet = new Set(meta.includes);
  for (const inc of includeSet) {
    if (inc && inc !== title) {
      insertLink.run(title, inc, "include");
    }
  }
  for (const target of meta.links) {
    if (target && target !== title) {
      insertLink.run(title, target, "link");
    }
  }

  const insertCat = db.prepare(
    "INSERT OR IGNORE INTO document_categories (document_title, category_name) VALUES (?, ?)",
  );
  for (const cat of meta.categories) {
    if (cat) {
      insertCat.run(title, cat);
    }
  }

  return meta.redirect;
}

export interface SaveDocumentInput {
  title: string;
  content: string;
  summary?: string;
  author?: string;
  baseRevision?: number | null;
  actionOverride?: "create" | "edit" | "revert" | "restore";
  bypassLock?: boolean;
}

function saveDocumentInternal(db: DatabaseSync, input: SaveDocumentInput): WikiDocument {
  const title = normalizeTitle(input.title);
  if (!title) {
    throw new Error("문서 제목을 입력해 주세요.");
  }

  const { namespace } = parseNamespace(title);
  const content = input.content.replace(/\r\n/g, "\n");
  const summary = (input.summary || "").trim();
  const author = (input.author || "익명").trim() || "익명";
  const now = new Date().toISOString();
  const newByteLen = Buffer.byteLength(content, "utf8");

  const existingRow = db.prepare("SELECT * FROM documents WHERE title = ?").get(title);
  const existing = existingRow ? toPlain<WikiDocument>(existingRow) : null;

  if (existing && !existing.is_deleted && existing.is_locked && !input.bypassLock) {
    throw new Error(
      `편집 보호(잠금) 상태인 문서입니다.${existing.lock_reason ? ` (사유: ${existing.lock_reason})` : ""}`,
    );
  }

  if (
    existing &&
    input.baseRevision !== undefined &&
    input.baseRevision !== null &&
    existing.revision !== input.baseRevision
  ) {
    throw new Error(
      `편집 충돌이 발생했습니다. (현재 r${existing.revision}, 편집 기준 r${input.baseRevision}) 새로고침 후 다시 시도해 주세요.`,
    );
  }

  db.exec("BEGIN");
  try {
    let nextRev = 1;
    let byteDiff = newByteLen;
    let action: WikiRevision["action"] = "create";

    if (!existing) {
      const redirectTarget = updateDocumentIndexes(db, title, content, false);
      db.prepare(
        `INSERT INTO documents (title, namespace, content, revision, is_deleted, redirect_target, created_at, updated_at)
         VALUES (?, ?, ?, 1, 0, ?, ?, ?)`,
      ).run(title, namespace, content, redirectTarget, now, now);
    } else {
      nextRev = existing.revision + 1;
      const prevByteLen = existing.is_deleted ? 0 : Buffer.byteLength(existing.content, "utf8");
      byteDiff = newByteLen - prevByteLen;
      action = input.actionOverride ?? (existing.is_deleted ? "restore" : "edit");

      const redirectTarget = updateDocumentIndexes(db, title, content, false);
      db.prepare(
        `UPDATE documents
         SET namespace = ?, content = ?, revision = ?, is_deleted = 0, redirect_target = ?, updated_at = ?
         WHERE title = ?`,
      ).run(namespace, content, nextRev, redirectTarget, now, title);
    }

    db.prepare(
      `INSERT INTO revisions (document_title, revision, content, summary, author, byte_diff, byte_length, action, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(title, nextRev, content, summary, author, byteDiff, newByteLen, action, now);

    db.exec("COMMIT");
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }

  const saved = db.prepare("SELECT * FROM documents WHERE title = ?").get(title);
  return toPlain<WikiDocument>(saved);
}

export function saveDocument(input: SaveDocumentInput): WikiDocument {
  return saveDocumentInternal(getDb(), input);
}

export function deleteDocument(titleRaw: string, author = "익명", summary = "문서 삭제"): WikiDocument | null {
  const db = getDb();
  const title = normalizeTitle(titleRaw);
  const existingRow = db.prepare("SELECT * FROM documents WHERE title = ?").get(title);
  if (!existingRow) return null;
  const existing = toPlain<WikiDocument>(existingRow);
  if (existing.is_deleted) return existing;
  if (existing.is_locked) {
    throw new Error(
      `편집 보호(잠금) 상태인 문서는 삭제할 수 없습니다.${existing.lock_reason ? ` (사유: ${existing.lock_reason})` : ""}`,
    );
  }

  const now = new Date().toISOString();
  const nextRev = existing.revision + 1;
  const prevByteLen = Buffer.byteLength(existing.content, "utf8");

  db.exec("BEGIN");
  try {
    updateDocumentIndexes(db, title, "", true);
    db.prepare(
      `UPDATE documents
       SET content = '', revision = ?, is_deleted = 1, redirect_target = NULL, updated_at = ?
       WHERE title = ?`,
    ).run(nextRev, now, title);

    db.prepare(
      `INSERT INTO revisions (document_title, revision, content, summary, author, byte_diff, byte_length, action, created_at)
       VALUES (?, ?, '', ?, ?, ?, 0, 'delete', ?)`,
    ).run(title, nextRev, summary.trim() || "문서 삭제", author.trim() || "익명", -prevByteLen, now);

    db.exec("COMMIT");
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }

  const updated = db.prepare("SELECT * FROM documents WHERE title = ?").get(title);
  return toPlain<WikiDocument>(updated);
}

export function revertDocument(titleRaw: string, targetRevision: number, author = "익명", summary?: string): WikiDocument {
  const db = getDb();
  const title = normalizeTitle(titleRaw);
  const revRow = db
    .prepare("SELECT * FROM revisions WHERE document_title = ? AND revision = ?")
    .get(title, targetRevision);
  if (!revRow) {
    throw new Error(`r${targetRevision} 판본을 찾을 수 없습니다.`);
  }
  const rev = toPlain<WikiRevision>(revRow);
  return saveDocumentInternal(db, {
    title,
    content: rev.content,
    summary: summary?.trim() || `r${targetRevision} 판본으로 되돌림`,
    author,
    actionOverride: "revert",
  });
}

export function getDocument(titleRaw: string): WikiDocument | null {
  const db = getDb();
  const title = normalizeTitle(titleRaw);
  const row = db.prepare("SELECT * FROM documents WHERE title = ? AND is_deleted = 0").get(title);
  return row ? toPlain<WikiDocument>(row) : null;
}

export function getDocumentIncludingDeleted(titleRaw: string): WikiDocument | null {
  const db = getDb();
  const title = normalizeTitle(titleRaw);
  const row = db.prepare("SELECT * FROM documents WHERE title = ?").get(title);
  return row ? toPlain<WikiDocument>(row) : null;
}

export function getRevision(titleRaw: string, revision: number): WikiRevision | null {
  const db = getDb();
  const title = normalizeTitle(titleRaw);
  const row = db
    .prepare("SELECT * FROM revisions WHERE document_title = ? AND revision = ?")
    .get(title, revision);
  return row ? toPlain<WikiRevision>(row) : null;
}

export function getRevisions(titleRaw: string, limit = 50): WikiRevision[] {
  const db = getDb();
  const title = normalizeTitle(titleRaw);
  const rows = db
    .prepare("SELECT * FROM revisions WHERE document_title = ? ORDER BY revision DESC LIMIT ?")
    .all(title, limit);
  return toPlainList<WikiRevision>(rows);
}

export function getRecentChanges(limit = 30): WikiRevision[] {
  const db = getDb();
  const rows = db
    .prepare("SELECT * FROM revisions ORDER BY id DESC LIMIT ?")
    .all(limit);
  return toPlainList<WikiRevision>(rows);
}

export function getRecentChangesFiltered(opts: {
  limit?: number;
  action?: string;
  namespace?: string;
}): WikiRevision[] {
  const db = getDb();
  const limit = opts.limit ?? 60;
  const where: string[] = [];
  const params: (string | number)[] = [];

  if (opts.action && opts.action !== "all") {
    where.push("r.action = ?");
    params.push(opts.action);
  }
  if (opts.namespace && opts.namespace !== "전체") {
    where.push("d.namespace = ?");
    params.push(opts.namespace);
  }

  const whereSql = where.length > 0 ? `WHERE ${where.join(" AND ")}` : "";
  const sql = `
    SELECT r.*
    FROM revisions r
    LEFT JOIN documents d ON d.title = r.document_title
    ${whereSql}
    ORDER BY r.id DESC
    LIMIT ?
  `;
  params.push(limit);
  const rows = db.prepare(sql).all(...params);
  return toPlainList<WikiRevision>(rows);
}

export interface RankedPageItem {
  title: string;
  namespace: string;
  byteLength: number;
  revision: number;
  updated_at: string;
}

export function getShortestPages(limit = 50): RankedPageItem[] {
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT title, namespace, LENGTH(CAST(content AS BLOB)) as byteLength, revision, updated_at
       FROM documents
       WHERE is_deleted = 0 AND redirect_target IS NULL AND namespace = '문서'
       ORDER BY byteLength ASC, title ASC
       LIMIT ?`,
    )
    .all(limit);
  return toPlainList<RankedPageItem>(rows);
}

export function getLongestPages(limit = 50): RankedPageItem[] {
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT title, namespace, LENGTH(CAST(content AS BLOB)) as byteLength, revision, updated_at
       FROM documents
       WHERE is_deleted = 0 AND redirect_target IS NULL AND namespace = '문서'
       ORDER BY byteLength DESC, title ASC
       LIMIT ?`,
    )
    .all(limit);
  return toPlainList<RankedPageItem>(rows);
}

export function getOldestPages(limit = 50): RankedPageItem[] {
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT title, namespace, LENGTH(CAST(content AS BLOB)) as byteLength, revision, updated_at
       FROM documents
       WHERE is_deleted = 0 AND redirect_target IS NULL AND namespace = '문서'
       ORDER BY updated_at ASC, title ASC
       LIMIT ?`,
    )
    .all(limit);
  return toPlainList<RankedPageItem>(rows);
}

export type BacklinkType = "link" | "redirect" | "include";

export interface BacklinkItem {
  title: string;
  namespace: string;
  link_type: BacklinkType;
}

export function getBacklinks(
  targetTitleRaw: string,
  linkType?: BacklinkType | "all",
): BacklinkItem[] {
  const db = getDb();
  const targetTitle = normalizeTitle(targetTitleRaw);
  if (linkType && linkType !== "all") {
    const rows = db
      .prepare(
        `SELECT d.title, d.namespace, l.link_type
         FROM document_links l
         JOIN documents d ON d.title = l.source_title
         WHERE l.target_title = ? AND l.link_type = ? AND d.is_deleted = 0
         ORDER BY d.title ASC`,
      )
      .all(targetTitle, linkType);
    return toPlainList<BacklinkItem>(rows);
  }
  const rows = db
    .prepare(
      `SELECT d.title, d.namespace, l.link_type
       FROM document_links l
       JOIN documents d ON d.title = l.source_title
       WHERE l.target_title = ? AND d.is_deleted = 0
       ORDER BY d.title ASC`,
    )
    .all(targetTitle);
  return toPlainList<BacklinkItem>(rows);
}

export function getCategoryMembers(categoryNameRaw: string): { title: string; namespace: string }[] {
  const db = getDb();
  const categoryName = normalizeTitle(categoryNameRaw.replace(/^분류:/, ""));
  const rows = db
    .prepare(
      `SELECT d.title, d.namespace
       FROM document_categories c
       JOIN documents d ON d.title = c.document_title
       WHERE c.category_name = ? AND d.is_deleted = 0
       ORDER BY d.title ASC`,
    )
    .all(categoryName);
  return toPlainList<{ title: string; namespace: string }>(rows);
}

export function getAllCategories(): { name: string; count: number }[] {
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT c.category_name as name, COUNT(*) as count
       FROM document_categories c
       JOIN documents d ON d.title = c.document_title
       WHERE d.is_deleted = 0
       GROUP BY c.category_name
       ORDER BY count DESC, c.category_name ASC`,
    )
    .all();
  return toPlainList<{ name: string; count: number }>(rows);
}

export function getAllDocuments(namespace?: string): Pick<WikiDocument, "title" | "namespace" | "revision" | "updated_at">[] {
  const db = getDb();
  if (namespace && namespace !== "전체") {
    const rows = db
      .prepare(
        "SELECT title, namespace, revision, updated_at FROM documents WHERE is_deleted = 0 AND namespace = ? ORDER BY title ASC",
      )
      .all(namespace);
    return toPlainList(rows);
  }
  const rows = db
    .prepare("SELECT title, namespace, revision, updated_at FROM documents WHERE is_deleted = 0 ORDER BY title ASC")
    .all();
  return toPlainList(rows);
}

export function getDocumentCount(): number {
  const db = getDb();
  const row = db.prepare("SELECT COUNT(*) as cnt FROM documents WHERE is_deleted = 0").get() as { cnt: number };
  return row.cnt;
}

export function getRandomDocumentTitle(): string {
  const db = getDb();
  const row = db
    .prepare("SELECT title FROM documents WHERE is_deleted = 0 AND redirect_target IS NULL ORDER BY RANDOM() LIMIT 1")
    .get() as { title: string } | undefined;
  return row?.title || "대문";
}

export function getAllExistingTitleSet(): Set<string> {
  const db = getDb();
  const rows = db.prepare("SELECT title FROM documents WHERE is_deleted = 0").all() as { title: string }[];
  return new Set(rows.map((r) => r.title));
}

function buildSnippet(content: string, query: string): string {
  const clean = content
    .replace(/\[\[분류:[^\]]+\]\]/g, "")
    .replace(/\{\{\{#![^\n]+\n?/g, "")
    .replace(/\{\{\{|\}\}\}/g, "")
    .replace(/\s+/g, " ")
    .trim();

  const lower = clean.toLowerCase();
  const idx = lower.indexOf(query.toLowerCase());
  if (idx === -1) {
    return clean.slice(0, 140) + (clean.length > 140 ? "…" : "");
  }
  const start = Math.max(0, idx - 50);
  const end = Math.min(clean.length, idx + query.length + 90);
  return `${start > 0 ? "…" : ""}${clean.slice(start, end)}${end < clean.length ? "…" : ""}`;
}

export function searchDocuments(queryRaw: string, limit = 30): SearchHit[] {
  const db = getDb();
  const query = queryRaw.trim();
  if (!query) return [];
  const like = `%${query}%`;

  const rows = db
    .prepare(
      `SELECT title, namespace, content, updated_at,
        CASE WHEN LOWER(title) = LOWER(?) THEN 0
             WHEN LOWER(title) LIKE LOWER(?) THEN 1
             ELSE 2 END as rank
       FROM documents
       WHERE is_deleted = 0 AND (title LIKE ? OR content LIKE ?)
       ORDER BY rank ASC, updated_at DESC
       LIMIT ?`,
    )
    .all(query, like, like, like, limit) as {
    title: string;
    namespace: string;
    content: string;
    updated_at: string;
    rank: number;
  }[];

  return rows.map((r) => ({
    title: r.title,
    namespace: r.namespace,
    snippet: buildSnippet(r.content, query),
    updated_at: r.updated_at,
    matchType: r.rank < 2 ? "title" : "content",
  }));
}

export function getDiscussions(documentTitle?: string, limit = 50): WikiDiscussion[] {
  const db = getDb();
  if (documentTitle) {
    const title = normalizeTitle(documentTitle);
    const rows = db
      .prepare(
        `SELECT d.*, (SELECT COUNT(*) FROM discussion_comments c WHERE c.discussion_id = d.id) as comment_count
         FROM discussions d
         WHERE d.document_title = ?
         ORDER BY CASE WHEN d.status = 'open' THEN 0 ELSE 1 END, d.updated_at DESC
         LIMIT ?`,
      )
      .all(title, limit);
    return toPlainList<WikiDiscussion>(rows);
  }
  const rows = db
    .prepare(
      `SELECT d.*, (SELECT COUNT(*) FROM discussion_comments c WHERE c.discussion_id = d.id) as comment_count
       FROM discussions d
       ORDER BY d.updated_at DESC
       LIMIT ?`,
    )
    .all(limit);
  return toPlainList<WikiDiscussion>(rows);
}

export function getDiscussionWithComments(id: number): {
  discussion: WikiDiscussion;
  comments: WikiDiscussionComment[];
} | null {
  const db = getDb();
  const discRow = db
    .prepare(
      `SELECT d.*, (SELECT COUNT(*) FROM discussion_comments c WHERE c.discussion_id = d.id) as comment_count
       FROM discussions d WHERE d.id = ?`,
    )
    .get(id);
  if (!discRow) return null;

  const commentRows = db
    .prepare("SELECT * FROM discussion_comments WHERE discussion_id = ? ORDER BY comment_number ASC")
    .all(id);

  return {
    discussion: toPlain<WikiDiscussion>(discRow),
    comments: toPlainList<WikiDiscussionComment>(commentRows),
  };
}

export function createDiscussion(input: {
  documentTitle: string;
  topic: string;
  author?: string;
  content: string;
}): WikiDiscussion {
  const db = getDb();
  const title = normalizeTitle(input.documentTitle);
  const topic = input.topic.trim();
  const content = input.content.trim();
  const author = (input.author || "익명").trim() || "익명";

  if (!title || !topic || !content) {
    throw new Error("토론 주제와 첫 의견을 모두 입력해 주세요.");
  }

  const now = new Date().toISOString();
  db.exec("BEGIN");
  let discId = 0;
  try {
    const res = db
      .prepare(
        "INSERT INTO discussions (document_title, topic, status, author, created_at, updated_at) VALUES (?, ?, 'open', ?, ?, ?)",
      )
      .run(title, topic, author, now, now);
    discId = Number(res.lastInsertRowid);

    db.prepare(
      "INSERT INTO discussion_comments (discussion_id, comment_number, author, content, created_at) VALUES (?, 1, ?, ?, ?)",
    ).run(discId, author, content, now);
    db.exec("COMMIT");
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }

  return getDiscussionWithComments(discId)!.discussion;
}

export function addDiscussionComment(input: {
  discussionId: number;
  author?: string;
  content: string;
}): WikiDiscussionComment {
  const db = getDb();
  const disc = db.prepare("SELECT * FROM discussions WHERE id = ?").get(input.discussionId) as
    | { id: number; status: string }
    | undefined;
  if (!disc) throw new Error("토론 스레드를 찾을 수 없습니다.");
  if (disc.status !== "open") throw new Error("종결된 토론에는 댓글을 작성할 수 없습니다.");

  const content = input.content.trim();
  if (!content) throw new Error("의견 내용을 입력해 주세요.");
  const author = (input.author || "익명").trim() || "익명";
  const now = new Date().toISOString();

  const maxRow = db
    .prepare("SELECT COALESCE(MAX(comment_number), 0) as maxNum FROM discussion_comments WHERE discussion_id = ?")
    .get(input.discussionId) as { maxNum: number };
  const nextNum = maxRow.maxNum + 1;

  db.exec("BEGIN");
  let commentId = 0;
  try {
    const res = db
      .prepare(
        "INSERT INTO discussion_comments (discussion_id, comment_number, author, content, created_at) VALUES (?, ?, ?, ?, ?)",
      )
      .run(input.discussionId, nextNum, author, content, now);
    commentId = Number(res.lastInsertRowid);

    db.prepare("UPDATE discussions SET updated_at = ? WHERE id = ?").run(now, input.discussionId);
    db.exec("COMMIT");
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }

  const row = db.prepare("SELECT * FROM discussion_comments WHERE id = ?").get(commentId);
  return toPlain<WikiDiscussionComment>(row);
}

export function updateDiscussionStatus(discussionId: number, status: "open" | "closed"): WikiDiscussion | null {
  const db = getDb();
  const now = new Date().toISOString();
  db.prepare("UPDATE discussions SET status = ?, updated_at = ? WHERE id = ?").run(status, now, discussionId);
  return getDiscussionWithComments(discussionId)?.discussion ?? null;
}

export function getDocumentCountByNamespace(namespace: string): number {
  const db = getDb();
  const row = db
    .prepare("SELECT COUNT(*) as cnt FROM documents WHERE is_deleted = 0 AND namespace = ?")
    .get(namespace) as { cnt: number };
  return row.cnt;
}

export interface MoveDocumentInput {
  fromTitle: string;
  toTitle: string;
  author?: string;
  summary?: string;
  leaveRedirect?: boolean;
}

export function moveDocument(input: MoveDocumentInput): WikiDocument {
  const db = getDb();
  const fromTitle = normalizeTitle(input.fromTitle);
  const toTitle = normalizeTitle(input.toTitle);
  const author = (input.author || "익명").trim() || "익명";
  const leaveRedirect = input.leaveRedirect ?? true;

  if (!fromTitle || !toTitle) {
    throw new Error("원본 문서 제목과 이동할 문서 제목을 모두 입력해 주세요.");
  }
  if (fromTitle === toTitle) {
    throw new Error("동일한 제목으로는 이동할 수 없습니다.");
  }

  const sourceRow = db.prepare("SELECT * FROM documents WHERE title = ? AND is_deleted = 0").get(fromTitle);
  if (!sourceRow) {
    throw new Error(`"${fromTitle}" 문서를 찾을 수 없습니다.`);
  }
  const source = toPlain<WikiDocument>(sourceRow);
  if (source.is_locked) {
    throw new Error(
      `편집 보호(잠금) 상태인 문서는 이동할 수 없습니다.${source.lock_reason ? ` (사유: ${source.lock_reason})` : ""}`,
    );
  }

  const targetRow = db.prepare("SELECT * FROM documents WHERE title = ?").get(toTitle);
  const target = targetRow ? toPlain<WikiDocument>(targetRow) : null;
  if (target && !target.is_deleted) {
    throw new Error(`"${toTitle}" 문서가 이미 존재합니다.`);
  }

  const { namespace: targetNamespace } = parseNamespace(toTitle);
  const now = new Date().toISOString();
  const nextRev = source.revision + 1;
  const byteLen = Buffer.byteLength(source.content, "utf8");
  const moveSummary = (input.summary || "").trim() || `"${fromTitle}"에서 "${toTitle}"로 문서 이동`;

  db.exec("BEGIN");
  try {
    // If a deleted tombstone existed at target, remove it so the moved doc can take its slot cleanly
    if (target && target.is_deleted) {
      db.prepare("DELETE FROM documents WHERE title = ?").run(toTitle);
      db.prepare("DELETE FROM revisions WHERE document_title = ?").run(toTitle);
    }

    // Remove old indexes for fromTitle
    db.prepare("DELETE FROM document_links WHERE source_title = ?").run(fromTitle);
    db.prepare("DELETE FROM document_categories WHERE document_title = ?").run(fromTitle);

    // Move document row, revisions, and discussions
    db.prepare(
      `UPDATE documents
       SET title = ?, namespace = ?, revision = ?, updated_at = ?
       WHERE title = ?`,
    ).run(toTitle, targetNamespace, nextRev, now, fromTitle);

    db.prepare("UPDATE revisions SET document_title = ? WHERE document_title = ?").run(toTitle, fromTitle);
    db.prepare("UPDATE discussions SET document_title = ? WHERE document_title = ?").run(toTitle, fromTitle);

    // Record the move revision
    db.prepare(
      `INSERT INTO revisions (document_title, revision, content, summary, author, byte_diff, byte_length, action, created_at)
       VALUES (?, ?, ?, ?, ?, 0, ?, 'move', ?)`,
    ).run(toTitle, nextRev, source.content, moveSummary, author, byteLen, now);

    // Rebuild indexes for the moved document
    const redirectTarget = updateDocumentIndexes(db, toTitle, source.content, false);
    db.prepare("UPDATE documents SET redirect_target = ? WHERE title = ?").run(redirectTarget, toTitle);

    db.exec("COMMIT");
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }

  // Optionally leave a #redirect stub at the old title
  if (leaveRedirect) {
    saveDocumentInternal(db, {
      title: fromTitle,
      content: `#redirect ${toTitle}`,
      summary: `"${toTitle}"로 이동하며 넘겨주기 생성`,
      author,
      actionOverride: "create",
    });
  }

  const moved = db.prepare("SELECT * FROM documents WHERE title = ?").get(toTitle);
  return toPlain<WikiDocument>(moved);
}

export interface WantedPageItem {
  title: string;
  linkCount: number;
}

export function getWantedPages(limit = 50): WantedPageItem[] {
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT l.target_title as title, COUNT(DISTINCT l.source_title) as linkCount
       FROM document_links l
       JOIN documents src ON src.title = l.source_title AND src.is_deleted = 0
       LEFT JOIN documents dst ON dst.title = l.target_title AND dst.is_deleted = 0
       WHERE dst.title IS NULL AND l.target_title NOT LIKE '분류:%'
       GROUP BY l.target_title
       ORDER BY linkCount DESC, l.target_title ASC
       LIMIT ?`,
    )
    .all(limit);
  return toPlainList<WantedPageItem>(rows);
}

export function getOrphanedPages(limit = 100): Pick<WikiDocument, "title" | "namespace" | "updated_at">[] {
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT d.title, d.namespace, d.updated_at
       FROM documents d
       WHERE d.is_deleted = 0
         AND d.redirect_target IS NULL
         AND d.namespace = '문서'
         AND d.title != '대문'
         AND NOT EXISTS (
           SELECT 1 FROM document_links l
           JOIN documents src ON src.title = l.source_title AND src.is_deleted = 0
           WHERE l.target_title = d.title AND l.source_title != d.title
         )
       ORDER BY d.title ASC
       LIMIT ?`,
    )
    .all(limit);
  return toPlainList(rows);
}

export function getUncategorizedPages(limit = 100): Pick<WikiDocument, "title" | "namespace" | "updated_at">[] {
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT d.title, d.namespace, d.updated_at
       FROM documents d
       WHERE d.is_deleted = 0
         AND d.redirect_target IS NULL
         AND d.namespace = '문서'
         AND NOT EXISTS (
           SELECT 1 FROM document_categories c WHERE c.document_title = d.title
         )
       ORDER BY d.title ASC
       LIMIT ?`,
    )
    .all(limit);
  return toPlainList(rows);
}

export interface AuthorContributions {
  author: string;
  totalEdits: number;
  uniqueDocuments: number;
  netBytes: number;
  revisions: WikiRevision[];
  discussions: {
    discussion_id: number;
    document_title: string;
    topic: string;
    status: "open" | "closed";
    comment_count: number;
    last_activity: string;
  }[];
}

export function getAuthorContributions(authorRaw: string, limit = 60): AuthorContributions {
  const db = getDb();
  const author = authorRaw.trim() || "익명";

  const statsRow = db
    .prepare(
      `SELECT COUNT(*) as totalEdits,
              COUNT(DISTINCT document_title) as uniqueDocuments,
              COALESCE(SUM(byte_diff), 0) as netBytes
       FROM revisions
       WHERE author = ?`,
    )
    .get(author) as { totalEdits: number; uniqueDocuments: number; netBytes: number };

  const revRows = db
    .prepare("SELECT * FROM revisions WHERE author = ? ORDER BY id DESC LIMIT ?")
    .all(author, limit);

  const discRows = db
    .prepare(
      `SELECT d.id as discussion_id,
              d.document_title,
              d.topic,
              d.status,
              COUNT(c.id) as comment_count,
              MAX(c.created_at) as last_activity
       FROM discussion_comments c
       JOIN discussions d ON d.id = c.discussion_id
       WHERE c.author = ?
       GROUP BY d.id
       ORDER BY last_activity DESC
       LIMIT 30`,
    )
    .all(author);

  return {
    author,
    totalEdits: statsRow.totalEdits,
    uniqueDocuments: statsRow.uniqueDocuments,
    netBytes: statsRow.netBytes,
    revisions: toPlainList<WikiRevision>(revRows),
    discussions: toPlainList(discRows),
  };
}

export function setDocumentLock(
  titleRaw: string,
  locked: boolean,
  reason?: string | null,
): WikiDocument {
  const db = getDb();
  const title = normalizeTitle(titleRaw);
  const existingRow = db.prepare("SELECT * FROM documents WHERE title = ? AND is_deleted = 0").get(title);
  if (!existingRow) {
    throw new Error(`"${title}" 문서를 찾을 수 없습니다.`);
  }
  const lockVal = locked ? 1 : 0;
  const cleanReason = locked ? (reason?.trim() || "편집 보호됨") : null;
  db.prepare("UPDATE documents SET is_locked = ?, lock_reason = ? WHERE title = ?").run(
    lockVal,
    cleanReason,
    title,
  );
  const updated = db.prepare("SELECT * FROM documents WHERE title = ?").get(title);
  return toPlain<WikiDocument>(updated);
}

export interface WikiStats {
  totalDocuments: number;
  totalRevisions: number;
  totalDiscussions: number;
  openDiscussions: number;
  totalCategories: number;
  lockedDocuments: number;
  totalBytes: number;
  namespaceBreakdown: { namespace: string; count: number }[];
  topContributors: { author: string; edits: number; netBytes: number }[];
  largestDocuments: { title: string; byteLength: number; revision: number }[];
}

export function getWikiStats(): WikiStats {
  const db = getDb();

  const docAgg = db
    .prepare(
      `SELECT COUNT(*) as totalDocuments,
              SUM(CASE WHEN is_locked = 1 THEN 1 ELSE 0 END) as lockedDocuments,
              COALESCE(SUM(LENGTH(CAST(content AS BLOB))), 0) as totalBytes
       FROM documents
       WHERE is_deleted = 0`,
    )
    .get() as { totalDocuments: number; lockedDocuments: number | null; totalBytes: number };

  const revAgg = db.prepare("SELECT COUNT(*) as cnt FROM revisions").get() as { cnt: number };
  const discAgg = db
    .prepare(
      `SELECT COUNT(*) as total,
              SUM(CASE WHEN status = 'open' THEN 1 ELSE 0 END) as openCnt
       FROM discussions`,
    )
    .get() as { total: number; openCnt: number | null };

  const catAgg = db
    .prepare(
      `SELECT COUNT(DISTINCT c.category_name) as cnt
       FROM document_categories c
       JOIN documents d ON d.title = c.document_title
       WHERE d.is_deleted = 0`,
    )
    .get() as { cnt: number };

  const nsRows = db
    .prepare(
      `SELECT namespace, COUNT(*) as count
       FROM documents
       WHERE is_deleted = 0
       GROUP BY namespace
       ORDER BY count DESC, namespace ASC`,
    )
    .all();

  const contribRows = db
    .prepare(
      `SELECT author, COUNT(*) as edits, COALESCE(SUM(byte_diff), 0) as netBytes
       FROM revisions
       GROUP BY author
       ORDER BY edits DESC, netBytes DESC
       LIMIT 10`,
    )
    .all();

  const largestRows = db
    .prepare(
      `SELECT title, LENGTH(CAST(content AS BLOB)) as byteLength, revision
       FROM documents
       WHERE is_deleted = 0 AND redirect_target IS NULL
       ORDER BY byteLength DESC
       LIMIT 10`,
    )
    .all();

  return {
    totalDocuments: docAgg.totalDocuments,
    totalRevisions: revAgg.cnt,
    totalDiscussions: discAgg.total,
    openDiscussions: discAgg.openCnt ?? 0,
    totalCategories: catAgg.cnt,
    lockedDocuments: docAgg.lockedDocuments ?? 0,
    totalBytes: docAgg.totalBytes,
    namespaceBreakdown: toPlainList(nsRows),
    topContributors: toPlainList(contribRows),
    largestDocuments: toPlainList(largestRows),
  };
}

export function exportAllDocuments(): Pick<
  WikiDocument,
  "title" | "namespace" | "content" | "revision" | "is_locked" | "lock_reason" | "created_at" | "updated_at"
>[] {
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT title, namespace, content, revision, is_locked, lock_reason, created_at, updated_at
       FROM documents
       WHERE is_deleted = 0
       ORDER BY title ASC`,
    )
    .all();
  return toPlainList(rows);
}

export interface WikiEditRequest {
  id: number;
  document_title: string;
  base_revision: number;
  proposed_content: string;
  summary: string;
  author: string;
  status: "open" | "accepted" | "rejected";
  reviewer: string | null;
  review_comment: string | null;
  created_at: string;
  updated_at: string;
}

export function createEditRequest(input: {
  documentTitle: string;
  proposedContent: string;
  summary?: string;
  author?: string;
}): WikiEditRequest {
  const db = getDb();
  const title = normalizeTitle(input.documentTitle);
  if (!title) throw new Error("문서 제목이 필요합니다.");
  const content = input.proposedContent.replace(/\r\n/g, "\n");
  const summary = (input.summary || "").trim();
  const author = (input.author || "익명").trim() || "익명";
  const now = new Date().toISOString();

  const existing = getDocument(title);
  const baseRevision = existing ? existing.revision : 0;

  if (existing && existing.content === content) {
    throw new Error("원본 문서와 동일한 내용으로는 편집 요청을 생성할 수 없습니다.");
  }

  const res = db
    .prepare(
      `INSERT INTO edit_requests (document_title, base_revision, proposed_content, summary, author, status, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, 'open', ?, ?)`,
    )
    .run(title, baseRevision, content, summary, author, now, now);

  const row = db
    .prepare("SELECT * FROM edit_requests WHERE id = ?")
    .get(Number(res.lastInsertRowid));
  return toPlain<WikiEditRequest>(row);
}

export function getEditRequests(opts: {
  documentTitle?: string;
  status?: "all" | "open" | "accepted" | "rejected";
  limit?: number;
} = {}): WikiEditRequest[] {
  const db = getDb();
  const where: string[] = [];
  const params: (string | number)[] = [];

  if (opts.documentTitle) {
    where.push("document_title = ?");
    params.push(normalizeTitle(opts.documentTitle));
  }
  if (opts.status && opts.status !== "all") {
    where.push("status = ?");
    params.push(opts.status);
  }

  const whereSql = where.length > 0 ? `WHERE ${where.join(" AND ")}` : "";
  params.push(opts.limit ?? 60);
  const rows = db
    .prepare(`SELECT * FROM edit_requests ${whereSql} ORDER BY id DESC LIMIT ?`)
    .all(...params);
  return toPlainList<WikiEditRequest>(rows);
}

export function getEditRequestById(id: number): WikiEditRequest | null {
  const db = getDb();
  const row = db.prepare("SELECT * FROM edit_requests WHERE id = ?").get(id);
  return row ? toPlain<WikiEditRequest>(row) : null;
}

export function acceptEditRequest(input: {
  id: number;
  reviewer?: string;
  reviewComment?: string;
}): { request: WikiEditRequest; document: WikiDocument } {
  const db = getDb();
  const req = getEditRequestById(input.id);
  if (!req) throw new Error("편집 요청을 찾을 수 없습니다.");
  if (req.status !== "open") throw new Error("이미 처리된 편집 요청입니다.");

  const reviewer = (input.reviewer || "관리자").trim() || "관리자";
  const comment = (input.reviewComment || "").trim() || null;
  const now = new Date().toISOString();

  const mergedSummary = req.summary
    ? `[편집 요청 #${req.id} 승인] ${req.summary}`
    : `[편집 요청 #${req.id} 승인] ${req.author}의 제안 반영`;

  const savedDoc = saveDocumentInternal(db, {
    title: req.document_title,
    content: req.proposed_content,
    summary: mergedSummary,
    author: req.author,
    bypassLock: true,
  });

  db.prepare(
    `UPDATE edit_requests
     SET status = 'accepted', reviewer = ?, review_comment = ?, updated_at = ?
     WHERE id = ?`,
  ).run(reviewer, comment, now, req.id);

  return {
    request: getEditRequestById(req.id)!,
    document: savedDoc,
  };
}

export function rejectEditRequest(input: {
  id: number;
  reviewer?: string;
  reviewComment?: string;
}): WikiEditRequest {
  const db = getDb();
  const req = getEditRequestById(input.id);
  if (!req) throw new Error("편집 요청을 찾을 수 없습니다.");
  if (req.status !== "open") throw new Error("이미 처리된 편집 요청입니다.");

  const reviewer = (input.reviewer || "관리자").trim() || "관리자";
  const comment = (input.reviewComment || "").trim() || null;
  const now = new Date().toISOString();

  db.prepare(
    `UPDATE edit_requests
     SET status = 'rejected', reviewer = ?, review_comment = ?, updated_at = ?
     WHERE id = ?`,
  ).run(reviewer, comment, now, req.id);

  return getEditRequestById(req.id)!;
}

export interface WikiUser {
  id: number;
  username: string;
  password_hash: string;
  role: "user" | "admin";
  created_at: string;
}

export function getUserByUsername(usernameRaw: string): WikiUser | null {
  const db = getDb();
  const username = usernameRaw.trim();
  if (!username) return null;
  const row = db
    .prepare("SELECT * FROM users WHERE username = ? COLLATE NOCASE")
    .get(username);
  return row ? toPlain<WikiUser>(row) : null;
}

export function createUser(input: {
  username: string;
  passwordHash: string;
  role?: "user" | "admin";
}): WikiUser {
  const db = getDb();
  const username = input.username.trim();
  if (username.length < 2 || username.length > 24) {
    throw new Error("사용자명은 2자 이상 24자 이하로 입력해 주세요.");
  }
  if (!/^[a-zA-Z0-9가-힣_-]+$/.test(username)) {
    throw new Error("사용자명은 한글, 영문, 숫자, 밑줄(_), 하이픈(-)만 사용할 수 있습니다.");
  }
  if (getUserByUsername(username)) {
    throw new Error("이미 사용 중인 사용자명입니다.");
  }

  const countRow = db.prepare("SELECT COUNT(*) as cnt FROM users").get() as { cnt: number };
  const role: "user" | "admin" = input.role ?? (countRow.cnt === 0 ? "admin" : "user");
  const now = new Date().toISOString();

  const res = db
    .prepare(
      "INSERT INTO users (username, password_hash, role, created_at) VALUES (?, ?, ?, ?)",
    )
    .run(username, input.passwordHash, role, now);

  const row = db.prepare("SELECT * FROM users WHERE id = ?").get(Number(res.lastInsertRowid));
  return toPlain<WikiUser>(row);
}

export function getLockedPages(
  limit = 100,
): Pick<WikiDocument, "title" | "namespace" | "lock_reason" | "revision" | "updated_at">[] {
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT title, namespace, lock_reason, revision, updated_at
       FROM documents
       WHERE is_deleted = 0 AND is_locked = 1
       ORDER BY updated_at DESC, title ASC
       LIMIT ?`,
    )
    .all(limit);
  return toPlainList(rows);
}

export const ACL_ACTIONS = [
  "read",
  "edit",
  "move",
  "delete",
  "discuss",
  "edit_request",
] as const;

export type AclAction = (typeof ACL_ACTIONS)[number];
export type AclCondition = "all" | "member" | "admin";
export type DocumentAclMap = Record<AclAction, AclCondition>;

const DEFAULT_ACL: DocumentAclMap = {
  read: "all",
  edit: "all",
  move: "all",
  delete: "all",
  discuss: "all",
  edit_request: "all",
};

const ACL_ACTION_LABELS: Record<AclAction, string> = {
  read: "읽기",
  edit: "편집",
  move: "이동",
  delete: "삭제",
  discuss: "토론",
  edit_request: "편집 요청",
};

export function getDocumentAcl(titleRaw: string): DocumentAclMap {
  const db = getDb();
  const title = normalizeTitle(titleRaw);
  const result: DocumentAclMap = { ...DEFAULT_ACL };
  if (!title) return result;

  const rows = db
    .prepare("SELECT action, condition FROM document_acls WHERE document_title = ?")
    .all(title) as { action: string; condition: string }[];

  for (const row of rows) {
    if (
      (ACL_ACTIONS as readonly string[]).includes(row.action) &&
      (row.condition === "all" || row.condition === "member" || row.condition === "admin")
    ) {
      result[row.action as AclAction] = row.condition;
    }
  }
  return result;
}

export function setDocumentAcl(
  titleRaw: string,
  rules: Partial<DocumentAclMap>,
  updatedByRaw?: string,
): DocumentAclMap {
  const db = getDb();
  const title = normalizeTitle(titleRaw);
  if (!title) throw new Error("문서 제목이 필요합니다.");
  const updatedBy = (updatedByRaw || "관리자").trim() || "관리자";
  const now = new Date().toISOString();

  const upsert = db.prepare(
    `INSERT INTO document_acls (document_title, action, condition, updated_by, updated_at)
     VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(document_title, action) DO UPDATE SET
       condition = excluded.condition,
       updated_by = excluded.updated_by,
       updated_at = excluded.updated_at`,
  );

  for (const action of ACL_ACTIONS) {
    const cond = rules[action];
    if (cond === "all" || cond === "member" || cond === "admin") {
      upsert.run(title, action, cond, updatedBy, now);
    }
  }

  return getDocumentAcl(title);
}

export function checkDocumentAcl(
  titleRaw: string,
  action: AclAction,
  user: { role?: string } | null,
): { allowed: boolean; condition: AclCondition; reason?: string } {
  const acl = getDocumentAcl(titleRaw);
  const condition = acl[action];
  if (condition === "all") {
    return { allowed: true, condition };
  }
  if (condition === "member") {
    if (user) return { allowed: true, condition };
    return {
      allowed: false,
      condition,
      reason: `이 문서의 ${ACL_ACTION_LABELS[action]} 권한은 로그인한 사용자에게만 허용됩니다. (ACL: member)`,
    };
  }
  // condition === "admin"
  if (user?.role === "admin") {
    return { allowed: true, condition };
  }
  return {
    allowed: false,
    condition,
    reason: `이 문서의 ${ACL_ACTION_LABELS[action]} 권한은 관리자에게만 허용됩니다. (ACL: admin)`,
  };
}

export function updateUserPassword(userId: number, newPasswordHash: string): void {
  const db = getDb();
  db.prepare("UPDATE users SET password_hash = ? WHERE id = ?").run(newPasswordHash, userId);
}

export function setDiscussionCommentHidden(
  commentId: number,
  hidden: boolean,
  hiddenByRaw?: string,
): WikiDiscussionComment | null {
  const db = getDb();
  const existing = db
    .prepare("SELECT * FROM discussion_comments WHERE id = ?")
    .get(commentId);
  if (!existing) return null;

  const hiddenBy = hidden ? (hiddenByRaw || "관리자").trim() || "관리자" : null;
  db.prepare("UPDATE discussion_comments SET is_hidden = ?, hidden_by = ? WHERE id = ?").run(
    hidden ? 1 : 0,
    hiddenBy,
    commentId,
  );
  const updated = db.prepare("SELECT * FROM discussion_comments WHERE id = ?").get(commentId);
  return updated ? toPlain<WikiDiscussionComment>(updated) : null;
}

export function resetDbForTesting() {
  if (globalForDb.__swifitnestDb) {
    globalForDb.__swifitnestDb.close();
    globalForDb.__swifitnestDb = undefined;
  }
}

export function renderWikiDocument(
  title: string,
  content: string,
  opts: { showSectionEdit?: boolean } = {},
): NamumarkResult {
  const existingTitles = getAllExistingTitleSet();
  const pageCount = existingTitles.size;

  return renderNamumark(content, {
    documentTitle: title,
    existingTitles,
    pageCount,
    getNamespaceCount: (ns) => getDocumentCountByNamespace(ns),
    getCategoryCount: (cat) => getCategoryMembers(cat).length,
    showSectionEdit: opts.showSectionEdit ?? true,
    resolveInclude: (incTitle) => {
      const doc = getDocument(incTitle);
      return doc ? doc.content : null;
    },
    resolveFileUrl: (filename) =>
      hasUploadedFile(filename) ? `/api/files/${encodeURIComponent(filename)}` : null,
  });
}
