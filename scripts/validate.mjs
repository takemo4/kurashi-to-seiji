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

// --- 追加データ（台帳・議員・家賃）の検証 ---
// 実データ（is_sample: false）には出典URLと日付を必須にし、
// サンプルはサンプルであることの明記を必須にする。
async function checkDataFile(rel, check) {
  let parsed;
  try {
    parsed = JSON.parse(await readFile(new URL('../' + rel, import.meta.url), 'utf8'));
  } catch (e) {
    errors.push(`${rel} が読めません: ${e.message}`);
    return;
  }
  if (typeof parsed.is_sample !== 'boolean') {
    errors.push(`${rel} is_sample（true/false）がありません`);
    return;
  }
  if (!parsed.is_sample && !parsed.houses) {
    const items = parsed.items ?? parsed.people ?? [parsed];
    for (const item of items) {
      const url = item.source_url ?? parsed.source_url;
      const date = item.source_date ?? parsed.source_date;
      if (!url || !/^https:\/\//.test(url)) errors.push(`${rel} 実データには https の source_url が必要です`);
      if (!date) errors.push(`${rel} 実データには source_date が必要です`);
    }
  }
  check(parsed);
}
await checkDataFile('data/ledger.json', (d) => {
  const statuses = new Set(d.statuses ?? []);
  for (const item of d.items ?? []) {
    if (!statuses.has(item.status)) errors.push(`data/ledger.json ${item.id} status が6語の外です: ${item.status}`);
    for (const c of item.cats ?? []) {
      if (c < 1 || c > 12) errors.push(`data/ledger.json ${item.id} 分類番号が範囲外です: ${c}`);
    }
  }
});
await checkDataFile('data/politicians.json', (d) => {
  // 実データ（段階1）: 人数・出典・基準日・取得日が揃わないものは公開しない。
  if (d.is_sample) errors.push('data/politicians.json 実データ化済みのため is_sample は false です');
  if (!d.fetched_at) errors.push('data/politicians.json fetched_at（取得日）がありません');
  const people = d.people ?? [];
  if (d.count !== people.length) {
    errors.push(`data/politicians.json count ${d.count} と人数 ${people.length} が合いません`);
  }
  for (const [key, house] of [['representatives', '衆議院'], ['councillors', '参議院']]) {
    const meta = d.houses?.[key];
    if (!meta) { errors.push(`data/politicians.json houses.${key} がありません`); continue; }
    const n = people.filter((x) => x.house === house).length;
    if (meta.count !== n) errors.push(`data/politicians.json ${house} count ${meta.count} と実数 ${n} が合いません`);
    if (meta.count > meta.seats_total) errors.push(`data/politicians.json ${house} 人数が定数を超えています`);
    if (!/^https:\/\//.test(meta.source_url ?? '')) errors.push(`data/politicians.json ${house} source_url がありません`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(meta.source_as_of ?? '')) {
      errors.push(`data/politicians.json ${house} source_as_of（基準日）がありません`);
    }
  }
  const ids = new Set();
  for (const person of people) {
    const where = `data/politicians.json ${person.id ?? person.name ?? '(不明)'}`;
    if (!person.id || ids.has(person.id)) errors.push(`${where} id が無いか重複しています`);
    ids.add(person.id);
    if (!person.name || !person.name_kana || !person.group || !person.seat_name) {
      errors.push(`${where} 氏名・読み・会派・選挙区の欠落`);
    }
    if (!['衆議院', '参議院'].includes(person.house)) errors.push(`${where} house が不正です`);
    if (!['district', 'proportional_block', 'proportional_national'].includes(person.seat_type)) {
      errors.push(`${where} seat_type が不正です`);
    }
    const codes = person.prefecture_codes ?? [];
    if (codes.some((c) => c < 1 || c > 47)) errors.push(`${where} prefecture_codes が範囲外です`);
    if (person.seat_type === 'district' && !codes.length) errors.push(`${where} 選挙区選出なのに都道府県がありません`);
    if (person.seat_type !== 'district' && codes.length) errors.push(`${where} 比例代表なのに都道府県が付いています`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(person.term_end ?? '')) errors.push(`${where} term_end（任期満了）がありません`);
    const host = person.house === '衆議院' ? 'https://www.shugiin.go.jp/' : 'https://www.sangiin.go.jp/';
    if (!String(person.profile_url ?? '').startsWith(host)) {
      errors.push(`${where} profile_url が公式サイトではありません`);
    }
    if ('photo' in person || 'pledge' in person || 'pledge_summary' in person) {
      errors.push(`${where} 段階1では写真・公約を持ちません`);
    }
  }
  console.log(`議員データの検証OK（${people.length}人）`);
});
await checkDataFile('data/rent-sample.json', (d) => {
  const codes = new Set((d.values ?? []).map((v) => v.prefecture_code));
  if (codes.size !== 47) errors.push(`data/rent-sample.json 47都道府県が揃っていません（${codes.size}件）`);
  if (!d.assumptions) errors.push('data/rent-sample.json assumptions（前提条件）がありません');
});
if (errors.length) {
  console.error('検証で止めました:\n- ' + errors.join('\n- '));
  process.exit(1);
}
console.log('追加データ（台帳・議員・家賃）の検証OK');

// 数字と計算式の台帳: 全項目に出典URL・最終確認日・次回確認目安があること
{
  const ledger = JSON.parse(await readFile(new URL('../data/numbers.json', import.meta.url), 'utf8'));
  for (const e of ledger.entries ?? []) {
    if (!e.source_url || !/^https:\/\//.test(e.source_url)) errors.push(`data/numbers.json ${e.id} source_url がありません`);
    if (!e.last_checked) errors.push(`data/numbers.json ${e.id} last_checked がありません`);
    if (!e.next_check) errors.push(`data/numbers.json ${e.id} next_check がありません`);
    if (!e.formula_location) errors.push(`data/numbers.json ${e.id} formula_location がありません`);
  }
  const budget = ledger.national_budget_2026;
  if (!budget) {
    errors.push('data/numbers.json national_budget_2026 がありません');
  } else {
    const expTotal = (budget.expenditure ?? []).reduce((sum, x) => sum + x.amount_oku_yen, 0);
    if (expTotal !== budget.total_oku_yen) {
      errors.push(`国の歳出の合計 ${expTotal}億円が総額 ${budget.total_oku_yen}億円と合いません`);
    }
    const other = (budget.expenditure ?? []).find((x) => x.id === 'other');
    const otherTotal = (other?.components ?? []).reduce((sum, x) => sum + x.amount_oku_yen, 0);
    if (!other || otherTotal !== other.amount_oku_yen) {
      errors.push(`「その他」の中身の合計 ${otherTotal}億円が、その他の額と合いません`);
    }
    const revTotal = (budget.revenue ?? []).reduce((sum, x) => sum + x.amount_oku_yen, 0);
    if (Math.abs(revTotal - budget.total_oku_yen) > 1) {
      errors.push(`国の歳入の合計 ${revTotal}億円が、総額との四捨五入の差（1億円以内）を超えています`);
    }
    if (!budget.status || !(budget.unknowns ?? []).length) {
      errors.push('国の予算には status（計画か実績か）と unknowns（分かっていないこと）が必要です');
    }
  }
  if (errors.length) {
    console.error('検証で止めました:\n- ' + errors.join('\n- '));
    process.exit(1);
  }
  console.log(`数字と計算式の台帳の検証OK（${ledger.entries?.length ?? 0}件）`);
}

/* --- index.html の構造検査 ---
   IDの重複と、押しても行き先のない導線（data-go / ページ内リンク）を
   公開前に止める。実機で本人が見つける前に機械で潰すため。 */
{
  const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
  const htmlErrors = [];
  const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]);
  const seen = new Set();
  for (const id of ids) {
    if (seen.has(id)) htmlErrors.push(`id="${id}" が重複しています`);
    seen.add(id);
  }
  for (const m of html.matchAll(/\bdata-go="([a-z-]+)"/g)) {
    if (!seen.has('view-' + m[1])) {
      htmlErrors.push(`data-go="${m[1]}" の行き先 id="view-${m[1]}" がありません`);
    }
  }
  for (const m of html.matchAll(/\bhref="#([a-z-]+)"/g)) {
    if (!seen.has(m[1]) && !seen.has('view-' + m[1])) {
      htmlErrors.push(`href="#${m[1]}" の行き先がありません`);
    }
  }
  if (/box-shadow\s*:/.test(html)) htmlErrors.push('index.html に box-shadow があります（影ゼロの方針）');
  const css = await readFile(new URL('../assets/styles.css', import.meta.url), 'utf8');
  if (/box-shadow\s*:/.test(css)) htmlErrors.push('styles.css に box-shadow があります（影ゼロの方針）');
  // 特性テスト: スクロール・開閉・読み上げの行き先 id が実在すること。
  // リファクタリングで属性や id を消しても、押して初めて気づく形にしない。
  for (const attr of ['data-scroll-to', 'data-open-method', 'data-scroll-home']) {
    for (const m of html.matchAll(new RegExp('\\b' + attr + '="([^"]+)"', 'g'))) {
      if (!seen.has(m[1])) htmlErrors.push(`${attr}="${m[1]}" の行き先 id がありません`);
    }
  }
  for (const m of html.matchAll(/\baria-labelledby="([^"]+)"/g)) {
    for (const id of m[1].trim().split(/\s+/)) {
      if (!seen.has(id)) htmlErrors.push(`aria-labelledby="${id}" の行き先 id がありません`);
    }
  }
  // 特性テスト: キャッシュ回避の版番号 ?v= は機能する4箇所で一致すること。
  // 1箇所だけ古いと、古いJS/CSS/データと新しい画面が混ざって表示が壊れる。
  const appJs = await readFile(new URL('../assets/app.js', import.meta.url), 'utf8');
  const politiciansJs = await readFile(new URL('../assets/politicians.js', import.meta.url), 'utf8');
  const versions = [
    ['index.html の styles.css', [...html.matchAll(/assets\/styles\.css\?v=([0-9A-Za-z-]+)/g)]],
    ['index.html の app.js', [...html.matchAll(/assets\/app\.js\?v=([0-9A-Za-z-]+)/g)]],
    ['app.js の politicians.js 遅延読み込み', [...appJs.matchAll(/assets\/politicians\.js\?v=([0-9A-Za-z-]+)/g)]],
    ['politicians.js の party-positions.json', [...politiciansJs.matchAll(/data\/party-positions\.json\?v=([0-9A-Za-z-]+)/g)]],
  ];
  for (const [where, found] of versions) {
    if (found.length !== 1) htmlErrors.push(`版番号 ?v= が ${where} に ${found.length}件あります（1件のはず）`);
  }
  const versionValues = new Set(versions.flatMap(([, found]) => found.map((m) => m[1])));
  if (versionValues.size > 1) {
    htmlErrors.push(`版番号 ?v= が4箇所で一致していません: ${[...versionValues].join(' / ')}`);
  }
  if (htmlErrors.length) {
    console.error('index.html の構造検査で止めました:\n- ' + htmlErrors.join('\n- '));
    process.exit(1);
  }
  console.log(`index.html の構造検査OK（id ${ids.length}件、行き先の欠落なし、影なし）`);
}

