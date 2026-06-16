import { NextResponse } from "next/server";
import { saveSubmission } from "@/lib/storage";
import type { Submission } from "@/lib/quiz";

export const runtime = "nodejs";

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as Submission;
    if (!body || typeof body.scenarios !== "object") {
      return NextResponse.json({ ok: false, error: "格式錯誤" }, { status: 400 });
    }
    await saveSubmission({
      className: (body.className || "").slice(0, 10),
      seat: (body.seat || "").slice(0, 4),
      name: (body.name || "").slice(0, 40),
      scenarios: body.scenarios || {},
      evaluations: body.evaluations || {},
      meme: body.meme ?? null,
      feedback: (body.feedback || "").slice(0, 500),
    });
    return NextResponse.json({ ok: true });
  } catch (e) {
    return NextResponse.json({ ok: false, error: String(e) }, { status: 500 });
  }
}
