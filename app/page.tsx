"use client";
/* eslint-disable @next/next/no-img-element */

import { useMemo, useState } from "react";
import { quiz, totalScore, habitScores, titleFor, MAX_SCORE, type Island, type Scenario } from "@/lib/quiz";

type Step =
  | { kind: "island-intro"; island: Island }
  | { kind: "scenario"; island: Island; scenario: Scenario }
  | { kind: "evaluation" }
  | { kind: "meme" }
  | { kind: "feedback" };

function buildSteps(): Step[] {
  const steps: Step[] = [];
  for (const island of quiz.islands) {
    steps.push({ kind: "island-intro", island });
    for (const scenario of island.scenarios) steps.push({ kind: "scenario", island, scenario });
  }
  steps.push({ kind: "evaluation" }, { kind: "meme" }, { kind: "feedback" });
  return steps;
}

function beep(ok: boolean) {
  try {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new Ctx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.frequency.value = ok ? 880 : 220;
    gain.gain.setValueAtTime(0.12, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.25);
    osc.start();
    osc.stop(ctx.currentTime + 0.25);
  } catch {
    /* 靜音失敗無所謂 */
  }
}

export default function Home() {
  const steps = useMemo(buildSteps, []);
  const [phase, setPhase] = useState<"intro" | "play" | "result">("intro");
  const [className, setClassName] = useState("");
  const [seat, setSeat] = useState("");
  const [name, setName] = useState("");
  const [i, setI] = useState(0);

  const [scenarios, setScenarios] = useState<Record<string, number>>({});
  const [evaluations, setEvaluations] = useState<Record<string, number>>({});
  const [meme, setMeme] = useState<string | null>(null);
  const [feedback, setFeedback] = useState("");

  const [revealed, setRevealed] = useState(false);
  const [combo, setCombo] = useState(0);
  const [saved, setSaved] = useState<"idle" | "saving" | "ok" | "fail">("idle");

  const step = steps[i];
  const islandIndex = step && "island" in step ? quiz.islands.indexOf(step.island) : quiz.islands.length;

  function next() {
    setRevealed(false);
    if (i + 1 < steps.length) setI(i + 1);
    else submit();
  }

  async function submit() {
    setPhase("result");
    setSaved("saving");
    try {
      const res = await fetch("/api/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ className, seat, name, scenarios, evaluations, meme, feedback }),
      });
      setSaved(res.ok ? "ok" : "fail");
    } catch {
      setSaved("fail");
    }
  }

  function restart() {
    setPhase("intro");
    setI(0);
    setClassName("");
    setSeat("");
    setName("");
    setScenarios({});
    setEvaluations({});
    setMeme(null);
    setFeedback("");
    setRevealed(false);
    setCombo(0);
    setSaved("idle");
  }

  return (
    <main className="min-h-screen bg-gradient-to-b from-slate-900 via-indigo-950 to-slate-900 text-slate-100">
      <div className="mx-auto flex min-h-screen max-w-xl flex-col px-5 py-8">
        {phase === "play" && <ProgressMap current={islandIndex} combo={combo} />}

        {phase === "intro" && (
          <Intro
            className={className}
            seat={seat}
            name={name}
            setClassName={setClassName}
            setSeat={setSeat}
            setName={setName}
            onStart={() => setPhase("play")}
          />
        )}

        {phase === "play" && step.kind === "island-intro" && <IslandIntro island={step.island} onNext={next} />}

        {phase === "play" && step.kind === "scenario" && (
          <ScenarioCard
            scenario={step.scenario}
            revealed={revealed}
            picked={scenarios[step.scenario.id]}
            onPick={(idx) => {
              setScenarios((s) => ({ ...s, [step.scenario.id]: idx }));
              const best = Math.max(...step.scenario.options.map((o) => o.score));
              const ok = step.scenario.options[idx].score === best;
              setCombo((c) => (ok ? c + 1 : 0));
              beep(ok);
              setRevealed(true);
            }}
            onNext={next}
          />
        )}

        {phase === "play" && step.kind === "evaluation" && (
          <EvaluationCard values={evaluations} onPick={(id, v) => setEvaluations((e) => ({ ...e, [id]: v }))} onNext={next} />
        )}

        {phase === "play" && step.kind === "meme" && <MemeCard value={meme} onPick={setMeme} onNext={next} />}
        {phase === "play" && step.kind === "feedback" && <FeedbackCard value={feedback} onChange={setFeedback} onNext={next} />}

        {phase === "result" && <ResultView name={name} scenarios={scenarios} saved={saved} onRestart={restart} />}
      </div>
    </main>
  );
}

