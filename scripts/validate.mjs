// 公開前ゲート: 出典・日付・前提が揃わない実データを公開しない。
// サンプル（is_sample: true）は出典なしを許すが、画面上でサンプルと明示することが前提。
import { readFile } from 'node:fs/promises';

const STATUSES = new Set(['決まったこと', '議論中', '未定']);
const errors = [];

function checkItem(item, kind, isSample) {
  const where = `${kind}:${item.id ?? '(idなし)'}`;
  if (!item.id) errors.push(`${where} id がありません`);
  if (kind === 'diet_topics' && !STATUSES.has(item.status)) {
    errors.push(`${where} status は ${[...STATUSES].join(' / ')} のいずれかです（現在: ${item.status}）`);
  }
  if (!isSample) {
    if (!item.source_url || !/^https:\/\//.test(item.source_url)) {
      errors.push(`${where} 実データには https の source_url が必要です`);
    }
    if (!item.source_date) errors.push(`${where} 実データには source_date が必要です`);
    if (kind === 'life_numbers' && !item.assumptions) {
      errors.push(`${where} 生活の数字には assumptions（前提条件）が必要です`);
    }
  }
}

const raw = await readFile(new URL('../data/current.json', import.meta.url), 'utf8');
let data;
try {
  data = JSON.parse(raw);
} catch (e) {
  console.error('data/current.json がJSONとして読めません:', e.message);
  process.exit(1);
}

if (typeof data.is_sample !== 'boolean') {
  errors.push('is_sample（true/false）がありません。サンプルかどうかを必ず明示してください');
}
if (!data.is_sample && !data.updated_at) {
  errors.push('実データには updated_at が必要です');
}
for (const item of data.life_numbers ?? []) checkItem(item, 'life_numbers', data.is_sample);
for (const item of data.diet_topics ?? []) checkItem(item, 'diet_topics', data.is_sample);

if (errors.length) {
  console.error('検証で止めました:\n- ' + errors.join('\n- '));
  process.exit(1);
}
console.log(`検証OK（is_sample=${data.is_sample}、生活の数字 ${data.life_numbers?.length ?? 0}件、国会テーマ ${data.diet_topics?.length ?? 0}件）`);
