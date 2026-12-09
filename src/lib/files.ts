import fs from "node:fs";
import path from "node:path";

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB

const ALLOWED_EXT_MIME: Record<string, string> = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".webp": "image/webp",
};

export function getUploadsDir(): string {
  return path.join(process.cwd(), "data", "uploads");
}

export function sanitizeUploadFilename(rawName: string): string | null {
  const base = path.basename(rawName.trim()).replace(/[/\\:*?"<>|\x00-\x1f]/g, "_");
  if (!base || base.startsWith(".")) return null;
  const ext = path.extname(base).toLowerCase();
  if (!Object.prototype.hasOwnProperty.call(ALLOWED_EXT_MIME, ext)) {
    return null;
  }
  const stem = base.slice(0, -ext.length).trim().replace(/\s+/g, "_");
  if (!stem) return null;
  return `${stem}${ext}`;
}

export function getMimeTypeForFilename(filename: string): string | null {
  const ext = path.extname(filename).toLowerCase();
  return ALLOWED_EXT_MIME[ext] ?? null;
}

export function getUploadedFilePath(filename: string): string | null {
  const safe = sanitizeUploadFilename(filename);
  if (!safe) return null;
  const uploadsDir = getUploadsDir();
  const full = path.resolve(uploadsDir, safe);
  if (!full.startsWith(path.resolve(uploadsDir) + path.sep)) {
    return null;
  }
  return full;
}

export function hasUploadedFile(filename: string): boolean {
  const full = getUploadedFilePath(filename);
  if (!full) return false;
  return fs.existsSync(full);
}

export function listUploadedFiles(): string[] {
  const dir = getUploadsDir();
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir)
    .filter((f) => sanitizeUploadFilename(f) === f)
    .sort((a, b) => a.localeCompare(b, "ko"));
}
