import { promises as fs } from "fs";
import path from "path";
import { quiz, toStored, type Submission, type StoredRecord } from "@/lib/quiz";

const TOKEN = process.env.NOTION_TOKEN;
const DB = process.env.NOTION_DATABASE_ID;
const useNotion = Boolean(TOKEN && DB);
const NOTION_VERSION = "2022-06-28";

// 本機開發 / 沒設定 Notion 時的後備：寫進 JSON 檔。
const FILE = path.join(process.cwd(), "data", "responses.json");

export const storageMode = useNotion ? "notion" : "file";

export async function saveSubmission(sub: Submission): Promise<void> {
  const rec: StoredRecord = { ...toStored(sub), ts: new Date().toISOString() };
  if (useNotion) {
    await notionCreate(rec);
    return;
  }
  const all = await readFile();
  all.push(rec);
  await fs.writeFile(FILE, JSON.stringify(all, null, 2), "utf8");
}

export async function listSubmissions(): Promise<StoredRecord[]> {
  if (useNotion) return notionQuery();
  return readFile();
}

// ---------- Notion ----------

function num(v: unknown) {
  const n = Number(v);
  return Number.isFinite(n) ? { number: n } : undefined;
}

async function notionCreate(rec: StoredRecord): Promise<void> {
  const props: Record<string, unknown> = {
    姓名: { title: [{ text: { content: rec.name || "(未填)" } }] },
    成效總分: { number: rec.total },
    稱號: { select: { name: rec.title } },
    評鑑平均: { number: rec.evalAvg },
    提交時間: { date: { start: rec.ts } },
  };
  if (rec.className) props["班級"] = { select: { name: rec.className } };
  const seat = num(rec.seat);
  if (seat) props["座號"] = seat;
  for (const isl of quiz.islands) props[habitCol(isl.id)] = { number: rec.habits[isl.id] ?? 0 };
  for (const it of quiz.evaluation.items) {
    const v = num(rec.evaluations[it.id]);
    if (v) props[it.id] = v;
  }
  if (rec.meme) props["心情"] = { select: { name: rec.meme } };
  if (rec.feedback) props["心得回饋"] = { rich_text: [{ text: { content: rec.feedback } }] };

  const res = await fetch("https://api.notion.com/v1/pages", {
    method: "POST",
    headers: notionHeaders(),
    body: JSON.stringify({ parent: { database_id: DB }, properties: props }),
  });
  if (!res.ok) throw new Error(`Notion create failed ${res.status}: ${await res.text()}`);
}

async function notionQuery(): Promise<StoredRecord[]> {
  const out: StoredRecord[] = [];
  let cursor: string | undefined;
  do {
    const res = await fetch(`https://api.notion.com/v1/databases/${DB}/query`, {
      method: "POST",
      headers: notionHeaders(),
      body: JSON.stringify({ page_size: 100, start_cursor: cursor }),
    });
    if (!res.ok) throw new Error(`Notion query failed ${res.status}: ${await res.text()}`);
    const data = (await res.json()) as { results: NotionPage[]; has_more: boolean; next_cursor: string | null };
    for (const page of data.results) out.push(fromNotion(page));
    cursor = data.has_more ? (data.next_cursor ?? undefined) : undefined;
  } while (cursor);
  return out;
}

type NotionProp = {
  number?: number | null;
  select?: { name: string } | null;
  title?: { plain_text: string }[];
  rich_text?: { plain_text: string }[];
  date?: { start: string } | null;
};
type NotionPage = { properties: Record<string, NotionProp>; created_time: string };

function fromNotion(page: NotionPage): StoredRecord {
  const p = page.properties;
  const habits: Record<string, number> = {};
  for (const isl of quiz.islands) habits[isl.id] = p[habitCol(isl.id)]?.number ?? 0;
  const evaluations: Record<string, number> = {};
  for (const it of quiz.evaluation.items) {
    const v = p[it.id]?.number;
    if (typeof v === "number") evaluations[it.id] = v;
  }
  return {
    className: p["班級"]?.select?.name ?? "",
    seat: p["座號"]?.number != null ? String(p["座號"].number) : "",
    name: p["姓名"]?.title?.[0]?.plain_text ?? "",
    habits,
    total: p["成效總分"]?.number ?? 0,
    title: p["稱號"]?.select?.name ?? "",
    evaluations,
    evalAvg: p["評鑑平均"]?.number ?? 0,
    meme: p["心情"]?.select?.name ?? null,
    feedback: p["心得回饋"]?.rich_text?.[0]?.plain_text ?? "",
    ts: p["提交時間"]?.date?.start ?? page.created_time,
  };
}

function notionHeaders() {
  return {
    Authorization: `Bearer ${TOKEN}`,
    "Notion-Version": NOTION_VERSION,
    "Content-Type": "application/json",
  };
}

/** islandId(h4..h7) -> Notion 欄名（習慣四..七） */
function habitCol(islandId: string): string {
  return { h4: "習慣四", h5: "習慣五", h6: "習慣六", h7: "習慣七" }[islandId] ?? islandId;
}

// ---------- 本機檔 ----------

async function readFile(): Promise<StoredRecord[]> {
  try {
    return JSON.parse(await fs.readFile(FILE, "utf8")) as StoredRecord[];
  } catch {
    return [];
  }
}
