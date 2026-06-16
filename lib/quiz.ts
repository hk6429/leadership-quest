import raw from "@/data/questions.json";

export type Option = { label: string; score: number; kind?: string };
export type Scenario = { id: string; question: string; hint?: string; options: Option[] };
export type Island = {
  id: string;
  name: string;
  emoji: string;
  habit: string;
  intro: string;
  scenarios: Scenario[];
};
export type EvaluationItem = { id: string; text: string };
export type Evaluation = {
  title: string;
  intro: string;
  scaleLeft: string;
  scaleRight: string;
  items: EvaluationItem[];
};
export type ResultConfig = {
  meme: { id: string; question: string; options: string[] };
  feedback: { id: string; question: string; placeholder: string };
  titles: { min: number; max: number; name: string; desc: string }[];
};
export type QuizConfig = {
  title: string;
  subtitle: string;
  classes: string[];
  islands: Island[];
  evaluation: Evaluation;
  result: ResultConfig;
};

export const quiz = raw as QuizConfig;

/** 一份學生作答的原始紀錄。 */
export type Submission = {
  className: string;
  seat: string;
  name: string;
  /** scenarioId -> 選到的選項 index */
  scenarios: Record<string, number>;
  /** evaluationItemId -> 1..5 */
  evaluations: Record<string, number>;
  meme: string | null;
  feedback: string;
  /** 後端補上 */
  ts?: string;
};

export const MAX_SCORE = quiz.islands.reduce(
  (sum, isl) => sum + isl.scenarios.reduce((s, sc) => s + Math.max(...sc.options.map((o) => o.score)), 0),
  0
);

/** 全卷成效總分。 */
export function totalScore(scenarios: Record<string, number>): number {
  let total = 0;
  for (const isl of quiz.islands) {
    for (const sc of isl.scenarios) {
      const pick = scenarios[sc.id];
      if (pick != null && sc.options[pick]) total += sc.options[pick].score;
    }
  }
  return total;
}

/** 每個習慣（島）的成效分數與滿分。 */
export function habitScores(scenarios: Record<string, number>) {
  return quiz.islands.map((isl) => {
    const max = isl.scenarios.reduce((s, sc) => s + Math.max(...sc.options.map((o) => o.score)), 0);
    let got = 0;
    for (const sc of isl.scenarios) {
      const pick = scenarios[sc.id];
      if (pick != null && sc.options[pick]) got += sc.options[pick].score;
    }
    return { id: isl.id, habit: isl.habit, name: isl.name, emoji: isl.emoji, got, max };
  });
}

export function titleFor(score: number) {
  return quiz.result.titles.find((t) => score >= t.min && score <= t.max) ?? quiz.result.titles[quiz.result.titles.length - 1];
}

/** 寫入資料庫（Notion／本機檔）時的展開紀錄——已算好各習慣分數、總分、稱號、評鑑平均。 */
export type StoredRecord = {
  className: string;
  seat: string;
  name: string;
  /** islandId -> 該習慣得分 */
  habits: Record<string, number>;
  total: number;
  title: string;
  /** evaluationItemId -> 1..5 */
  evaluations: Record<string, number>;
  evalAvg: number;
  meme: string | null;
  feedback: string;
  ts?: string;
};

export function toStored(sub: Submission): StoredRecord {
  const habits: Record<string, number> = {};
  for (const h of habitScores(sub.scenarios)) habits[h.id] = h.got;
  const total = totalScore(sub.scenarios);
  const vals = quiz.evaluation.items.map((it) => sub.evaluations?.[it.id]).filter((v): v is number => typeof v === "number");
  const evalAvg = vals.length ? Math.round((vals.reduce((a, b) => a + b, 0) / vals.length) * 10) / 10 : 0;
  return {
    className: sub.className,
    seat: sub.seat,
    name: sub.name,
    habits,
    total,
    title: titleFor(total).name,
    evaluations: sub.evaluations || {},
    evalAvg,
    meme: sub.meme ?? null,
    feedback: sub.feedback || "",
  };
}
