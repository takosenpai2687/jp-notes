import { readFile } from "node:fs/promises";
import path from "node:path";
import { examsRoot } from "@/lib/exams";
import { apiError, HttpError } from "@/lib/server";

const mime: Record<string, string> = {
  ".webp": "image/webp",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
};

export async function GET(_request: Request, context: { params: Promise<{ segments: string[] }> }) {
  try {
    const { segments } = await context.params;
    if (segments.length !== 3) throw new HttpError(404, "真题插图路径不正确。");
    const [level, year, filename] = segments;
    if (!/^n[1-5]$/.test(level) || !/^\d{4}(?:-\d{2})?$/.test(year)) {
      throw new HttpError(404, "真题插图路径不正确。");
    }
    const target = path.resolve(examsRoot, level, year, "assets", filename);
    const relative = path.relative(examsRoot, target);
    const type = mime[path.extname(target).toLowerCase()];
    if (!type || relative.startsWith("..") || path.isAbsolute(relative)) {
      throw new HttpError(404, "没有找到这张真题插图。");
    }
    let data: Buffer;
    try {
      data = await readFile(target);
    } catch (error) {
      if (error instanceof Error && "code" in error && error.code === "ENOENT") {
        throw new HttpError(404, "真题插图不存在。");
      }
      throw error;
    }
    return new Response(new Uint8Array(data), {
      headers: {
        "Content-Type": type,
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "public, max-age=31536000, immutable",
      },
    });
  } catch (error) {
    return apiError(error);
  }
}