function ProgressMap({ current, combo }: { current: number; combo: number }) {
  return (
    <div className="mb-6">
      <div className="flex items-center justify-between">
        <div className="flex gap-2">
          {quiz.islands.map((isl, idx) => (
            <div
              key={isl.id}
              className={`flex h-10 w-10 items-center justify-center rounded-full text-lg transition ${
                idx < current
                  ? "bg-emerald-500/90 shadow-lg shadow-emerald-500/40"
                  : idx === current
                    ? "bg-amber-400/90 text-slate-900 ring-2 ring-amber-200"
                    : "bg-slate-700/60 opacity-50"
              }`}
              title={isl.habit}
            >
              {idx < current ? "✓" : isl.emoji}
            </div>
          ))}
        </div>
        {combo >= 2 && (
          <div className="animate-pulse rounded-full bg-amber-400 px-3 py-1 text-sm font-bold text-slate-900">⚡COMBO ×{combo}</div>
        )}
      </div>
    </div>
  );
}

function Intro({
  className,
  seat,
  name,
  setClassName,
  setSeat,
  setName,
  onStart,
}: {
  className: string;
  seat: string;
  name: string;
  setClassName: (v: string) => void;
  setSeat: (v: string) => void;
  setName: (v: string) => void;
  onStart: () => void;
}) {
  const ready = className && seat.trim() && name.trim();
  return (
    <div className="flex flex-1 flex-col items-center justify-center text-center">
      <img src="/img/cover.png" alt="" className="mb-5 w-full max-w-sm rounded-2xl shadow-xl shadow-black/40" />
      <h1 className="text-3xl font-bold tracking-tight">{quiz.title}</h1>
      <p className="mt-2 text-slate-300">{quiz.subtitle}</p>
      <p className="mt-5 max-w-sm text-sm leading-relaxed text-slate-400">
        踏上四座島嶼，破解這學期學過的習慣。沒有失敗、不會扣分——通關的同時，也完成這學期的期末回饋。
      </p>
      <div className="mt-7 w-full max-w-xs space-y-3 text-left">
        <div>
          <label className="text-xs text-slate-400">班級</label>
          <select
            value={className}
            onChange={(e) => setClassName(e.target.value)}
            className="mt-1 w-full rounded-xl border border-slate-600 bg-slate-800/70 px-4 py-3 outline-none focus:border-amber-400"
          >
            <option value="">請選擇班級</option>
            {quiz.classes.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
        <div className="flex gap-3">
          <div className="w-24">
            <label className="text-xs text-slate-400">座號</label>
            <input
              value={seat}
              onChange={(e) => setSeat(e.target.value.replace(/\D/g, "").slice(0, 2))}
              inputMode="numeric"
              placeholder="座號"
              className="mt-1 w-full rounded-xl border border-slate-600 bg-slate-800/70 px-4 py-3 outline-none focus:border-amber-400"
            />
          </div>
          <div className="flex-1">
            <label className="text-xs text-slate-400">姓名</label>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={20}
              placeholder="姓名"
              className="mt-1 w-full rounded-xl border border-slate-600 bg-slate-800/70 px-4 py-3 outline-none focus:border-amber-400"
            />
          </div>
        </div>
      </div>
      <button
        onClick={onStart}
        disabled={!ready}
        className="mt-5 w-full max-w-xs rounded-xl bg-amber-400 px-4 py-3 font-bold text-slate-900 transition hover:bg-amber-300 disabled:opacity-40"
      >
        出發 →
      </button>
    </div>
  );
}

function IslandIntro({ island, onNext }: { island: Island; onNext: () => void }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center text-center">
      <img
        src={`/img/island-${island.id}.png`}
        alt={island.name}
        className="mb-4 h-52 w-52 rounded-2xl object-cover shadow-xl shadow-black/40 ring-2 ring-amber-300/40"
      />
      <div className="rounded-full bg-slate-700/60 px-3 py-1 text-xs text-slate-300">{island.habit}</div>
      <h2 className="mt-3 text-2xl font-bold">{island.name}</h2>
      <p className="mt-4 max-w-sm text-sm leading-relaxed text-slate-300">{island.intro}</p>
      <button onClick={onNext} className="mt-8 rounded-xl bg-amber-400 px-8 py-3 font-bold text-slate-900 hover:bg-amber-300">
        上島 →
      </button>
    </div>
  );
}

