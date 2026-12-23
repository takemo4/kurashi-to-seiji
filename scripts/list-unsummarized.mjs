// 要約がまだない会議の一覧を出す（要約下書きの作業リスト）。
// 入力: data/diet-meetings.json（Update data が毎日自動取得するメタデータ）と
//       data/diet-summaries.json（人の確認を通した要約）。
// 使い方: node scripts/list-unsummarized.mjs [日数=14]
// 出力は標準出力のみ。リポジトリには何も書かない。
import { readFile } from 'node:fs/promises';

const days = Number(process.argv[2] ?? 14);
let meetings;
try {
  meetings = JSON.parse(await readFile(new URL('../data/diet-meetings.json', import.meta.url), 'utf8')).meetings ?? [];
} catch {
  console.log('data/diet-meetings.json がまだありません。Update data の初回実行後に使えます。');
  process.exit(0);
}
let summaries = {};
try {
  summaries = JSON.parse(await readFile(new URL('../data/diet-summaries.json', import.meta.url), 'utf8')).summaries ?? {};
} catch { /* 要約ファイルがなければ全件未要約 */ }

const cutoff = new Date(Date.now() - days * 86400000).toISOString().slice(0, 10);
const pending = meetings
  .filter((m) => m.date >= cutoff && m.meeting_url && !summaries[m.meeting_url])
  .sort((a, b) => (a.date < b.date ? 1 : -1) || ((a.meeting === '本会議' ? 0 : 1) - (b.meeting === '本会議' ? 0 : 1)));
const unchecked = Object.entries(summaries).filter(([, s]) => !s.checked);

console.log(`直近${days}日で要約がない会議: ${pending.length}件（本会議を先に表示）`);
for (const m of pending) console.log(`- ${m.date} ${m.house} ${m.meeting} ${m.issue ?? ''} ${m.meeting_url}`);
if (unchecked.length) {
  console.log(`\n人の確認がまだの要約: ${unchecked.length}件`);
  for (const [url] of unchecked) console.log(`- ${url}`);
}
