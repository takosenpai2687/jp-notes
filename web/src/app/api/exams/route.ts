import { NextResponse } from "next/server";
import { getExamSummaries } from "@/lib/exams";
import { isLevel } from "@/lib/models";
import { apiError, HttpError } from "@/lib/server";

export const runtime = "nodejs";

export async function GET(request: Request) {
  try {
    const levelParam = new URL(request.url).searchParams.get("level");
    if (levelParam !== null && !isLevel(levelParam)) {
      throw new HttpError(400, "JLPT 等级参数不正确。");
    }
    const exams = getExamSummaries(levelParam ?? undefined);
    return NextResponse.json({ exams }, {
      headers: { "Cache-Control": "public, max-age=300" },
    });
  } catch (error) {
    return apiError(error);
  }
}
