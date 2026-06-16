import { NextResponse } from "next/server";
import { listSubmissions, storageMode } from "@/lib/storage";
import { quiz, MAX_SCORE } from "@/lib/quiz";

export const runtime = "nodejs";

export async function GET(req: Request) {
  const recs = await listSubmissions();
  const { searchParams } = new URL(req.url);

  if (searchParams.get("format") === "csv") {
    return new Response(toCsv(), {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": 'attachment; filename="leadership-quest.csv"',
      },
    });
  }

  const n = recs.length;

  const habits = quiz.islands.map((isl) => {
    const max = isl.scenarios.reduce((s, sc) => s + Math.max(...sc.options.map((o) => o.score)), 0);
    const avg = n ? recs.reduce((s, r) => s + (r.habits[isl.id] ?? 0), 0) / n : 0;
    return { id: isl.id, emoji: isl.emoji, habit: isl.habit, avg: round(avg), max };
  });

  const evaluations = quiz.evaluation.items.map((it) => {
    const vals = recs.map((r) => r.evaluations?.[it.id]).filter((v): v is number => typeof v === "number");
    const avg = vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : 0;
    return { id: it.id, text: it.text, avg: round(avg), answered: vals.length };
  });

  const memeCounts = quiz.result.meme.options.map((opt) => ({ opt, n: recs.filter((r) => r.meme === opt).length }));
  const titles = quiz.result.titles.map((t) => ({ name: t.name, n: recs.filter((r) => r.title === t.name).length }));
  const feedback = recs
    .map((r) => ({ who: `${r.className} ${r.seat} ${r.name}`.trim(), text: r.feedback }))
    .filter((f) => f.text && f.text.trim());

  const avgTotal = n ? round(recs.reduce((s, r) => s + r.total, 0) / n) : 0;
  const evalAvg = n ? round(recs.reduce((s, r) => s + r.evalAvg, 0) / n) : 0;

  return NextResponse.json({
    storageMode,
    count: n,
    maxScore: MAX_SCORE,
    avgTotal,
    evalAvg,
    habits,
    evaluations,
    memeCounts,
    titles,
    feedback,
  });

  function toCsv(): string {
    const head = [
      "提交時間",
      "班級",
      "座號",
      "姓名",
      ...quiz.islands.map((i) => i.name),
      ...quiz.evaluation.items.map((it) => it.id),
      "評鑑平均",
      "成效總分",
      "稱號",
      "心情",
      "心得回饋",
    ];
    const rows = recs.map((r) => {
      const cells = [
        r.ts ?? "",
        r.className,
        r.seat,
        r.name,
        ...quiz.islands.map((i) => String(r.habits[i.id] ?? "")),
        ...quiz.evaluation.items.map((it) => String(r.evaluations?.[it.id] ?? "")),
        String(r.evalAvg),
        String(r.total),
        r.title,
        r.meme ?? "",
        r.feedback ?? "",
      ];
      return cells.map(csvCell).join(",");
    });
    return [head.join(","), ...rows].join("\n");
  }
}

function csvCell(v: string): string {
  return /[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v;
}

function round(n: number): number {
  return Math.round(n * 10) / 10;
}