function ScenarioCard({
  scenario,
  revealed,
  picked,
  onPick,
  onNext,
}: {
  scenario: Scenario;
  revealed: boolean;
  picked?: number;
  onPick: (idx: number) => void;
  onNext: () => void;
}) {
  const best = Math.max(...scenario.options.map((o) => o.score));
  const isBest = (idx: number) => scenario.options[idx].score === best;
  const pickedOk = picked != null && isBest(picked);

  return (
    <div className="flex flex-1 flex-col">
      <p className="mt-2 text-lg font-semibold leading-relaxed">{scenario.question}</p>
      <div className="mt-5 flex flex-col gap-3">
        {scenario.options.map((opt, idx) => {
          let cls = "border-slate-600 bg-slate-800/60 hover:border-amber-400";
          if (revealed) {
            if (isBest(idx)) cls = "border-emerald-400 bg-emerald-500/20";
            else if (idx === picked) cls = "border-rose-400 bg-rose-500/15";
            else cls = "border-slate-700 bg-slate-800/40 opacity-60";
          }
          return (
            <button
              key={idx}
              disabled={revealed}
              onClick={() => onPick(idx)}
              className={`rounded-xl border px-4 py-3 text-left text-[15px] leading-snug transition ${cls}`}
            >
              {opt.label}
              {revealed && isBest(idx) && <span className="ml-2 text-emerald-300">✓</span>}
            </button>
          );
        })}
      </div>

      {revealed && (
        <div className="mt-5 rounded-xl bg-slate-800/70 p-4 text-sm leading-relaxed">
          {pickedOk ? (
            <p className="font-semibold text-emerald-300">✓ 答對了！你抓到關鍵了。</p>
          ) : (
            <>
              <p className="font-semibold text-amber-300">再想一下 💡</p>
              {scenario.hint && <p className="mt-1 text-slate-300">{scenario.hint}</p>}
            </>
          )}
          <button onClick={onNext} className="mt-4 w-full rounded-lg bg-amber-400 px-4 py-2.5 font-bold text-slate-900 hover:bg-amber-300">
            繼續 →
          </button>
        </div>
      )}
    </div>
  );
}

