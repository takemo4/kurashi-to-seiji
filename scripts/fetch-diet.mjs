// 国会会議録検索システムの公式APIから、直近の会議一覧（メタデータのみ）を取得する。
// 公式仕様: https://kokkai.ndl.go.jp/api.html
// - 手続き・APIキーは不要。多重リクエストを避け、取得後は数秒空けること（公式の利用条件）。
// - 発言本文の著作権は原則として発言者に帰属するため、ここでは本文を保存せず、
//   会議名・開催日・原文URLなどのメタデータだけを保存する。
// - 会議録は収録に遅れがある。「今日の国会」をそのまま映す用途には向かない。
// - 取得や検証に失敗したら既存ファイルを上書きしない（古いデータを残し、失敗を通知する）。
import { writeFile, rename, readFile } from 'node:fs/promises';

const DAYS = 21;
const until = new Date();
const from = new Date(until.getTime() - DAYS * 24 * 60 * 60 * 1000);
const fmtDate = (d) => d.toISOString().slice(0, 10);

const params = new URLSearchParams({
  from: fmtDate(from),
  until: fmtDate(until),
  maximumRecords: '100',
  recordPacking: 'json',
});
const url = `https://kokkai.ndl.go.jp/api/meeting_list?${params}`;

const res = await fetch(url, {
  headers: { 'User-Agent': 'kurashi-to-seiji data updater (GitHub Actions; once daily)' },
  signal: AbortSignal.timeout(30000),
});
if (!res.ok) throw new Error(`取得に失敗しました: HTTP ${res.status}`);
const data = await res.json();

const records = data.meetingRecord ?? data.records ?? null;
if (!Array.isArray(records)) {
  throw new Error('想定と違う応答形式のため、既存データを保持して終了します');
}

const meetings = records.map((r) => ({
  session: r.session ?? null,
  house: r.nameOfHouse ?? null,
  meeting: r.nameOfMeeting ?? null,
  issue: r.issue ?? null,
  date: r.date ?? null,
  meeting_url: r.meetingURL ?? null,
}));

const out = {
  fetched_at: new Date().toISOString(),
  range: { from: fmtDate(from), until: fmtDate(until) },
  source: '国会会議録検索システム（国立国会図書館）',
  source_url: 'https://kokkai.ndl.go.jp/',
  count: meetings.length,
  meetings,
};

const dest = new URL('../data/diet-meetings.json', import.meta.url);
const tmp = new URL('../data/.diet-meetings.json.tmp', import.meta.url);

// 会議一覧の中身が前回と同じなら書き換えない。
// fetched_at と range は毎日変わるため、そのまま書くと中身が同じでも
// 毎日差分が出てPRが作られてしまう。この場合 fetched_at は
// 「最後に中身が変わった日時」として残る。
try {
  const prev = JSON.parse(await readFile(dest, 'utf8'));
  if (JSON.stringify(prev.meetings) === JSON.stringify(meetings)) {
    console.log('会議一覧に変更なし。既存ファイルをそのまま残します。');
    process.exit(0);
  }
} catch {
  // 既存ファイルがない・壊れている場合は通常どおり書く
}

await writeFile(tmp, JSON.stringify(out, null, 2) + '\n');
await rename(tmp, dest);
console.log(`data/diet-meetings.json を更新しました（${meetings.length}件、${out.range.from}〜${out.range.until}）`);
