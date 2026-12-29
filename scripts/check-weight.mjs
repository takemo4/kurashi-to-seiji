// 重さラチェット（structure-status.md 参照）。
//
// トップ初回 = index.html + styles.css + app.js + data/numbers.json の
// gzip（level 9）合計。目標は 102,400B（100KB）だが現状は超過しているため、
// 目標超過は警告に留め、代わりに基準値（scripts/weight-baseline.json）との
// 比較で判定する。これ以上重くならないこと、軽くなったら基準値を締める
// ことを機械で守る（ラチェット）。
//   現在 > 基準値 + tolerance → 失敗（重くなった）
//   現在 < 基準値 - tolerance → 失敗（--update で基準値を下げるよう促す）
// 追加読み込み = その他の data/*.json と assets/politicians.js（遅延読み込み）。
// 各 gzip 51,200B（50KB）上限で、超過は失敗、80%到達で警告。
//
// _site がある時だけラチェット判定する（CIは build 後に実行する）。
// _site が無いソース直測りは参考表示で、トップは失敗させない。
// ただし追加読み込みの上限は、data/*.json と politicians.js がビルドで
// 変換されずそのまま複写されるため、ソース直測りでも同じ値になる。
// よって追加上限の超過はどちらでも失敗にする。
//
// 使い方:
//   node scripts/check-weight.mjs
//   node scripts/check-weight.mjs --update [--reason "..."]
//     基準値を現在の実測へ下げる（下げる方向だけ自動許可）。
//   node scripts/check-weight.mjs --update --allow-raise --reason "..."
//     基準値を上げる場合。理由は baseline に保存され、CIでも
//     PR本文に「基準値を上げる理由」があるか確認される。
// --warn（超過しても exit 0）は廃止した。目標超過は警告、
// 基準値との比較と追加上限は失敗、という判定に置き換えたため。
import { readFileSync, existsSync, readdirSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ADD_BUDGET = 50 * 1024;
const DEFAULT_TARGET = 100 * 1024;
const baselinePath = join(dirname(fileURLToPath(import.meta.url)), 'weight-baseline.json');
const inActions = process.env.GITHUB_ACTIONS === 'true';
const escAnnotation = (s) => s.replace(/%/g, '%25').replace(/\r/g, '%0D').replace(/\n/g, '%0A');
const warn = (msg) => {
  console.log(`警告: ${msg}`);
  if (inActions) console.log(`::warning::${escAnnotation(msg)}`);
};
const error = (msg) => {
  console.log(`失敗: ${msg}`);
  if (inActions) console.log(`::error::${escAnnotation(msg)}`);
};
const kb = (n) => (n / 1024).toFixed(1) + 'KB';
const bytes = (n) => `${n.toLocaleString('en-US')}B`;

// 引数
const argv = process.argv.slice(2);
let update = false;
let allowRaise = false;
let reason = null;
for (let i = 0; i < argv.length; i++) {
  const a = argv[i];
  if (a === '--update') update = true;
  else if (a === '--allow-raise') allowRaise = true;
  else if (a === '--reason') {
    if (i + 1 >= argv.length) { error('--reason の後に理由を書いてください'); process.exit(2); }
    reason = argv[++i];
  } else if (a === '--warn') {
    error('--warn は廃止しました。目標（102,400B）超過は警告、基準値との比較と追加上限の超過は失敗です');
    process.exit(2);
  } else {
    error(`知らない引数です: ${a}`);
    process.exit(2);
  }
}
if (allowRaise && !update) { error('--allow-raise は --update と一緒に使ってください'); process.exit(2); }
if (reason !== null && !update) { error('--reason は --update と一緒に使ってください'); process.exit(2); }

// 実測
const root = existsSync('_site/index.html') ? '_site' : '.';
const gz = (p) => gzipSync(readFileSync(`${root}/${p}`), { level: 9 }).length;
console.log(`Node ${process.version} / zlib ${process.versions.zlib} / root ${root} / gzip level 9`);

const assetFiles = readdirSync(`${root}/assets`);
const findAsset = (re) => {
  const f = assetFiles.find((x) => re.test(x));
  if (!f) throw new Error(`${root}/assets に ${re} がありません`);
  return `assets/${f}`;
};
// 論理名 → 実ファイル（_site ではハッシュ付き）。parts の記録は論理名で残す。
const topFiles = {
  'index.html': 'index.html',
  'assets/styles.css': findAsset(/^styles(\.[0-9a-f]+)?\.css$/),
  'assets/app.js': findAsset(/^app(\.[0-9a-f]+)?\.js$/),
  'data/numbers.json': 'data/numbers.json',
};
const parts = {};
let topTotal = 0;
for (const [logical, actual] of Object.entries(topFiles)) {
  const n = gz(actual);
  parts[logical] = n;
  topTotal += n;
  console.log(`  ${actual}: gzip ${bytes(n)}（${kb(n)}）`);
}
console.log(`トップ初回 gzip 合計 ${bytes(topTotal)}（${kb(topTotal)}）`);

// 基準値
let baseline = null;
if (existsSync(baselinePath)) {
  try {
    baseline = JSON.parse(readFileSync(baselinePath, 'utf8'));
  } catch (e) {
    error(`scripts/weight-baseline.json が読めません: ${e.message}`);
    process.exit(1);
  }
  for (const key of ['top_gzip_bytes', 'target_bytes', 'tolerance_bytes']) {
    if (!Number.isFinite(baseline[key])) {
      error(`scripts/weight-baseline.json の ${key} が数値ではありません`);
      process.exit(1);
    }
  }
} else if (!update) {
  error('scripts/weight-baseline.json がありません。node scripts/check-weight.mjs --update で作成してください');
  process.exit(1);
}
const target = baseline ? baseline.target_bytes : DEFAULT_TARGET;
const tolerance = baseline ? baseline.tolerance_bytes : 512;

let failed = false;

// --update: 基準値を現在の実測へ書き換える
if (update) {
  if (root !== '_site') {
    error('--update は _site の実測でだけ行えます。先に node scripts/build.mjs を実行してください');
    process.exit(1);
  }
  const prev = baseline ? baseline.top_gzip_bytes : null;
  if (prev !== null && topTotal > prev && !allowRaise) {
    error(`基準値を上げる更新（${bytes(prev)} → ${bytes(topTotal)}）は自動では許可しません。`
      + '本当に上げる場合は --allow-raise と --reason "理由" を付け、PR本文にも「基準値を上げる理由」を書いてください');
    process.exit(1);
  }
  if ((prev === null || topTotal > prev) && !(reason && reason.trim())) {
    error(prev === null
      ? '基準値を新規作成する場合は --reason "理由" を付けてください'
      : '基準値を上げる場合は --reason "理由" を付けてください');
    process.exit(1);
  }
  const today = new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Tokyo' });
  const next = {
    top_gzip_bytes: topTotal,
    target_bytes: target,
    tolerance_bytes: tolerance,
    measured_with: {
      node: process.version,
      zlib: process.versions.zlib,
      root,
      gzip_level: 9,
    },
    parts,
    reason: (reason && reason.trim())
      || (prev !== null && topTotal < prev
        ? `トップ初回が軽くなったため基準値を ${bytes(prev)} から ${bytes(topTotal)} へ下げた`
        : baseline.reason),
    tolerance_reason: baseline && baseline.tolerance_reason
      ? baseline.tolerance_reason
      : 'ローカルはNode 24、CIはNode 22でzlibの版が違い、同じ内容でもgzipサイズが数百バイトずれる恐れがあるため512B。帯の範囲で忍び寄っても最大512Bで頭打ちになる。Node 22で測れる環境が揃ったら256Bへ締める',
    updated_at: today,
  };
  writeFileSync(baselinePath, JSON.stringify(next, null, 2) + '\n');
  console.log(`基準値を更新しました: ${prev === null ? '新規' : bytes(prev)} → ${bytes(topTotal)}（scripts/weight-baseline.json）`);
  baseline = next;
}

// トップ判定
if (topTotal > target) {
  warn(`トップ初回 ${bytes(topTotal)} は目標 ${bytes(target)} を ${bytes(topTotal - target)} 超過しています。`
    + '目標は据え置きで、段階B（静的生成）で100KB以下へ戻して基準値を締める判断材料にしてください');
}
if (root === '_site' && baseline) {
  const base = baseline.top_gzip_bytes;
  console.log(`基準値 ${bytes(base)}（許容誤差 ±${bytes(tolerance)}）との差: ${topTotal - base >= 0 ? '+' : ''}${topTotal - base}B`);
  if (topTotal > base + tolerance) {
    error(`トップ初回が基準値より ${bytes(topTotal - base)} 重くなっています（許容誤差 ${bytes(tolerance)} 超）。`
      + '軽くするか、理由を明記して基準値を上げてください（--update --allow-raise --reason "理由"＋PR本文に「基準値を上げる理由」）');
    failed = true;
  } else if (topTotal < base - tolerance) {
    error(`軽くなりました（基準値 ${bytes(base)} → 現在 ${bytes(topTotal)}）。`
      + 'node scripts/check-weight.mjs --update で基準値を下げてください');
    failed = true;
  } else {
    console.log('  基準値の許容誤差内です');
  }
} else if (root !== '_site') {
  console.log('  _site が無いためソース直測りの参考値です（ラチェット判定はしません。判定は build 後の _site で行います）');
}

// 追加読み込み（各50KB上限、80%で警告）
const additional = [
  ...readdirSync(`${root}/data`)
    .filter((x) => x.endsWith('.json') && x !== 'numbers.json')
    .sort()
    .map((f) => `data/${f}`),
  findAsset(/^politicians(\.[0-9a-f]+)?\.js$/),
];
for (const p of additional) {
  const n = gz(p);
  console.log(`  追加 ${p}: gzip ${bytes(n)}（${kb(n)}）/ 上限 ${bytes(ADD_BUDGET)}`);
  if (n > ADD_BUDGET) {
    error(`追加読み込み ${p} が上限 ${bytes(ADD_BUDGET)} を ${bytes(n - ADD_BUDGET)} 超過しています`);
    failed = true;
  } else if (n >= ADD_BUDGET * 0.8) {
    warn(`追加読み込み ${p} が上限の80%（${bytes(ADD_BUDGET * 0.8)}）に達しています`);
  }
}

if (failed) process.exit(1);
console.log('check-weight OK');
