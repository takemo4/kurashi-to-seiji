// 国会会議録検索システムのAPIから取得する雛形。
// 公式ヘルプ: https://kokkai.ndl.go.jp/help.html
// 会議録は収録に遅れがあるため、「今日の国会」をそのまま映す用途には向かない点に注意する。
import { writeFile } from 'node:fs/promises';

const endpoint = 'https://kokkai.ndl.go.jp/api/speech';
const params = new URLSearchParams({
  maximumRecords: '10',
  recordPacking: 'json',
});

const res = await fetch(`${endpoint}?${params}`);
if (!res.ok) {
  throw new Error(`取得に失敗しました: ${res.status}`);
}
const data = await res.json();

await writeFile(
  new URL('../data/diet-speeches.json', import.meta.url),
  JSON.stringify({ fetched_at: new Date().toISOString(), data }, null, 2),
);
console.log('data/diet-speeches.json を更新しました');
