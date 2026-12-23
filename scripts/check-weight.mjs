// 重さ予算チェック（structure-ops.md §2）。
// トップ初回 = index.html + styles.css + app.js + numbers.json の gzip 合計 ≤ 100KB
// 追加読み込み = その他の data/*.json 各 gzip ≤ 50KB
// _site があればビルド成果物、無ければソースで測る。
// 使い方: node scripts/check-weight.mjs [--warn]
//   --warn: 超過しても exit 0（段階B実施までCIで警告として出す用）
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { gzipSync } from 'node:zlib';

const warnOnly = process.argv.includes('--warn');
const root = existsSync('_site/index.html') ? '_site' : '.';
const gz = (p) => gzipSync(readFileSync(`${root}/${p}`), { level: 9 }).length;
const kb = (n) => (n / 1024).toFixed(1) + 'KB';

const assetFiles = readdirSync(`${root}/assets`);
const findAsset = (re) => {
  const f = assetFiles.find((x) => re.test(x));
  if (!f) throw new Error(`${root}/assets に ${re} がありません`);
  return `assets/${f}`;
};

const topParts = [
  'index.html',
  findAsset(/^styles(\.[0-9a-f]+)?\.css$/),
  findAsset(/^app(\.[0-9a-f]+)?\.js$/),
  'data/numbers.json',
];
let topTotal = 0;
for (const p of topParts) {
  const n = gz(p);
  topTotal += n;
  console.log(`  ${p}: gzip ${kb(n)}`);
}
const TOP_BUDGET = 100 * 1024;
const ADD_BUDGET = 50 * 1024;
let failed = false;
console.log(`トップ初回 gzip 合計 ${kb(topTotal)} / 予算 ${kb(TOP_BUDGET)}`);
if (topTotal > TOP_BUDGET) {
  console.log('  超過しています。予算を黙って上げず、段階B（静的生成）等の判断材料にしてください。');
  failed = true;
} else if (topTotal > TOP_BUDGET * 0.9) {
  console.log('  警告: 予算の90%を超えています。');
}
for (const f of readdirSync(`${root}/data`).filter((x) => x.endsWith('.json') && x !== 'numbers.json')) {
  const n = gz(`data/${f}`);
  console.log(`  追加 data/${f}: gzip ${kb(n)} / 予算 ${kb(ADD_BUDGET)}`);
  if (n > ADD_BUDGET) failed = true;
}
if (failed && !warnOnly) process.exit(1);
console.log(failed ? 'check-weight: 超過あり（--warn のため継続）' : 'check-weight OK');
