// 衆議院・参議院の公式議員一覧から、事実項目だけを取得する（実データ化・段階1）。
//
// 取得するもの: 氏名・読み・院・会派（公式一覧の略称表記）・選挙区/比例区分・
//   任期満了（参議院は一覧の値、衆議院は全員共通のためメタデータに1つ）・
//   公式プロフィールへのリンク。
// 取得しないもの: 写真（両院とも無断転載不可・問い合わせが必要）、
//   プロフィール本文、公約（段階2で出典の種類を揃えてから）。
//
// 条件（research-politicians.md / docs/architecture.md）:
// - 公式APIはない。取得は週1回以下の低頻度を前提とし、自動更新
//   （update-data.yml）には組み込まない。差分はPRで人が人数・会派・
//   選挙区の変化を確認してから公開する（実在の人物の誤表示を防ぐ）。
// - 取得前に両院の robots.txt を確認し、禁止経路は取得しない。
//   同時接続はせず、リクエストの間に間隔を空ける（Crawl-delay があれば従う）。
// - 出典URL・一覧の基準日・取得日をデータに必ず残す。取得や検証に
//   失敗したら既存ファイルを上書きしない。
// - 衆議院はリンク設置時の通知と、リンク先をトップページにするよう
//   求めている（https://www.shugiin.go.jp/internet/itdb_annai.nsf/html/statics/link.html）。
//   個別プロフィールへのリンクを続けるか・通知するかは本人の判断待ち
//   （tasks.md）。リンクであることと衆議院公式であることは画面に明示する。
//
// 使い方: node scripts/fetch-politicians.mjs [--dry-run]
import { writeFile, rename, readFile, mkdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';

const DRY_RUN = process.argv.includes('--dry-run');
const ONLY = process.argv.find((a) => a.startsWith('--only='))?.slice(7) ?? null;
const UA = 'kurashi-to-seiji data updater (weekly at most; contact via site)';
const MIN_INTERVAL_MS = 2000;

// 衆議院の任期満了は議員一覧に載っていないため、全員共通の値として持つ。
// 出典は選挙管理委員会の任期満了日一覧。解散・総選挙があったらこの値と
// 出典を更新すること（基準日がこの日を過ぎたら取得を止める）。
const REPS_TERM_END = '2030-02-07';
const REPS_TERM_END_SOURCE = 'https://www.pref.kyoto.jp/senkyo/nittei.html';

const PREFECTURES = [
  [1, '北海道', '北海道'], [2, '青森県', '青森'], [3, '岩手県', '岩手'],
  [4, '宮城県', '宮城'], [5, '秋田県', '秋田'], [6, '山形県', '山形'],
  [7, '福島県', '福島'], [8, '茨城県', '茨城'], [9, '栃木県', '栃木'],
  [10, '群馬県', '群馬'], [11, '埼玉県', '埼玉'], [12, '千葉県', '千葉'],
  [13, '東京都', '東京'], [14, '神奈川県', '神奈川'], [15, '新潟県', '新潟'],
  [16, '富山県', '富山'], [17, '石川県', '石川'], [18, '福井県', '福井'],
  [19, '山梨県', '山梨'], [20, '長野県', '長野'], [21, '岐阜県', '岐阜'],
  [22, '静岡県', '静岡'], [23, '愛知県', '愛知'], [24, '三重県', '三重'],
  [25, '滋賀県', '滋賀'], [26, '京都府', '京都'], [27, '大阪府', '大阪'],
  [28, '兵庫県', '兵庫'], [29, '奈良県', '奈良'], [30, '和歌山県', '和歌山'],
  [31, '鳥取県', '鳥取'], [32, '島根県', '島根'], [33, '岡山県', '岡山'],
  [34, '広島県', '広島'], [35, '山口県', '山口'], [36, '徳島県', '徳島'],
  [37, '香川県', '香川'], [38, '愛媛県', '愛媛'], [39, '高知県', '高知'],
  [40, '福岡県', '福岡'], [41, '佐賀県', '佐賀'], [42, '長崎県', '長崎'],
  [43, '熊本県', '熊本'], [44, '大分県', '大分'], [45, '宮崎県', '宮崎'],
  [46, '鹿児島県', '鹿児島'], [47, '沖縄県', '沖縄'],
];
// 衆議院の比例ブロックと含まれる都道府県（都道府県で絞る時に使う）。
const REP_BLOCKS = {
  '北海道': [1], '東北': [2, 3, 4, 5, 6, 7], '北関東': [8, 9, 10, 11],
  '南関東': [12, 14, 19], '東京': [13], '北陸信越': [15, 16, 17, 18, 20],
  '東海': [21, 22, 23, 24], '近畿': [25, 26, 27, 28, 29, 30],
  '中国': [31, 32, 33, 34, 35], '四国': [36, 37, 38, 39],
  '九州': [40, 41, 42, 43, 44, 45, 46, 47],
};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let lastFetchAt = 0;
let crawlDelayMs = MIN_INTERVAL_MS;

// 開発時の再実行で公式サイトへ繰り返し取得しないための任意キャッシュ。
// POLITICIANS_CACHE_DIR を指定した時だけ使う（通常運用では使わない）。
const CACHE_DIR = process.env.POLITICIANS_CACHE_DIR || null;
async function fetchText(url) {
  let cachePath = null;
  if (CACHE_DIR) {
    await mkdir(CACHE_DIR, { recursive: true });
    cachePath = CACHE_DIR + '/' + createHash('sha256').update(url).digest('hex') + '.html';
    try { return await readFile(cachePath, 'utf8'); } catch { /* 無ければ取得する */ }
  }
  const wait = Math.max(0, lastFetchAt + crawlDelayMs - Date.now());
  if (wait) await sleep(wait);
  lastFetchAt = Date.now();
  const res = await fetch(url, {
    headers: { 'User-Agent': UA },
    signal: AbortSignal.timeout(30000),
  });
  if (!res.ok) throw new Error(`取得に失敗しました: HTTP ${res.status} ${url}`);
  const buf = Buffer.from(await res.arrayBuffer());
  const type = res.headers.get('content-type') || '';
  let text = buf.toString('utf8');
  if (/shift_jis|sjis/i.test(type) || text.includes('\uFFFD')) {
    text = new TextDecoder('shift_jis').decode(buf);
  }
  if (cachePath) await writeFile(cachePath, text);
  return text;
}

// robots.txt を確認し、対象パスが禁止されていたら止める。
// robots.txt が無い（404）場合は制限なしとして扱い、その旨を記録する。
const robotsNotes = [];
async function checkRobots(origin, paths) {
  let text;
  try {
    text = await fetchText(origin + '/robots.txt');
  } catch (e) {
    if (/HTTP 404/.test(e.message)) {
      robotsNotes.push(`${origin}/robots.txt は404（制限の明示なし）`);
      return;
    }
    throw e;
  }
  const groups = [];
  let current = null;
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.replace(/#.*$/, '').trim();
    if (!line) continue;
    const m = line.match(/^([^:]+):\s*(.*)$/);
    if (!m) continue;
    const key = m[1].trim().toLowerCase();
    const value = m[2].trim();
    if (key === 'user-agent') {
      if (!current || current.rules.length) { current = { agents: [], rules: [] }; groups.push(current); }
      current.agents.push(value.toLowerCase());
    } else if (current && (key === 'disallow' || key === 'allow' || key === 'crawl-delay')) {
      current.rules.push([key, value]);
    }
  }
  const applicable = groups.filter((g) =>
    g.agents.includes('*') || g.agents.some((a) => UA.toLowerCase().includes(a)));
  const disallows = [];
  for (const g of applicable) {
    for (const [key, value] of g.rules) {
      if (key === 'crawl-delay') {
        const sec = Number(value);
        if (Number.isFinite(sec) && sec > 0) {
          crawlDelayMs = Math.max(crawlDelayMs, sec * 1000);
          robotsNotes.push(`${origin} Crawl-delay: ${sec}秒に従います`);
        }
      }
      if (key === 'disallow' && value) disallows.push(value);
    }
  }
  for (const p of paths) {
    const hit = disallows.find((d) => p.startsWith(d.replace(/\*.*$/, '')));
    if (hit) throw new Error(`robots.txt が ${origin}${p} を禁止しています（Disallow: ${hit}）。取得を中止します`);
  }
  robotsNotes.push(
    `${origin}/robots.txt 確認済み（対象へのDisallowなし${disallows.length ? `、Disallow ${disallows.length}件は対象外の経路` : ''}）`);
}

const stripTags = (html) => html
  .replace(/<script[\s\S]*?<\/script>/gi, '')
  .replace(/<[^>]+>/g, ' ')
  .replace(/&nbsp;/g, ' ')
  .replace(/&amp;/g, '&')
  .replace(/&lt;/g, '<')
  .replace(/&gt;/g, '>')
  .replace(/[\s\u3000]+/g, ' ')
  .trim();

function tableRows(html) {
  const rows = [];
  for (const tr of html.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/gi)) {
    const cells = [];
    for (const td of tr[1].matchAll(/<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/gi)) {
      const href = td[1].match(/href=["']([^"']+)["']/i)?.[1] ?? null;
      cells.push({ text: stripTags(td[1]), href });
    }
    if (cells.length) rows.push(cells);
  }
  return rows;
}

