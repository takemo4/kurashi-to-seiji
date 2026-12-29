// 国会会議録検索システムの公式APIから、直近の会議一覧（メタデータのみ）を取得する。
// 公式仕様: https://kokkai.ndl.go.jp/api.html
// - 手続き・APIキーは不要。多重リクエストを避け、取得後は数秒空けること（公式の利用条件）。
// - 発言本文の著作権は原則として発言者に帰属するため、ここでは本文を保存せず、
//   会議名・開催日・原文URLなどのメタデータだけを保存する。
// - 会議録は収録に遅れがある。「今日の国会」をそのまま映す用途には向かない。
// - 取得や検証に失敗したら既存ファイルを上書きしない（古いデータを残し、失敗を通知する）。
// - 取得窓（直近21日）の外に出た会議も消さない。既存JSONと meeting_url を
//   キーにマージして蓄積し、過去の要約へ辿れるようにする。収録開始より前は
//   遡って取得しない（画面の収録範囲で正直に示す）。
import { writeFile, rename, readFile } from 'node:fs/promises';

const DAYS = 21;
const until = new Date();
const from = new Date(until.getTime() - DAYS * 24 * 60 * 60 * 1000);
const fmtDate = (d) => d.toISOString().slice(0, 10);
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// 会議一覧出力は1回で最大100件まで。取得窓の中で100件を超えた時に
// 古い側が黙って欠けないよう、nextRecordPosition で続きを取り、
// 取得件数と総件数が合わない場合は既存データを保持して失敗にする
// （scripts/fetch-speeches.mjs と同じ作法）。
const records = [];
let total = null;
let startRecord = 1;
for (;;) {
  const params = new URLSearchParams({
    from: fmtDate(from),
    until: fmtDate(until),
    maximumRecords: '100',
    recordPacking: 'json',
    startRecord: String(startRecord),
  });
  const res = await fetch(`https://kokkai.ndl.go.jp/api/meeting_list?${params}`, {
    headers: { 'User-Agent': 'kurashi-to-seiji data updater (GitHub Actions; once daily)' },
    signal: AbortSignal.timeout(30000),
  });
  if (!res.ok) throw new Error(`取得に失敗しました: HTTP ${res.status}（既存データを保持します）`);
  const data = await res.json();
  const page = data.meetingRecord ?? data.records ?? null;
  if (!Array.isArray(page)) {
    throw new Error('想定と違う応答形式のため、既存データを保持して終了します');
  }
  if (total === null) total = data.numberOfRecords ?? page.length;
  records.push(...page);
  const next = data.nextRecordPosition ?? null;
  if (!next || page.length === 0) break;
  startRecord = next;
  // 公式の利用条件: データを取得し終えてから数秒程度空けて次のリクエストを行う
  await sleep(3000);
}
if (records.length !== total) {
  throw new Error(`会議一覧の取得が途中で切れています（取得 ${records.length}件 / 総件数 ${total}件）。既存データを保持します。`);
}

const fetched = records.map((r) => ({
  session: r.session ?? null,
  house: r.nameOfHouse ?? null,
  meeting: r.nameOfMeeting ?? null,
  issue: r.issue ?? null,
  date: r.date ?? null,
  meeting_url: r.meetingURL ?? null,
}));

const dest = new URL('../data/diet-meetings.json', import.meta.url);
const tmp = new URL('../data/.diet-meetings.json.tmp', import.meta.url);

let prev = null;
try {
  prev = JSON.parse(await readFile(dest, 'utf8'));
} catch {
  // 既存ファイルがない・壊れている場合は取得分だけで書く
}

// 既存分と取得分を meeting_url キーでマージする。同じ会議は新しい取得分で
// 上書きし（会議名などの訂正に追随）、取得窓の外に出た古い会議は残す。
// meeting_url が無い会議はキーにできないため、取得分だけをそのまま残し、
// 既存分は重複を避けられないので引き継がない。
const byUrl = new Map();
for (const m of prev?.meetings ?? []) {
  if (m.meeting_url) byUrl.set(m.meeting_url, m);
}
const withoutUrl = [];
for (const m of fetched) {
  if (m.meeting_url) byUrl.set(m.meeting_url, m);
  else withoutUrl.push(m);
}
// 日付降順、同日は本会議を先頭に。残りの順序は安定ソートで元の並びを保つ。
const meetings = [...byUrl.values(), ...withoutUrl].sort((a, b) =>
  (a.date < b.date ? 1 : a.date > b.date ? -1 : 0) ||
  ((a.meeting === '本会議' ? 0 : 1) - (b.meeting === '本会議' ? 0 : 1)));

const oldest = meetings.length ? meetings[meetings.length - 1].date : fmtDate(from);
const out = {
  fetched_at: new Date().toISOString(),
  // range は取得窓ではなく収録範囲（最古の会議日〜今日）。
  range: { from: oldest, until: fmtDate(until) },
  source: '国会会議録検索システム（国立国会図書館）',
  source_url: 'https://kokkai.ndl.go.jp/',
  count: meetings.length,
  meetings,
};

// マージ後の一覧が前回と同じなら書き換えない。
// fetched_at と range.until は毎日変わるため、そのまま書くと中身が同じでも
// 毎日差分が出てPRが作られてしまう。この場合 fetched_at は
// 「最後に中身が変わった日時」として残る。
if (prev && JSON.stringify(prev.meetings) === JSON.stringify(meetings)) {
  console.log('会議一覧に変更なし。既存ファイルをそのまま残します。');
  process.exit(0);
}

await writeFile(tmp, JSON.stringify(out, null, 2) + '\n');
await rename(tmp, dest);
console.log(`data/diet-meetings.json を更新しました（収録 ${meetings.length}件、${out.range.from}〜${out.range.until}、今回取得 ${fetched.length}件）`);
