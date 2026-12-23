// e-Gov法令検索（デジタル庁）の公式法令API v2から、直近に公布された法律と
// その施行日（メタデータのみ）を取得する。
// 公式仕様: https://laws.e-gov.go.jp/api/2/redoc （GET /laws）
// - 利用申込み・APIキーは不要。公共データ利用規約（PDL1.0）で出典明示が必要。
// - 法令本文は保存しない。題名・法律番号・公布日・施行日と原文リンクだけ。
// - 施行日が「政令で定める日」等で未確定の場合は、APIの施行日は見込み（上限）
//   であるため enforcement_date_confirmed: false とし、注記をそのまま残す。
//   確定していない日を確定したように見せない。
// - 取得や検証に失敗したら既存ファイルを上書きしない。
// 使い方: node scripts/fetch-laws.mjs [--days 60]
import { writeFile, rename, readFile } from 'node:fs/promises';

const args = process.argv.slice(2);
const daysIdx = args.indexOf('--days');
const DAYS = daysIdx >= 0 ? Number(args[daysIdx + 1]) : 60;
if (!Number.isInteger(DAYS) || DAYS < 1 || DAYS > 365) {
  console.error('使い方: node scripts/fetch-laws.mjs [--days 1〜365]');
  process.exit(1);
}

const until = new Date();
const from = new Date(until.getTime() - DAYS * 24 * 60 * 60 * 1000);
const fmtDate = (d) => d.toISOString().slice(0, 10);

const params = new URLSearchParams({
  law_type: 'Act',
  promulgation_date_from: fmtDate(from),
  promulgation_date_to: fmtDate(until),
  limit: '1000',
  offset: '0',
});
const url = `https://laws.e-gov.go.jp/api/2/laws?${params}`;

const res = await fetch(url, {
  headers: { 'User-Agent': 'kurashi-to-seiji data updater (GitHub Actions; once daily)' },
  signal: AbortSignal.timeout(30000),
});
if (!res.ok) throw new Error(`取得に失敗しました: HTTP ${res.status}`);
const data = await res.json();
if (!Array.isArray(data.laws)) {
  throw new Error('想定と違う応答形式のため、既存データを保持して終了します');
}
if (data.total_count > data.laws.length) {
  throw new Error(`件数が上限を超えています（${data.total_count}件）。期間を短くして再実行してください`);
}

const laws = data.laws.map((entry) => {
  const info = entry.law_info ?? {};
  const rev = entry.current_revision_info ?? entry.revision_info ?? {};
  const comment = rev.amendment_enforcement_comment ?? null;
  return {
    law_id: info.law_id ?? null,
    title: rev.law_title ?? null,
    law_num: info.law_num ?? null,
    category: rev.category ?? null,
    promulgation_date: info.promulgation_date ?? null,
    enforcement_date: rev.amendment_enforcement_date ?? null,
    // 注記がある施行日は確定日ではない（政令で定める日など）。
    enforcement_date_confirmed: !comment && Boolean(rev.amendment_enforcement_date),
    enforcement_comment: comment,
    revision_status: rev.current_revision_status ?? null,
    source_url: info.law_id ? `https://laws.e-gov.go.jp/law/${info.law_id}` : null,
  };
}).sort((a, b) => String(b.promulgation_date).localeCompare(String(a.promulgation_date)));

const out = {
  fetched_at: new Date().toISOString(),
  range: { from: fmtDate(from), until: fmtDate(until) },
  source: 'e-Gov法令検索（デジタル庁）法令API',
  source_url: 'https://laws.e-gov.go.jp/',
  note: '直近に公布された新しい法律のメタデータのみ。本文は保存せず原文へ案内する。施行日はe-Govの版の施行日で、一部施行・段階施行の全体の実施時期とは限らない。施行日に注記があるものは確定日ではない。既存法令の改正はこの一覧には入らない（改正の追跡は法令ごとの改正履歴で別途行う）。',
  count: laws.length,
  laws,
};

const dest = new URL('../data/laws-recent.json', import.meta.url);
const tmp = new URL('../data/.laws-recent.json.tmp', import.meta.url);

// 中身が前回と同じなら書き換えない（毎日差分が出てPRが作られるのを防ぐ）。
// この場合 fetched_at は「最後に中身が変わった日時」として残る。
try {
  const prev = JSON.parse(await readFile(dest, 'utf8'));
  if (JSON.stringify(prev.laws) === JSON.stringify(laws)) {
    console.log('公布された法律の一覧に変更なし。既存ファイルをそのまま残します。');
    process.exit(0);
  }
} catch {
  // 既存ファイルがない・壊れている場合は通常どおり書く
}

await writeFile(tmp, JSON.stringify(out, null, 2) + '\n');
await rename(tmp, dest);
console.log(`data/laws-recent.json を更新しました（${laws.length}件、${out.range.from}〜${out.range.until}）`);
for (const law of laws.slice(0, 10)) {
  console.log(`- ${law.promulgation_date} 公布 / 施行 ${law.enforcement_date ?? '未定'}${law.enforcement_date_confirmed ? '' : '（未確定）'} ${law.title}（${law.law_num}）`);
}