const reiwaToIso = (text) => {
  const m = text.match(/令和(\d+)年(\d+)月(\d+)日/);
  if (!m) return null;
  const y = 2018 + Number(m[1]);
  return `${y}-${String(m[2]).padStart(2, '0')}-${String(m[3]).padStart(2, '0')}`;
};

const prefByShort = (short) => PREFECTURES.find((p) => p[2] === short);

function parseRepSeat(seatText) {
  const prop = seatText.match(/^（比）(.+)$/);
  if (prop) {
    const block = prop[1].trim();
    if (!REP_BLOCKS[block]) throw new Error(`未知の比例ブロックです: ${seatText}`);
    return {
      seat_type: 'proportional_block',
      seat_name: `比例代表・${block}ブロック`,
      prefecture_codes: [],
      block,
    };
  }
  const m = seatText.match(/^(.+?)(\d+)$/);
  if (!m) throw new Error(`選挙区の形が想定と違います: ${seatText}`);
  const pref = prefByShort(m[1]);
  if (!pref) throw new Error(`都道府県を特定できません: ${seatText}`);
  return {
    seat_type: 'district',
    seat_name: `${pref[1]}第${Number(m[2])}区`,
    prefecture_codes: [pref[0]],
    block: null,
  };
}

function parseCouncillorSeat(seatText) {
  if (seatText === '比例') {
    return {
      seat_type: 'proportional_national',
      seat_name: '比例代表（全国）',
      prefecture_codes: [],
      block: null,
    };
  }
  // 合区（鳥取・島根など）は複数県にまたがるため全て記録する。
  const parts = seatText.split(/[・･]/).map((s) => s.trim()).filter(Boolean);
  const prefs = parts.map((part) => {
    const pref = prefByShort(part) ?? PREFECTURES.find((p) => p[1] === part);
    if (!pref) throw new Error(`都道府県を特定できません: ${seatText}`);
    return pref;
  });
  return {
    seat_type: 'district',
    seat_name: prefs.map((p) => p[1]).join('・') + '選挙区',
    prefecture_codes: prefs.map((p) => p[0]),
    block: null,
  };
}

