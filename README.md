# 自我領導力大冒險 🧭

竹光國中八年級彈性課程「自我領導力」的**遊戲化期末問卷平台**。學生闖四座島（習慣四～七），通關的同時完成課程評鑑問卷。一份問卷同時餵三件事：

1. **學習成效** — 習慣四～七的情境辨識（對應部頒課程評鑑指標 21.1）
2. **上課方式滿意度** — 每島關底的態度量表（指標 9.2 / 16.1 / 17.2）
3. **心得 / 非意圖收穫** — 結算頁梗圖、通關感言、NPS（指標 21.2 + 校本滿意度）

題目情境取自老師這學期的實際教材（分組搶分、朋友訴苦、合唱比賽、會考爆肝）。設計刻意**無失敗、不扣分**，降低學生焦慮。

## 玩法流程
開場取名 → 世界地圖 → 4 島 ×（2 情境題＋1 態度量表）→ 結算頁（人格稱號＋梗圖＋感言＋⭐）→ 送出。約 12–15 分鐘。

## 開發
```bash
npm install
npm run dev          # http://localhost:3000        學生端
                     # http://localhost:3000/admin   老師看統計 + 匯出 CSV
```
本機未設 Redis 時，作答會存到 `data/responses.json`（已被 git 忽略）。

## 改題目
所有題目、選項、分數、人格稱號都在 **`data/questions.json`**，改完即生效，不必動程式。
- 每個選項的 `score`：3 = 最佳答案、1 = 部分對、0 = 迷思
- `kind`：該選項的迷思類型（給老師分析用，會進 CSV）

## 部署（Vercel）
1. 推到 GitHub
2. Vercel 匯入此 repo
3. 設環境變數 `UPSTASH_REDIS_REST_URL`、`UPSTASH_REDIS_REST_TOKEN`（見 `.env.example`）
   - **正式上線一定要設 Redis**：Vercel 檔案系統是暫存的，`responses.json` 不會留存。

## 技術
Next.js（App Router）+ TypeScript + Tailwind v4。儲存層 `lib/storage.ts`：有 Redis 用 Redis，沒有則退回本機 JSON 檔。
