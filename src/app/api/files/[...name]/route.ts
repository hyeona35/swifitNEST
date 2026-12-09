import fs from "node:fs";
import { NextRequest, NextResponse } from "next/server";
import { getMimeTypeForFilename, getUploadedFilePath } from "@/lib/files";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ name: string[] }> },
) {
  const { name } = await context.params;
  const rawName = decodeURIComponent(name.join("/"));
  const filePath = getUploadedFilePath(rawName);
  const mime = getMimeTypeForFilename(rawName);

  if (!filePath || !mime || !fs.existsSync(filePath)) {
    return NextResponse.json({ error: "파일을 찾을 수 없습니다." }, { status: 404 });
  }

  const data = fs.readFileSync(filePath);
  return new NextResponse(data, {
    status: 200,
    headers: {
      "Content-Type": mime,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "public, max-age=86400",
    },
  });
}
