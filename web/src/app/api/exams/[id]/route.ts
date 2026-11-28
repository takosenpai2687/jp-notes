import { NextResponse } from "next/server";
import { getExamPaper } from "@/lib/exams";
import { apiError, HttpError } from "@/lib/server";

export const runtime = "nodejs";

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const paper = getExamPaper(id);
    if (!paper) throw new HttpError(404, "没有找到这份真题试卷。");
    const etag = `"exam-${paper.id}-${paper.version}"`;
    if (request.headers.get("if-none-match") === etag) {
      return new Response(null, { status: 304, headers: { ETag: etag } });
    }
    return NextResponse.json({ exam: paper }, {
      headers: {
        ETag: etag,
        "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400",
      },
    });
  } catch (error) {
    return apiError(error);
  }
}