// --- 衆議院: 議員一覧は五十音の行ごとに分かれている ---
const REP_ENTRY = 'https://www.shugiin.go.jp/internet/itdb_annai.nsf/html/statics/syu/1giin.htm';
async function fetchRepresentatives() {
  await checkRobots('https://www.shugiin.go.jp', ['/internet/itdb_annai.nsf/html/statics/syu/']);
  const entryHtml = await fetchText(REP_ENTRY);
  const pageUrls = new Set([REP_ENTRY]);
  for (const m of entryHtml.matchAll(/href=["']([^"']*\d+giin\.htm)["']/gi)) {
    pageUrls.add(new URL(m[1], REP_ENTRY).href);
  }
  const people = [];
  let asOf = null;
  const pageNumber = (u) => Number(u.match(/(\d+)giin\.htm$/)?.[1] ?? 0);
  for (const url of [...pageUrls].sort((a, b) => pageNumber(a) - pageNumber(b))) {
    const html = url === REP_ENTRY ? entryHtml : await fetchText(url);
    asOf = asOf ?? reiwaToIso(stripTags(html).match(/令和\d+年\d+月\d+日現在/)?.[0] ?? '');
    for (const cells of tableRows(html)) {
      if (cells.length < 5 || cells[0].text === '氏名') continue;
      const name = cells[0].text.replace(/君$/, '').trim();
      if (!name || !cells[0].href) continue;
      const seat = parseRepSeat(cells[3].text);
      people.push({
        name,
        name_kana: cells[1].text,
        house: '衆議院',
        group: cells[2].text,
        ...seat,
        term_end: REPS_TERM_END,
        profile_url: new URL(cells[0].href, url).href,
      });
    }
  }
  return { people, asOf, sourceUrl: REP_ENTRY, pages: pageUrls.size };
}

