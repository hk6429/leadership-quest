"use client";

import { useEffect, useState } from "react";

type Stats = {
  storageMode: string;
  count: number;
  maxScore: number;
  avgTotal: number;
  evalAvg: number;
  habits: { id: string; emoji: string; habit: string; avg: number; max: number }[];
  evaluations: { id: string; text: string; avg: number; answered: number }[];
  memeCounts: { opt: string; n: number }[];
  titles: { name: string; n: number }[];
  feedback: { who: string; text: string }[];
};

export default function Admin() {
  const [s, setS] = useState<Stats | null>(null);
  const [err, setErr] = useState("");

  useEffect(() => {
    fetch("/api/stats")
      .then((r) => r.json())
      .then(setS)
      .catch((e) => setErr(String(e)));
  }, []);

  if (err) return <Wrap>讀取失敗：{err}</Wrap>;
  if (!s) return <Wrap>載入中…</Wrap>;

  const max = (arr: number[]) => Math.max(1, ...arr);

  return (
    <Wrap>
      <div className="flex items-end justify-between">
        <h1 className="text-2xl font-bold">自我領導力大冒險・班級統計</h1>
        <a href="/api/stats?format=csv" className="rounded-lg bg-emerald-500 px-3 py-1.5 text-sm font-semibold text-white hover:bg-emerald-400">
          ⬇ 匯出 CSV
        </a>
      </div>
      <p className="mt-1 text-sm text-slate-500">
        共 <b>{s.count}</b> 份　平均成效 <b>{s.avgTotal}</b>/{s.maxScore}　評鑑平均 <b>{s.evalAvg}</b>/5　儲存：{s.storageMode}
        {s.storageMode === "file" && <span className="ml-2 text-amber-600">（本機檔案模式，正式上線請設 Upstash Redis）</span>}
      </p>

      <Section title="各習慣平均成效 ／ 滿分（評鑑指標 21.1 學習成效）">
        {s.habits.map((h) => (
          <Bar key={h.id} label={`${h.emoji} ${h.habit}`} value={h.avg} max={h.max} text={`${h.avg}/${h.max}`} />
        ))}
      </Section>

      <Section title="官方 10 題課程評鑑・每題平均（1–5）">
        {s.evaluations.map((e, n) => (
          <Bar key={e.id} label={`${n + 1}. ${e.text}`} value={e.avg} max={5} text={e.avg.toFixed(1)} />
        ))}
      </Section>

      <Section title="人格稱號分佈">
        {s.titles.map((t) => (
          <Bar key={t.name} label={t.name} value={t.n} max={max(s.titles.map((x) => x.n))} text={String(t.n)} />
        ))}
      </Section>

      <Section title="心情梗圖（指標 21.2 非意圖性收穫）">
        {s.memeCounts.map((m) => (
          <Bar key={m.opt} label={m.opt} value={m.n} max={max(s.memeCounts.map((x) => x.n))} text={String(m.n)} />
        ))}
      </Section>

      <Section title={`心得回饋（${s.feedback.length} 則）`}>
        <ul className="space-y-1.5 text-sm text-slate-700">
          {s.feedback.length === 0 && <li className="text-slate-400">尚無</li>}
          {s.feedback.map((f, i) => (
            <li key={i} className="rounded-lg bg-slate-100 px-3 py-2">
              <span className="mr-2 text-xs text-slate-400">{f.who}</span>
              {f.text}
            </li>
          ))}
        </ul>
      </Section>
    </Wrap>
  );
}

function Wrap({ children }: { children: React.ReactNode }) {
  return (
    <main className="min-h-screen bg-white text-slate-900">
      <div className="mx-auto max-w-2xl px-5 py-8">{children}</div>
    </main>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-8">
      <h2 className="mb-3 border-b border-slate-200 pb-1 text-sm font-bold tracking-wide text-slate-500">{title}</h2>
      {children}
    </section>
  );
}

function Bar({ label, value, max, text }: { label: string; value: number; max: number; text: string }) {
  return (
    <div className="mb-1.5 flex items-center gap-3 text-sm">
      <div className="w-56 shrink-0 truncate text-slate-700" title={label}>
        {label}
      </div>
      <div className="h-4 flex-1 overflow-hidden rounded bg-slate-100">
        <div className="h-full rounded bg-indigo-500" style={{ width: `${(value / max) * 100}%` }} />
      </div>
      <div className="w-10 shrink-0 text-right tabular-nums text-slate-500">{text}</div>
    </div>
  );
}