/* --- 国会の1日: 要約と会議一覧の検証 ---
   要約は発言内容を含むため、出典URL・作成日・確認済みかどうかが
   揃わないものは公開しない（data/schema/diet-summaries.schema.json）。
   会議一覧は自動取得メタデータ。形が壊れていたら止める。 */
{
  const errs = [];
  try {
    const s = JSON.parse(await readFile(new URL('../data/diet-summaries.json', import.meta.url), 'utf8'));
    for (const [url, sum] of Object.entries(s.summaries ?? {})) {
      if (!/^https:\/\/kokkai\.ndl\.go\.jp\//.test(url)) errs.push(`diet-summaries キーが会議録URLではありません: ${url}`);
      if (!Array.isArray(sum.points) || !sum.points.length || sum.points.length > 5) errs.push(`diet-summaries ${url} points は1〜5件です`);
      if (!sum.created) errs.push(`diet-summaries ${url} created（作成日）がありません`);
      if (typeof sum.checked !== 'boolean') errs.push(`diet-summaries ${url} checked（照合済みか）がありません`);
      // checked の定義: 書いた担当とは別の担当が原典と照合済み（数字・固有名詞・
      // 出典・討論者の立場）。照合日と作成者表示が揃わない checked:true は公開しない。
      if (sum.checked && !sum.checked_at) errs.push(`diet-summaries ${url} checked:true なのに checked_at（照合日）がありません`);
      if (sum.checked && !sum.created_by) errs.push(`diet-summaries ${url} checked:true なのに created_by がありません`);
      if (!sum.source_url || !/^https:\/\//.test(sum.source_url)) errs.push(`diet-summaries ${url} source_url がありません`);
    }
    console.log(`国会要約の検証OK（${Object.keys(s.summaries ?? {}).length}件）`);
  } catch (e) {
    if (e.code !== 'ENOENT') errs.push(`data/diet-summaries.json が読めません: ${e.message}`);
  }
  try {
    const d = JSON.parse(await readFile(new URL('../data/diet-meetings.json', import.meta.url), 'utf8'));
    if (!Array.isArray(d.meetings)) errs.push('diet-meetings meetings が配列ではありません');
    else {
      // 蓄積マージ（fetch-diet.mjs）の不変条件: count一致、meeting_url重複なし、
      // 日付降順（同日は本会議先頭）。崩れたまま公開すると過去日が辿れなくなる。
      if (d.count !== d.meetings.length) {
        errs.push(`diet-meetings count ${d.count} と件数 ${d.meetings.length} が合いません`);
      }
      const urls = new Set();
      for (const m of d.meetings) {
        if (!m.date || !m.house || !m.meeting) errs.push(`diet-meetings 日付・院・会議名の欠落: ${JSON.stringify(m)}`);
        if (m.meeting_url) {
          if (urls.has(m.meeting_url)) errs.push(`diet-meetings meeting_url が重複しています: ${m.meeting_url}`);
          urls.add(m.meeting_url);
        }
      }
      for (let i = 1; i < d.meetings.length; i++) {
        const a = d.meetings[i - 1];
        const b = d.meetings[i];
        if (a.date < b.date) {
          errs.push(`diet-meetings 日付降順になっていません: ${a.date} の後に ${b.date}`);
        } else if (a.date === b.date && a.meeting !== '本会議' && b.meeting === '本会議') {
          errs.push(`diet-meetings 同日は本会議が先頭です: ${b.date} ${b.house} 本会議`);
        }
      }
    }
    console.log(`会議一覧の検証OK（${d.meetings?.length ?? 0}件、取得 ${d.fetched_at ?? '不明'}）`);
  } catch (e) {
    if (e.code !== 'ENOENT') errs.push(`data/diet-meetings.json が読めません: ${e.message}`);
  }
  if (errs.length) {
    console.error('国会データの検証で止めました:\n- ' + errs.join('\n- '));
    process.exit(1);
  }
}

/* --- e-Gov法令API: 直近に公布された法律の検証 ---
   メタデータのみ。出典・公布日・施行日の確定/未確定の区別が
   揃わないものは公開しない（data/schema/laws-recent.schema.json）。 */
{
  const errs = [];
  try {
    const d = JSON.parse(await readFile(new URL('../data/laws-recent.json', import.meta.url), 'utf8'));
    if (!d.source_url || !/^https:\/\//.test(d.source_url)) errs.push('laws-recent source_url がありません');
    if (!d.fetched_at) errs.push('laws-recent fetched_at がありません');
    if (!Array.isArray(d.laws)) errs.push('laws-recent laws が配列ではありません');
    else {
      if (d.count !== d.laws.length) errs.push(`laws-recent count ${d.count} と件数 ${d.laws.length} が合いません`);
      for (const law of d.laws) {
        const where = `laws-recent ${law.law_id ?? '(idなし)'}`;
        if (!law.law_id || !law.title || !law.law_num) errs.push(`${where} 法令ID・題名・法律番号の欠落`);
        if (!/^\d{4}-\d{2}-\d{2}$/.test(law.promulgation_date ?? '')) errs.push(`${where} promulgation_date が日付ではありません`);
        if (law.enforcement_date !== null && !/^\d{4}-\d{2}-\d{2}$/.test(law.enforcement_date ?? '')) errs.push(`${where} enforcement_date が日付ではありません`);
        if (typeof law.enforcement_date_confirmed !== 'boolean') errs.push(`${where} enforcement_date_confirmed がありません`);
        if (law.enforcement_comment && law.enforcement_date_confirmed) errs.push(`${where} 施行日に注記があるのに確定扱いになっています`);
        if (!/^https:\/\/laws\.e-gov\.go\.jp\/law\//.test(law.source_url ?? '')) errs.push(`${where} source_url がe-Gov原文ではありません`);
      }
    }
    console.log(`公布された法律の検証OK（${d.laws?.length ?? 0}件、取得 ${d.fetched_at ?? '不明'}）`);
  } catch (e) {
    if (e.code !== 'ENOENT') errs.push(`data/laws-recent.json が読めません: ${e.message}`);
  }
  if (errs.length) {
    console.error('法令データの検証で止めました:\n- ' + errs.join('\n- '));
    process.exit(1);
  }
}

/* --- 政党の公式政策への入口（party-positions.json）の検証 ---
   会派略称ごとに、対応政党・公式URL・出典の種類と時期・確認日・注意を
   持つ。主張の要約文は持たない（出典を揃えて照合する次段階まで）。
   出典が無い会派は url: null ＋理由（note）を必須にし、議員データの
   全会派を網羅していないもの・余分な会派があるものは公開しない。 */
{
  const errs = [];
  try {
    const d = JSON.parse(await readFile(new URL('../data/party-positions.json', import.meta.url), 'utf8'));
    const people = JSON.parse(await readFile(new URL('../data/politicians.json', import.meta.url), 'utf8')).people ?? [];
    if (d.is_sample !== false) errs.push('party-positions is_sample は false です（実データ）');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d.checked_at ?? '')) errs.push('party-positions checked_at（確認日）が日付ではありません');
    const groups = d.groups ?? {};
    const inData = new Set(people.map((x) => x.group));
    for (const g of inData) {
      if (!(g in groups)) errs.push(`party-positions 会派「${g}」がありません（全会派の網羅が必要）`);
    }
    for (const [g, e] of Object.entries(groups)) {
      const where = `party-positions 会派「${g}」`;
      if (!inData.has(g)) errs.push(`${where} 議員データに無い会派です（古い対応表の可能性）`);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(e.checked_at ?? '')) errs.push(`${where} checked_at（確認日）が日付ではありません`);
      if (!e.note) errs.push(`${where} note（揃わない理由・注意）がありません`);
      if (!e.mapping_basis) errs.push(`${where} mapping_basis（会派と政党の対応の根拠）がありません`);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(e.mapping_checked_at ?? '')) {
        errs.push(`${where} mapping_checked_at（対応の確認日）が日付ではありません`);
      }
      if (e.party !== null && !e.party) errs.push(`${where} party（対応政党名か null）がありません`);
      for (const key of ['summary', 'pledge_summary', 'claims']) {
        if (key in e) errs.push(`${where} ${key} は持たない方針です（要約は照合体制で次段階）`);
      }
      const urls = e.url === null ? [] : [{ label: e.url_label, url: e.url }, ...(e.extra_urls ?? [])];
      if (e.url === null) {
        if (e.source_kind !== null || e.source_period !== null) {
          errs.push(`${where} url が null なのに出典の種類・時期があります`);
        }
        // リンクが無い理由の種類: 所属政党なし / 政党公約の出典なし / 特定できていない
        if (!['no_party', 'no_party_source', 'not_identified'].includes(e.no_url_kind)) {
          errs.push(`${where} no_url_kind（リンクが無い理由の種類）が不正です: ${e.no_url_kind}`);
        }
      } else {
        if (e.no_url_kind) errs.push(`${where} URLがあるのに no_url_kind があります`);
        if (!e.party) errs.push(`${where} URLがあるのに対応政党名がありません`);
        if (!e.source_kind) errs.push(`${where} source_kind（出典の種類）がありません`);
        if (!e.source_period) errs.push(`${where} source_period（出典の時期）がありません`);
        for (const l of urls) {
          if (!l.label) errs.push(`${where} リンクの表示名がありません`);
          let ok = false;
          try { ok = new URL(l.url).protocol === 'https:'; } catch { ok = false; }
          if (!ok) errs.push(`${where} URLが https の形式ではありません: ${l.url}`);
        }
      }
    }
    console.log(`政党公式政策への入口の検証OK（${Object.keys(groups).length}会派、確認日 ${d.checked_at}）`);
  } catch (e) {
    errs.push(`data/party-positions.json が読めません: ${e.message}`);
  }
  if (errs.length) {
    console.error('政党公式政策への入口の検証で止めました:\n- ' + errs.join('\n- '));
    process.exit(1);
  }
}