// --- 参議院: 議員一覧（50音順）は会期番号を含むURLのため、
//     トップページのリンクから現在のURLを探す ---
const COUNCILLOR_TOP = 'https://www.sangiin.go.jp/';
// 一覧URLには会期番号が入る（/giin/222/giin.htm 等）ため固定しない。
// current 形式の入口が現在の会期へ転送するので、その転送先をたどる。
const COUNCILLOR_ENTRY = 'https://www.sangiin.go.jp/japanese/joho1/kousei/giin/current/giin.htm';
async function fetchCouncillors() {
  await checkRobots('https://www.sangiin.go.jp', ['/japanese/joho1/kousei/giin/']);
  const entryHtml = await fetchText(COUNCILLOR_ENTRY);
  const redirect = entryHtml.match(/location\.replace\("([^"]+)"\)/)?.[1]
    ?? entryHtml.match(/href="([^"]*\/giin\/\d+\/giin\.htm)"/i)?.[1];
  const url = redirect ? new URL(redirect, COUNCILLOR_ENTRY).href : COUNCILLOR_ENTRY;
  const html = url === COUNCILLOR_ENTRY ? entryHtml : await fetchText(url);
  const asOf = reiwaToIso(stripTags(html).match(/令和\d+年\d+月\d+日現在/)?.[0] ?? '');
  const people = [];
  for (const cells of tableRows(html)) {
    // 列: （行）/ 議員氏名 / 読み方 / 会派 / 選挙区 / 任期満了 / （正字）
    if (cells.length < 6) continue;
    const nameCell = cells.find((c) => c.href && /profile/.test(c.href));
    if (!nameCell) continue;
    const idx = cells.indexOf(nameCell);
    const seat = parseCouncillorSeat(cells[idx + 3].text);
    people.push({
      name: nameCell.text,
      name_kana: cells[idx + 1].text,
      house: '参議院',
      group: cells[idx + 2].text,
      ...seat,
      term_end: reiwaToIso(cells[idx + 4].text),
      profile_url: new URL(nameCell.href, url).href,
    });
  }
  if (people.length < 230) {
    throw new Error(`参議院の人数が少なすぎます: ${people.length}（${url}、基準日 ${asOf}）`);
  }
  return { people, asOf, sourceUrl: url, pages: 1 };
}

const reps = ONLY === 'councillors'
  ? { people: [], asOf: null, sourceUrl: REP_ENTRY, pages: 0 }
  : await fetchRepresentatives();
if (ONLY !== 'councillors') {
  console.log(`衆議院 ${reps.people.length}人（基準日 ${reps.asOf}、一覧${reps.pages}ページ）`);
}
const councillors = ONLY === 'representatives'
  ? { people: [], asOf: null, sourceUrl: COUNCILLOR_TOP, pages: 0 }
  : await fetchCouncillors();
if (ONLY !== 'representatives') {
  console.log(`参議院 ${councillors.people.length}人（基準日 ${councillors.asOf}、${councillors.sourceUrl}）`);
}
for (const note of robotsNotes) console.log('robots: ' + note);
if (ONLY) {
  const people = ONLY === 'councillors' ? councillors.people : reps.people;
  const groups = {};
  for (const p of people) groups[p.group] = (groups[p.group] ?? 0) + 1;
  console.log('会派別:', JSON.stringify(groups));
  console.log('例:', JSON.stringify(people.slice(0, 2), null, 1));
  console.log('--only のため書き込みませんでした');
  process.exit(0);
}

