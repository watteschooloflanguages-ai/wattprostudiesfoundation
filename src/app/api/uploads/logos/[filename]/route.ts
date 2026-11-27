import { NextResponse } from "next/server";
import fs from "fs/promises";
import path from "path";

const SAFE_LOGO_FILENAME = /^aff-[a-f0-9-]+\.(png|jpg|webp)$/i;

const MIME_MAP: Record<string, string> = {
  png: "image/png",
  jpg: "image/jpeg",
  webp: "image/webp",
};

export async function GET(
  _req: Request,
  context: { params: Promise<{ filename: string }> }
) {
  const { filename } = await context.params;
  if (!SAFE_LOGO_FILENAME.test(filename)) {
    return NextResponse.json({ error: "Invalid logo filename." }, { status: 400 });
  }

  const ext = filename.split(".").pop()?.toLowerCase() || "png";
  const contentType = MIME_MAP[ext] || "application/octet-stream";

  const candidatePaths = [
    path.join(process.cwd(), "uploads", "logos", filename),
    path.join(process.cwd(), "public", "uploads", "logos", filename),
  ];

  for (const filePath of candidatePaths) {
    try {
      const bytes = await fs.readFile(/* turbopackIgnore: true */ filePath);
      return new NextResponse(bytes, {
        status: 200,
        headers: {
          "Content-Type": contentType,
          "Cache-Control": "public, max-age=86400, immutable",
          "X-Content-Type-Options": "nosniff",
        },
      });
    } catch {
      // Try next location
    }
  }

  return NextResponse.json({ error: "Logo not found." }, { status: 404 });
}
