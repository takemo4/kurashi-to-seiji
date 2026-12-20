// 数字と計算式の台帳（data/numbers.json）の出典URLを定期確認する。
// - 到達確認と、本文のハッシュによる変更検知だけを行う。
// - 計算式や値を自動で書き換えることはしない。変更があれば人が公式文書を
//   読み、台帳の値・最終確認日・変更履歴を更新する（理由は docs/numbers-ledger.md）。
// 使い方: node scripts/check-sources.mjs [--update-hashes]
//   --update-hashes は、人が確認を終えた後に現在のハッシュを台帳へ記録する。
import { readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';

const ledgerUrl = new URL('../data/numbers.json', import.meta.url);
const ledger = JSON.parse(await readFile(ledgerUrl, 'utf8'));
const update = process.argv.includes('--update-hashes');
const today = new Date().toISOString().slice(0, 10);
let problems = 0;

for (const entry of ledger.entries) {
  const due = entry.next_check && entry.next_check <= today.slice(0, 7);
  try {
    const res = await fetch(entry.source_url, {
      headers: { 'User-Agent': 'kurashi-to-seiji source checker (monthly)' },
      signal: AbortSignal.timeout(20000),
      redirect: 'follow',
    });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const html = await res.text();
    // 動的なスクリプト等で毎回変わる部分を除き、本文テキストだけで比べる
    const text = html
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    const hash = createHash('sha256').update(text).digest('hex').slice(0, 16);
    const changed = entry.source_hash && entry.source_hash !== hash;
    console.log(
      (changed ? '変更あり ' : '到達OK   ') + entry.id +
      (due ? '（確認時期が来ています: 次回目安 ' + entry.next_check + '）' : '') +
      ' ' + entry.source_url);
    if (changed) problems++;
    if (update) {
      entry.source_hash = hash;
      entry.last_checked = today;
    } else if (!entry.source_hash) {
      console.log('  ハッシュ未記録。確認後に --update-hashes で記録してください: ' + hash);
    }
  } catch (e) {
    problems++;
    console.log('到達失敗 ' + entry.id + ' ' + entry.source_url + ' (' + e.message + ')');
  }
  // 出典先への負荷を考え、1件ごとに間隔を空ける
  await new Promise((r) => setTimeout(r, 1000));
}
if (update) {
  await writeFile(ledgerUrl, JSON.stringify(ledger, null, 2) + '\n');
  console.log('台帳のハッシュと最終確認日を更新しました');
}
if (problems) {
  console.error(`要確認 ${problems}件（変更検知または到達失敗）。人が公式文書を確認してください。`);
  process.exit(2);
}
console.log('出典チェック完了（要確認なし）');