// 検証ゲート: 人数が定数から大きく外れる・項目が欠ける場合は公開しない。
const errors = [];
if (reps.people.length < 440 || reps.people.length > 465) {
  errors.push(`衆議院の人数が定数465から大きく外れています: ${reps.people.length}`);
}
if (councillors.people.length < 230 || councillors.people.length > 248) {
  errors.push(`参議院の人数が定数248から大きく外れています: ${councillors.people.length}`);
}
if (!reps.asOf || !councillors.asOf) errors.push('一覧の基準日が読めませんでした');
if (reps.asOf && reps.asOf > REPS_TERM_END) {
  errors.push('衆議院の任期満了日を過ぎています。REPS_TERM_END と出典を更新してください');
}
const all = [...reps.people, ...councillors.people];
const seenProfiles = new Set();
for (const p of all) {
  if (!p.name || !p.name_kana || !p.group || !p.seat_name || !p.term_end || !p.profile_url) {
    errors.push(`項目の欠落: ${JSON.stringify(p)}`);
  }
  if (seenProfiles.has(p.profile_url)) errors.push(`プロフィールURLが重複: ${p.profile_url}`);
  seenProfiles.add(p.profile_url);
}
if (errors.length) {
  console.error('検証で止めました（既存データは保持）:\n- ' + errors.join('\n- '));
  process.exit(1);
}

const fetchedAt = new Date().toISOString();
const out = {
  is_sample: false,
  note: '衆議院・参議院の公式議員一覧の事実項目のみ。写真と公約本文は載せていない（写真は両院とも無断転載不可で問い合わせが必要なため全員なし。公約は出典の種類を揃える段階2で扱う）。会派は公式一覧の略称表記で、政党名とは一致しない場合がある。人数は欠員・辞職・補欠選挙で変わるため、定数ではなく基準日時点の実数。',
  fetched_at: fetchedAt,
  houses: {
    representatives: {
      house: '衆議院',
      count: reps.people.length,
      seats_total: 465,
      source_url: reps.sourceUrl,
      source_as_of: reps.asOf,
      term_end: REPS_TERM_END,
      term_end_source_url: REPS_TERM_END_SOURCE,
      term_end_note: '任期満了日は全員共通。解散があればその前に任期が終わる。',
    },
    councillors: {
      house: '参議院',
      count: councillors.people.length,
      seats_total: 248,
      source_url: councillors.sourceUrl,
      source_as_of: councillors.asOf,
    },
  },
  count: all.length,
  people: all.map((p) => ({
    id: (p.house === '衆議院' ? 'rep-' : 'cou-') +
      p.profile_url.split('/').pop().replace(/\.[a-z]+$/i, ''),
    ...p,
  })),
};

if (DRY_RUN) {
  const groups = {};
  for (const p of all) groups[`${p.house}:${p.group}`] = (groups[`${p.house}:${p.group}`] ?? 0) + 1;
  console.log('会派別:', JSON.stringify(groups, null, 1));
  console.log('例:', JSON.stringify(out.people.slice(0, 2), null, 1));
  console.log('例（参）:', JSON.stringify(out.people.slice(-2), null, 1));
  const seatTypes = {};
  for (const p of all) seatTypes[`${p.house}:${p.seat_type}`] = (seatTypes[`${p.house}:${p.seat_type}`] ?? 0) + 1;
  console.log('区分別:', JSON.stringify(seatTypes));
  console.log('--dry-run のため書き込みませんでした');
  process.exit(0);
}

const dest = new URL('../data/politicians.json', import.meta.url);
const tmp = new URL('../data/.politicians.json.tmp', import.meta.url);
try {
  const prev = JSON.parse(await readFile(dest, 'utf8'));
  if (JSON.stringify(prev.people) === JSON.stringify(out.people)) {
    console.log('議員一覧に変更なし。既存ファイルをそのまま残します。');
    process.exit(0);
  }
} catch {
  // 既存ファイルがない・壊れている場合は通常どおり書く
}
await writeFile(tmp, JSON.stringify(out, null, 1) + '\n');
await rename(tmp, dest);
console.log(`data/politicians.json を更新しました（衆${reps.people.length}＋参${councillors.people.length}＝${all.length}人、取得 ${fetchedAt}）`);