function EvaluationCard({
  values,
  onPick,
  onNext,
}: {
  values: Record<string, number>;
  onPick: (id: string, v: number) => void;
  onNext: () => void;
}) {
  const ev = quiz.evaluation;
  const done = ev.items.every((it) => values[it.id] != null);
  return (
    <div className="flex flex-1 flex-col">
      <h2 className="text-center text-xl font-bold">⚓ {ev.title}</h2>
      <p className="mx-auto mt-2 max-w-sm text-center text-sm text-slate-300">{ev.intro}</p>
      <div className="mt-3 flex justify-between px-1 text-xs text-slate-400">
        <span>← {ev.scaleLeft}</span>
        <span>{ev.scaleRight} →</span>
      </div>
      <div className="mt-2 space-y-4">
        {ev.items.map((it, n) => (
          <div key={it.id} className="rounded-xl bg-slate-800/50 p-3">
            <p className="text-sm leading-snug">
              <span className="mr-1 text-slate-500">{n + 1}.</span>
              {it.text}
            </p>
            <div className="mt-2 flex justify-between gap-2">
              {[1, 2, 3, 4, 5].map((v) => (
                <button
                  key={v}
                  onClick={() => onPick(it.id, v)}
                  className={`h-10 flex-1 rounded-lg border text-sm font-semibold transition ${
                    values[it.id] === v
                      ? "border-amber-400 bg-amber-400 text-slate-900"
                      : "border-slate-600 bg-slate-800/60 hover:border-amber-400"
                  }`}
                >
                  {v}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
      <button
        onClick={onNext}
        disabled={!done}
        className="mx-auto mt-6 w-full max-w-xs rounded-xl bg-amber-400 px-4 py-3 font-bold text-slate-900 hover:bg-amber-300 disabled:opacity-40"
      >
        {done ? "繼續 →" : "請把 10 題都打分"}
      </button>
    </div>
  );
}

function MemeCard({ value, onPick, onNext }: { value: string | null; onPick: (v: string) => void; onNext: () => void }) {
  return (
    <div className="flex flex-1 flex-col justify-center">
      <p className="text-center text-lg font-semibold">{quiz.result.meme.question}</p>
      <div className="mt-6 grid grid-cols-1 gap-3">
        {quiz.result.meme.options.map((opt) => (
          <button
            key={opt}
            onClick={() => onPick(opt)}
            className={`rounded-xl border px-4 py-3 text-left text-base transition ${
              value === opt ? "border-amber-400 bg-amber-400/20" : "border-slate-600 bg-slate-800/60 hover:border-amber-400"
            }`}
          >
            {opt}
          </button>
        ))}
      </div>
      <button
        onClick={onNext}
        disabled={!value}
        className="mx-auto mt-8 w-full max-w-xs rounded-xl bg-amber-400 px-4 py-3 font-bold text-slate-900 hover:bg-amber-300 disabled:opacity-40"
      >
        繼續 →
      </button>
    </div>
  );
}

function FeedbackCard({ value, onChange, onNext }: { value: string; onChange: (v: string) => void; onNext: () => void }) {
  return (
    <div className="flex flex-1 flex-col justify-center">
      <p className="text-center text-lg font-semibold">{quiz.result.feedback.question}</p>
      <textarea
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={quiz.result.feedback.placeholder}
        maxLength={500}
        rows={4}
        className="mt-6 w-full rounded-xl border border-slate-600 bg-slate-800/70 px-4 py-3 outline-none focus:border-amber-400"
      />
      <button
        onClick={onNext}
        className="mx-auto mt-6 w-full max-w-xs rounded-xl bg-emerald-400 px-4 py-3 font-bold text-slate-900 hover:bg-emerald-300"
      >
        完成・看結果 🎖️
      </button>
    </div>
  );
}

function ResultView({
  name,
  scenarios,
  saved,
  onRestart,
}: {
  name: string;
  scenarios: Record<string, number>;
  saved: "idle" | "saving" | "ok" | "fail";
  onRestart: () => void;
}) {
  const score = totalScore(scenarios);
  const title = titleFor(score);
  const habits = habitScores(scenarios);
  return (
    <div className="flex flex-1 flex-col items-center justify-center py-6 text-center">
      <div className="text-sm text-slate-400">{name || "冒險者"} 的徽章</div>
      <div className="mt-3 rounded-3xl bg-gradient-to-br from-amber-400 to-orange-500 px-8 py-6 text-slate-900 shadow-xl">
        <div className="text-3xl font-extrabold">{title.name}</div>
        <div className="mt-1 text-sm font-semibold">
          成效 {score} / {MAX_SCORE} 分
        </div>
      </div>
      <p className="mt-5 max-w-sm text-sm leading-relaxed text-slate-300">{title.desc}</p>

      <div className="mt-8 w-full max-w-sm">
        {habits.map((h) => (
          <div key={h.id} className="mb-3">
            <div className="flex justify-between text-sm text-slate-300">
              <span>
                {h.emoji} {h.name}
              </span>
              <span>
                {h.got}/{h.max}
              </span>
            </div>
            <div className="mt-1 h-2.5 overflow-hidden rounded-full bg-slate-700">
              <div className="h-full rounded-full bg-emerald-400" style={{ width: `${(h.got / h.max) * 100}%` }} />
            </div>
          </div>
        ))}
      </div>

      <div className="mt-6 text-xs text-slate-500">
        {saved === "saving" && "送出中…"}
        {saved === "ok" && "✓ 你的回答已送出，謝謝你！"}
        {saved === "fail" && "⚠️ 連線送出失敗，請截圖這頁給老師。"}
      </div>

      <button onClick={onRestart} className="mt-6 rounded-xl border border-slate-600 px-6 py-2.5 text-sm text-slate-300 hover:border-amber-400">
        再玩一次
      </button>
    </div>
  );
}