/* --- JSの構文検査 ---
   遅延読み込みの politicians.js も含め、構文エラーで公開しない。 */
{
  const { Script } = await import('node:vm');
  for (const rel of ['assets/app.js', 'assets/politicians.js']) {
    try {
      new Script(await readFile(new URL('../' + rel, import.meta.url), 'utf8'), { filename: rel });
    } catch (e) {
      console.error(`検証で止めました: ${rel} の構文エラー: ${e.message}`);
      process.exit(1);
    }
  }
  console.log('JS構文の検証OK（app.js・politicians.js）');
}


/* --- 契約ロック（2026-12-31） ---
   見た目の改善で裏側の約束が静かに壊れないよう固定する。
   - localStorage キー: コメント kurashi-comments-v1:<pageId>、
     トピック箱 kurashi-topicbox-v1。変えると利用者の端末に
     保存されたコメント・提案が読めなくなる。
   - URLハッシュ: 既存の画面名（#tax 等）、#topic/<id>、
     #category/<1-12>、旧 #diet→台帳。変えると共有・ブックマーク
     されたリンクが切れる。追加はよいが、既存の削除・改名は止める。
   意図して変える時は、移行処理（旧キー・旧ハッシュの読み替え）を
   入れた上で、ここの期待値も同じPRで更新すること。 */
{
  const errs = [];
  const app = await readFile(new URL('../assets/app.js', import.meta.url), 'utf8');
  const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');

  if (!app.includes("const COMMENT_PREFIX = 'kurashi-comments-v1:';")) {
    errs.push('契約ロック: COMMENT_PREFIX（kurashi-comments-v1:）が変わっています');
  }
  if (!app.includes("const TOPICBOX_KEY = 'kurashi-topicbox-v1';")) {
    errs.push('契約ロック: TOPICBOX_KEY（kurashi-topicbox-v1）が変わっています');
  }
  for (const m of app.matchAll(/localStorage\.(?:getItem|setItem|removeItem)\(([^,)]+)/g)) {
    if (!/^(COMMENT_PREFIX|TOPICBOX_KEY)\b/.test(m[1].trim())) {
      errs.push(`契約ロック: localStorage に定数以外のキーを使っています: ${m[1].trim()}`);
    }
  }
  for (const field of ['createdAt', 'pending', 'opinions', 'corrections', 'account', 'loggedIn', 'myTopics']) {
    if (!app.includes(field)) errs.push(`契約ロック: 保存形のフィールド ${field} が見当たりません`);
  }
  const commentIds = new Set([...html.matchAll(/data-comments="([^"]+)"/g)].map((m) => m[1]));
  for (const id of ['categories', 'guide-voting', 'health', 'housing', 'ledger',
    'participate', 'politicians', 'publictopics', 'tax']) {
    if (!commentIds.has(id)) errs.push(`契約ロック: コメント欄 data-comments="${id}" が消えています`);
  }
  if (!app.includes("'category-' + (index + 1)")) {
    errs.push('契約ロック: 分類コメントの pageId（category-<番号>）が変わっています');
  }
  const viewsMatch = app.match(/const VIEWS = \[([^\]]+)\]/);
  const views = new Set(viewsMatch ? [...viewsMatch[1].matchAll(/'([^']+)'/g)].map((m) => m[1]) : []);
  for (const v of ['home', 'tax', 'housing', 'health', 'ledger', 'dietday', 'publictopics',
    'topic', 'categories', 'category', 'politicians', 'voting', 'records', 'participate', 'topicbox']) {
    if (!views.has(v)) errs.push(`契約ロック: 画面 #${v} が VIEWS から消えています`);
  }
  if (!app.includes("if (name === 'diet') return { name: 'ledger'")) {
    errs.push('契約ロック: 旧ハッシュ #diet→台帳 の読み替えが消えています');
  }
  for (const id of ['topic-medical', 'topic-child', 'topic-payroll', 'topic-peace', 'topic-seats']) {
    if (!app.includes(`'${id}':`)) errs.push(`契約ロック: トピックID ${id}（#topic/${id}）が消えています`);
  }
  if (errs.length) {
    console.error('契約ロックで止めました:\n- ' + errs.join('\n- '));
    process.exit(1);
  }
  console.log('契約ロック検証OK（localStorageキー2種・画面ハッシュ15件＋旧#diet・トピックID5件）');
}
/* --- 特性テスト（2026-12-31、JSリファクタリング第2弾の前提） ---
   renderTopicbox 分割・buildRelBranches 分割・fetchJson 統合の前に、
   今の表示・挙動の約束を固定する。ここが守るのは「今そうなっている」
   ことで、正しさの主張ではない。意図して文言・枝・挙動を変える時は、
   期待値も同じPRで更新すること（無言で変わるのを止めるのが目的）。 */
{
  const errs = [];
  const app = await readFile(new URL('../assets/app.js', import.meta.url), 'utf8');
  const pol = await readFile(new URL('../assets/politicians.js', import.meta.url), 'utf8');
  const has = (src, needle, label) => {
    if (!src.includes(needle)) errs.push(`特性テスト: ${label} が見当たりません（${needle.slice(0, 40)}…）`);
  };
  const order = (src, needles, label) => {
    let at = -1;
    for (const n of needles) {
      const i = src.indexOf(n, at + 1);
      if (i < 0) { errs.push(`特性テスト: ${label} の順序が崩れています（${n.slice(0, 30)}…）`); return; }
      at = i;
    }
  };
  const count = (src, needle) => src.split(needle).length - 1;

  // トピック箱: 立場リストの順序と既定選択（分からない）
  has(app, "const TOPICBOX_STANCES = ['賛成', '反対', '分からない', '知りたい'];", '立場リスト');
  if (count(app, "=== '分からない' ? ' checked'") < 2) {
    errs.push('特性テスト: 立場の既定選択（分からない）が2フォーム分ありません');
  }
  // トピック箱: 状態別文言と優先順（取り下げ > 解決 > 議論中）
  has(app, '<h4>審査待ち（この端末に保存）</h4>', '審査待ち見出し');
  has(app, '審査待ち　受付番号 ', '受付番号の表示');
  order(app, ['取り下げ済み（表示名は伏せています）',
    '解決した（提案者が「知りたいことが分かった」と表示。議論は7日間続けられ、その後は新しい投稿だけ止まります）',
    ": '議論中')"], 'トピック状態文言');
  has(app, '本文は公開していません。理由は下のとおりです。', '不承認の本文を伏せる表示');
  // トピック箱: 投稿件数の数え方（サンプル＋この端末）と世論調査でない旨
  has(app, 'const all = t.opinions.concat(mine);', '投稿件数の合算');
  has(app, "all.filter((o) => o.stance === s).length + '件'", '立場別件数');
  has(app, '投稿件数（サンプル＋この端末）: ', '投稿件数の見出し');
  has(app, '。世論調査ではありません。', '世論調査ではない旨');
  // トピック箱: アカウント要否の出し分け（見るだけなら不要）
  if (count(app, '議論に投稿するにはアカウントが必要です。見るだけなら不要です。') < 2) {
    errs.push('特性テスト: アカウント要否の案内が2か所分ありません');
  }
  has(app, '(user && !t.withdrawn', '取り下げ済みでは投稿フォームを出さない条件');
  has(app, 'novalidate hidden>', '未ログイン時に投稿フォームを隠す形');
  has(app, 'トピックの提案にはアカウントが必要です。', '提案時のアカウント必須');
  // トピック箱: 上限（問い80字・本文300字・提案1日1件）
  has(app, 'question: question.slice(0, 80)', '問いの80字上限');
  has(app, 'if (todays >= 1)', '提案1日1件の判定');
  has(app, '提案は1日1件までです。', '提案1日1件の案内');
  if (count(app, '.slice(0, 300)') < 5) {
    errs.push('特性テスト: 本文300字上限の適用箇所が減っています');
  }
  // トピック箱: 利用者入力のエスケープ位置（分割で外れないこと）
  for (const n of ['esc(p.question)', 'esc(t.question)', 'esc(o.body)', 'esc(o.stance)']) {
    has(app, n, `エスケープ ${n}`);
  }

  // 関係図: 枝の種類と順序（地域の枝 → 会派の枝 → もう一方の院）
  order(pol, ["key: 'seat'", "key: 'prefecture'", "key: 'block'", "key: 'region-none'",
    "key: 'group-none'", "key: 'group'", "key: 'other-house'", "key: 'other-house-none'"],
    '関係図の枝');
  for (const n of ['同じ選挙区の議員', 'の選挙区の議員', '同じ比例ブロックの議員',
    '同じ地域の議員', '同じ会派の議員', 'で同じ略称の会派の議員',
    'もう一方の院で同じ略称の会派の議員']) {
    has(pol, n, `関係図の枝ラベル「${n}」`);
  }
  // 関係図: 枝が無い時の理由文（無言で消さない）
  has(pol, '衆議院の小選挙区は1つの選挙区から1人だけが選ばれるため、同じ選挙区の現職議員はいません。', '同じ選挙区0人の理由');
  has(pol, '参議院の比例代表は全国単位で、特定の都道府県の選挙区ではありません。', '全国比例に地域の枝が無い理由');
  has(pol, 'の議員同士が集まっているわけではありません。', '無所属同士を結ばない理由');
  has(pol, '同じ略称でも、同じ政党とは限らず、この一覧だけでは分かりません。', '同じ略称でも同じ政党とは限らない旨');
  has(pol, '会派は国会の中で一緒に活動する議員の集まりで、政党とは一致しない場合があります。', '会派と政党の違い');
  has(pol, "const UNAFFILIATED_GROUPS = ['無', '無所属'];", '無所属の判定リスト');
  if (count(pol, 'people: null') < 3) {
    errs.push('特性テスト: 理由つきで枝を出さない形（people: null）が減っています');
  }
  // 関係図: 枝の絞り込み条件（本人除外・同院同会派・他院同略称）
  has(pol, 'const others = PEOPLE.filter((x) => x.id !== p.id);', '本人の除外');
  has(pol, 'x.house === p.house && x.group === p.group', '同じ会派の条件');
  has(pol, 'x.house === otherHouse && x.group === p.group', 'もう一方の院の条件');
  has(pol, "x.seat_type === 'proportional_block' && x.block === p.block", '同じ比例ブロックの条件');
  has(pol, 'const REL_PAGE_SIZE = 20;', '枝の一覧の表示件数');

  // fetchJson 2か所: タイムアウトの違いと失敗の扱い（統合で潰さない）
  has(app, 'AbortSignal.timeout(2500)', 'app.js fetchJson のタイムアウト');
  has(pol, 'AbortSignal.timeout(8000)', 'politicians.js fetchJson のタイムアウト');
  if (count(app, 'if (!res.ok) throw new Error(String(res.status));') < 1 ||
      count(pol, 'if (!res.ok) throw new Error(String(res.status));') < 1) {
    errs.push('特性テスト: fetchJson のHTTPエラー判定がどちらかで消えています');
  }
  // app.js: 取得元の順序（API→JSON→内蔵サンプル）と数字だけ失敗を許す形
  order(app, ["apiBase + '/api/v1/ledger'", "{ ledger: 'data/ledger.json'"], 'データ取得元の順序');
  has(app, 'fetchJson(src.numbers).catch(() => null)', '数字の取得失敗を許す形');
  has(app, '全部だめなら内蔵サンプルのまま', '取得失敗時のフォールバック');
  // politicians.js: 政党入口の失敗で一覧を止めない／一覧失敗時の案内
  has(pol, 'await Promise.allSettled([', '議員一覧と政党入口の並行取得');
  has(pol, 'partyPositionsFailed = true;', '政党入口の失敗記録');
  has(pol, '公式の議員一覧を読み込めませんでした。', '議員一覧の取得失敗案内');
  has(pol, '一覧を表示できていません。議員がいないという意味ではありません。', '一覧失敗を不在と誤解させない旨');
  has(pol, '読み込めていないことは、主張がないという意味ではありません。', '政党入口失敗を主張なしと誤解させない旨');

  if (errs.length) {
    console.error('特性テストで止めました:\n- ' + errs.join('\n- '));
    process.exit(1);
  }
  console.log('特性テスト検証OK（トピック箱の状態・立場・件数・アカウント出し分け／関係図の枝8種と理由文／fetchJson2か所の失敗時表示）');
}
