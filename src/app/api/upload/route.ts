import fs from "node:fs";
import { NextRequest, NextResponse } from "next/server";
import { saveDocument } from "@/lib/db";
import {
  getUploadedFilePath,
  getUploadsDir,
  MAX_UPLOAD_BYTES,
  sanitizeUploadFilename,
} from "@/lib/files";

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();
    const file = formData.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json({ error: "업로드할 이미지 파일을 선택해 주세요." }, { status: 400 });
    }

    if (file.size === 0) {
      return NextResponse.json({ error: "빈 파일은 업로드할 수 없습니다." }, { status: 400 });
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      return NextResponse.json(
        { error: "파일 크기는 최대 5MB까지 업로드할 수 있습니다." },
        { status: 400 },
      );
    }

    const requestedName = String(formData.get("filename") || file.name || "").trim();
    const originalExt = file.name.includes(".") ? file.name.slice(file.name.lastIndexOf(".")).toLowerCase() : "";
    const withExt =
      requestedName && !requestedName.includes(".") && originalExt
        ? `${requestedName}${originalExt}`
        : requestedName;

    const safeName = sanitizeUploadFilename(withExt);
    if (!safeName) {
      return NextResponse.json(
        { error: "지원되는 이미지 형식(PNG, JPG, GIF, WEBP)과 올바른 파일명을 입력해 주세요." },
        { status: 400 },
      );
    }

    const targetPath = getUploadedFilePath(safeName);
    if (!targetPath) {
      return NextResponse.json({ error: "유효하지 않은 파일 경로입니다." }, { status: 400 });
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    fs.mkdirSync(getUploadsDir(), { recursive: true });
    fs.writeFileSync(targetPath, buffer);

    const description = String(formData.get("description") || "").trim();
    const license = String(formData.get("license") || "CC BY-NC-SA 2.0 KR").trim();
    const author = String(formData.get("author") || "익명").trim() || "익명";

    const docTitle = `파일:${safeName}`;
    const kb = (buffer.length / 1024).toFixed(1);
    const docContent = `[[분류:파일]]
[[파일:${safeName}|width=520&align=center]]

||<tablewidth=100%><#e6f4f1,#1b2e2c><width=26%> '''파일명''' || {{{${safeName}}}} ||
||<#e6f4f1,#1b2e2c> '''용량''' || ${kb} KB (${buffer.length.toLocaleString("ko-KR")} bytes) ||
||<#e6f4f1,#1b2e2c> '''라이선스''' || ${license} ||
||<#e6f4f1,#1b2e2c> '''사용 문법''' || {{{[[파일:${safeName}|width=400]]}}} ||

== 파일 설명 ==
${description || "파일 설명이 작성되지 않았습니다."}
`;

    saveDocument({
      title: docTitle,
      content: docContent,
      summary: `파일 업로드 (${kb} KB)`,
      author,
    });

    return NextResponse.json(
      {
        filename: safeName,
        documentTitle: docTitle,
        url: `/api/files/${encodeURIComponent(safeName)}`,
        namumark: `[[파일:${safeName}|width=400]]`,
      },
      { status: 201 },
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "파일 업로드 중 오류가 발생했습니다.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
