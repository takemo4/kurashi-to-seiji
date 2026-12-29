/* 政治家ページを開いた時だけ読み込む（トップ初回を重くしないため）。
   app.js の共通部品（$・esc・fmtDate・chipGroup・タイル地図）を使う。 */
/* --- 政治家一覧（実データ） ---
   衆議院・参議院の公式議員一覧の事実項目に加え、議員詳細では全員同じ
   節構成で、所属会派の政党の公式政策への入口（data/party-positions.json、
   主張の要約は載せない）、国会会議録の探し方、賛否をまだ出していない
   理由、分からないことを出す。写真なし（両院とも無断転載不可）。
   データはどちらもこのページを開いた時だけ読み込む（トップを重くしない）。 */
/* 衆議院の比例ブロックと含まれる都道府県（取得スクリプトと同じ表）。 */
const REP_BLOCK_PREFS = {
  '北海道': [1], '東北': [2, 3, 4, 5, 6, 7], '北関東': [8, 9, 10, 11],
  '南関東': [12, 14, 19], '東京': [13], '北陸信越': [15, 16, 17, 18, 20],
  '東海': [21, 22, 23, 24], '近畿': [25, 26, 27, 28, 29, 30],
  '中国': [31, 32, 33, 34, 35], '四国': [36, 37, 38, 39],
  '九州': [40, 41, 42, 43, 44, 45, 46, 47],
};
const peopleFilter = {
  query: '', house: 'すべて', group: 'すべて',
  prefectureCode: 'all', includeProportional: false,
};
const PEOPLE_PAGE_SIZE = 60;
let peopleShownLimit = PEOPLE_PAGE_SIZE;
let peopleLoaded = false;
let peopleLoading = false;
let partyPositions = null; // data/party-positions.json（会派略称→政党公式政策への入口）
let partyPositionsFailed = false;

function personMatchesPrefecture(p) {
  if (peopleFilter.prefectureCode === 'all') return true;
  const code = Number(peopleFilter.prefectureCode);
  if ((p.prefecture_codes || []).includes(code)) return true;
  if (!peopleFilter.includeProportional) return false;
  if (p.seat_type === 'proportional_national') return true;
  if (p.seat_type === 'proportional_block') {
    return (REP_BLOCK_PREFS[p.block] || []).includes(code);
  }
  return false;
}
function filteredPeople() {
  return PEOPLE.filter((p) =>
    (peopleFilter.house === 'すべて' || p.house === peopleFilter.house) &&
    (peopleFilter.group === 'すべて' || p.group === peopleFilter.group) &&
    personMatchesPrefecture(p) &&
    matchesSearch([p.name, p.name_kana, p.seat_name, p.group, p.house].join(' '),
      peopleFilter.query));
}
function renderPeople() {
  const list = filteredPeople();
  const shown = list.slice(0, peopleShownLimit);
  $('peopleCount').textContent = PEOPLE.length
    ? '条件に合う議員 ' + list.length + '人' +
      (list.length > shown.length ? 'のうち、まず' + shown.length + '人を表示しています。' : 'を表示しています。') +
      '並びは読みの五十音順です。'
    : '';
  $('peopleMore').hidden = list.length <= shown.length;
  if (!PEOPLE.length) {
    $('personList').innerHTML = '';
    return;
  }
  if (!list.length) {
    $('personList').innerHTML = '<p class="note">この条件の議員は見つかりませんでした。条件を減らすか、読み方（ひらがな）で探してみてください。' +
      '　<button type="button" class="inline-link" data-people-reset="1">条件をすべて戻す</button></p>';
    return;
  }
  $('personList').innerHTML = shown.map((p) =>
    '<button type="button" class="person" data-person="' + esc(p.id) + '">' +
    '<span class="who"><b>' + esc(p.name) + '</b><br>' +
     '<span class="party">' + esc(p.name_kana) + '<br>' + esc(p.house) + '・' + esc(p.seat_name) + '</span></span>' +
    '<span>' + esc(p.group) + '</span>' +
    '<span class="person-open" aria-hidden="true">↓</span></button>'
  ).join('');
}
function applyPeopleFilter() {
  peopleShownLimit = PEOPLE_PAGE_SIZE;
  renderPeople();
  const note = $('prefSelectedNote');
  if (peopleFilter.prefectureCode === 'all') {
    note.textContent = 'すべての都道府県を表示しています。';
  } else {
    const pref = prefByCode(peopleFilter.prefectureCode);
    note.textContent = pref.name + 'の選挙区の議員を表示しています' +
      (peopleFilter.includeProportional
        ? '（比例代表も含む：衆議院は' + pref.name + 'を含むブロック、参議院は全国）。'
        : '（比例代表は含みません）。');
  }
}
/* 0件の時の戻し口。条件と画面の表示（入力欄・チップ・選択・地図）を
   すべて初期に戻し、フォーカスは検索欄へ移す。 */
function resetPeopleFilter() {
  peopleFilter.query = '';
  $('peopleSearch').value = '';
  peopleFilter.house = 'すべて';
  document.querySelectorAll('#houseChips .chip').forEach((c) =>
    c.setAttribute('aria-pressed', String(c.textContent === 'すべて')));
  peopleFilter.group = 'すべて';
  $('groupSelect').value = 'すべて';
  peopleFilter.includeProportional = false;
  $('propToggle').setAttribute('aria-pressed', 'false');
  selectPrefecture('all');
  $('peopleSearch').focus();
}
function selectPrefecture(code) {
  peopleFilter.prefectureCode = code === 'all' ? 'all' : Number(code);
  markTileSelected('prefMap', peopleFilter.prefectureCode === 'all' ? -1 : peopleFilter.prefectureCode);
  $('prefSelect').value = String(peopleFilter.prefectureCode);
  applyPeopleFilter();
}
function renderPeopleMeta() {
  const meta = $('peopleMeta');
  if (!PEOPLE_META) return;
  const reps = PEOPLE_META.houses.representatives;
  const cous = PEOPLE_META.houses.councillors;
  const fetched = PEOPLE_META.fetched_at
    ? fmtDate(new Date(PEOPLE_META.fetched_at).toLocaleDateString('sv-SE', { timeZone: 'Asia/Tokyo' })) : '';
  meta.innerHTML =
    '衆議院' + reps.count + '人（定数' + reps.seats_total + '人、欠員' + (reps.seats_total - reps.count) + '人）と' +
    '参議院' + cous.count + '人（定数' + cous.seats_total + '人、欠員' + (cous.seats_total - cous.count) + '人）、' +
    '合わせて' + PEOPLE_META.count + '人です。' +
    '出典：<a href="' + esc(reps.source_url) + '" target="_blank" rel="noopener">衆議院「議員一覧」（公式）↗</a>' +
    '（' + fmtDate(reps.source_as_of) + '現在）／' +
    '<a href="' + esc(cous.source_url) + '" target="_blank" rel="noopener">参議院「議員一覧（50音順）」（公式）↗</a>' +
    '（' + fmtDate(cous.source_as_of) + '現在）。取得日は' + fetched + 'です。' +
    '基準日より後の辞職・補欠選挙・会派の異動は、次回の取得まで反映されません。';
}
function fillGroupSelect() {
  const counts = new Map();
  for (const p of PEOPLE) counts.set(p.group, (counts.get(p.group) || 0) + 1);
  const groups = [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'ja'));
  $('groupSelect').innerHTML = '<option value="すべて">すべての会派（' + PEOPLE.length + '人）</option>' +
    groups.map(([g, n]) => '<option value="' + esc(g) + '">' + esc(g) + '（' + n + '人）</option>').join('');
  $('groupSelect').value = peopleFilter.group;
}
async function fetchJson(url) {
  const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
  if (!res.ok) throw new Error(String(res.status));
  return res.json();
}
async function loadPoliticiansData() {
  if (peopleLoaded || peopleLoading) return;
  peopleLoading = true;
  try {
    // 議員一覧と政党公式政策への入口は、政治家ページを開いた時だけ読む。
    // 入口の読み込みに失敗しても一覧は出し、詳細で失敗したことを書く。
    const [peopleResult, partyResult] = await Promise.allSettled([
      fetchJson('data/politicians.json'),
      fetchJson('data/party-positions.json?v=20261229-2'),
    ]);
    if (partyResult.status === 'fulfilled' && partyResult.value && partyResult.value.groups) {
      partyPositions = partyResult.value;
    } else {
      partyPositionsFailed = true;
    }
    if (peopleResult.status !== 'fulfilled') throw peopleResult.reason;
    const data = peopleResult.value;
    if (!Array.isArray(data.people) || data.is_sample) throw new Error('shape');
    PEOPLE = [...data.people].sort((a, b) =>
      a.name_kana.localeCompare(b.name_kana, 'ja') || a.house.localeCompare(b.house, 'ja'));
    PEOPLE_META = data;
    peopleLoaded = true;
    renderPeopleMeta();
    fillGroupSelect();
    applyPeopleFilter();
  } catch (e) {
    $('peopleMeta').innerHTML =
      '公式の議員一覧を読み込めませんでした。通信を確認して開き直すか、' +
      '<a href="https://www.shugiin.go.jp/" target="_blank" rel="noopener">衆議院（公式）↗</a>と' +
      '<a href="https://www.sangiin.go.jp/" target="_blank" rel="noopener">参議院（公式）↗</a>の議員一覧を直接見てください。';
    $('personList').innerHTML = '<p class="note">一覧を表示できていません。議員がいないという意味ではありません。</p>';
  } finally {
    peopleLoading = false;
  }
}
/* --- 同じ会派・同じ地域の議員（関係図・第1段階） ---
   「仲良し図」ではなく、人物がどの集団・地域にいるかを示す。
   線は個人ではなく集合（枝）へ引き、枝を開くと五十音順の一覧が出る。
   同じ会派は最大314人いるため、人を点で全部描く図は作らない。
   根拠は枝ごとに定義と基準日を書き、線の太さ・距離で近さを表さない。
   委員会・政府役職・共同提出・選挙の相手は、公式名簿・記録を全員分
   そろえてから足す（第2段階）。賛否一致率・親子・秘書経歴・派閥や
   仲良しの噂は、事実で裏が取れない／計算指標になるため載せない
   （理由は docs/architecture.md と tasks.md）。 */
/* 関係節のCSSはトップ初回を重くしないため、遅延読み込みされる
   このファイルから入れる。影・枠線・カード・丸囲い・ピルなし、
   朱色は押せる文字（開く／閉じる・矢印・導線）だけ。
   線の太さは全枝同じで、近さを表さない。枝の行全体が押せて高さ48px以上。 */
const relStyle = document.createElement('style');
relStyle.textContent = `
#personDetail{scroll-margin-top:84px}
#peopleCount{scroll-margin-top:84px}
.rel-back{min-height:48px}
.rel-center{display:flex;align-items:center;gap:10px;margin:0 0 4px;overflow-wrap:anywhere}
.rel-dot{flex:none;width:10px;height:10px;border-radius:50%;background:var(--ink)}
.rel-branches{border-left:2px solid #a89c92;margin:0 0 12px 4px;padding-left:18px}
.rel-branch{position:relative;border-top:1px solid var(--line);padding:0 0 10px}
.rel-branch::before{content:"";position:absolute;left:-18px;top:24px;width:14px;border-top:2px solid #a89c92}
.rel-summary{
  display:flex;justify-content:space-between;align-items:center;gap:12px;
  width:100%;min-height:48px;padding:8px 0;background:none;border:0;
  text-align:left;font-weight:800;
}
.rel-label{min-width:0;overflow-wrap:anywhere}
.rel-count{white-space:nowrap}
.rel-static-label{
  display:flex;align-items:center;min-height:48px;margin:0;font-weight:800;
  overflow-wrap:anywhere;
}
.rel-toggle{flex:none;color:var(--accent-deep);font-weight:800;font-size:14px}
.rel-summary .rel-toggle-close{display:none}
.rel-summary[aria-expanded="true"] .rel-toggle-open{display:none}
.rel-summary[aria-expanded="true"] .rel-toggle-close{display:inline}
.rel-basis{margin:0 0 8px}
.rel-search-label{display:block;font-weight:700;font-size:14px;margin:6px 0 4px}
.rel-search{
  font:inherit;width:100%;padding:12px;min-height:48px;margin:6px 0 8px;
  border:0;border-bottom:2px solid #a89c92;background:#fff;color:var(--ink);
  border-radius:0;box-sizing:border-box;
}
.rel-search:focus{border-bottom-color:var(--accent)}
.rel-person{
  display:flex;justify-content:space-between;align-items:center;gap:12px;
  width:100%;min-height:48px;padding:8px 0;background:none;border:0;
  border-top:1px solid var(--line);text-align:left;
}
.rel-person-main{min-width:0;overflow-wrap:anywhere;line-height:1.5}
.rel-kana,.rel-person-meta{color:var(--muted);font-size:14px}
.rel-arrow{flex:none;color:var(--accent-deep);font-weight:800}
.rel-person:hover b{text-decoration:underline;text-underline-offset:4px}
.rel-more,.rel-listlink{min-height:48px;text-align:left}
.rel-pref-links{display:flex;flex-wrap:wrap;gap:0 18px}
.rel-pref-link{min-height:48px;text-align:left}
`;
document.head.appendChild(relStyle);

const REL_PAGE_SIZE = 20;
let currentPersonId = null;
let relHistory = []; // 関係の枝から辿った時の「前の議員に戻る」用（議員idの積み重ね）
let relBranches = new Map(); // 枝キー -> { people, shown, query, links }
const UNAFFILIATED_GROUPS = ['無', '無所属'];

function houseMetaOf(house) {
  return house === '衆議院'
    ? PEOPLE_META.houses.representatives : PEOPLE_META.houses.councillors;
}
function relDatesText(houses) {
  return houses.map((h) => h + 'は' + fmtDate(houseMetaOf(h).source_as_of) + '現在').join('、') +
    'の公式議員一覧によります。';
}
function buildRelBranches(p) {
  const others = PEOPLE.filter((x) => x.id !== p.id);
  const branches = [];
  if (p.seat_type === 'district') {
    const sameSeat = others.filter((x) =>
      x.seat_type === 'district' && x.seat_name === p.seat_name);
    branches.push({
      key: 'seat', label: '同じ選挙区の議員', people: sameSeat,
      basis: '選挙区名が「' + p.seat_name + '」と同じ議員です。' + relDatesText([p.house]),
      zeroReason: p.house === '衆議院'
        ? '衆議院の小選挙区は1つの選挙区から1人だけが選ばれるため、同じ選挙区の現職議員はいません。' +
          '同じ選挙区で競った相手は、落選した人が現在の議員一覧にいないため、ここには出ていません。'
        : 'この選挙区の現職議員は、公式一覧では本人だけです。',
      links: sameSeat.length ? [{
        label: '政治家一覧でこの選挙区の議員を全員見る（本人も含む）→',
        filter: { query: p.seat_name },
      }] : [],
    });
    const codes = p.prefecture_codes || [];
    const prefNames = codes.map((c) => prefByCode(c).name);
    branches.push({
      key: 'prefecture', label: prefNames.join('・') + 'の選挙区の議員',
      people: others.filter((x) => x.seat_type === 'district' &&
        (x.prefecture_codes || []).some((c) => codes.includes(c))),
      basis: prefNames.join('・') + 'の選挙区から選ばれた衆議院・参議院の議員です。' +
        '比例代表は含みません。' + relDatesText(['衆議院', '参議院']),
      links: codes.map((c) => ({
        label: '政治家一覧で' + prefByCode(c).name + 'の選挙区の議員を見る' +
          (codes.length > 1 ? '' : '（本人も含む）') + '→',
        filter: { prefectureCode: c },
      })),
    });
  } else if (p.seat_type === 'proportional_block') {
    branches.push({
      key: 'block', label: '同じ比例ブロックの議員',
      people: others.filter((x) =>
        x.seat_type === 'proportional_block' && x.block === p.block),
      basis: '衆議院の比例代表・' + p.block + 'ブロックから選ばれた議員です。' +
        relDatesText(['衆議院']),
      blockPrefs: REP_BLOCK_PREFS[p.block] || [],
      links: [{
        label: '政治家一覧でこのブロックの議員を全員見る（本人も含む）→',
        filter: { query: p.block + 'ブロック' },
      }],
    });
  } else {
    // 参議院の全国比例は、地域の枝を作らず理由を書く。
    branches.push({
      key: 'region-none', label: '同じ地域の議員', people: null,
      reason: '参議院の比例代表は全国単位で、特定の都道府県の選挙区ではありません。' +
        'そのため、同じ地域の議員という枝はありません。' +
        '全国の比例代表の議員を「同じ地域」とは呼びません。',
    });
  }
  if (UNAFFILIATED_GROUPS.includes(p.group)) {
    // 無所属同士を線で結ぶと、事実でない関係を捏造することになる。
    branches.push({
      key: 'group-none', label: '同じ会派の議員', people: null,
      reason: '公式一覧の会派が「' + p.group + '」で、会派に属していないため、' +
        '同じ会派の議員はいません。「' + p.group + '」の議員同士が集まっているわけではありません。',
    });
  } else {
    const otherHouse = p.house === '衆議院' ? '参議院' : '衆議院';
    branches.push({
      key: 'group', label: '同じ会派の議員',
      people: others.filter((x) => x.house === p.house && x.group === p.group),
      basis: p.house + 'の公式議員一覧で、会派の略称が「' + p.group + '」と同じ議員です（' +
        fmtDate(houseMetaOf(p.house).source_as_of) + '現在）。' +
        '会派は国会の中で一緒に活動する議員の集まりで、政党とは一致しない場合があります。',
      links: [{
        label: '政治家一覧で' + p.house + '・会派「' + p.group + '」の議員を全員見る（本人も含む）→',
        filter: { house: p.house, group: p.group },
      }],
    });
    const otherHousePeople = others.filter((x) =>
      x.house === otherHouse && x.group === p.group);
    if (otherHousePeople.length) {
      branches.push({
        key: 'other-house', label: otherHouse + 'で同じ略称の会派の議員',
        people: otherHousePeople,
        basis: '会派は院ごとに分かれています。' + otherHouse + 'で略称が「' + p.group +
          '」と同じ会派の議員です。同じ略称でも、同じ政党とは限らず、この一覧だけでは分かりません。' +
          relDatesText([otherHouse]),
        links: [{
          label: '政治家一覧で' + otherHouse + '・会派「' + p.group + '」の議員を全員見る→',
          filter: { house: otherHouse, group: p.group },
        }],
      });
    } else {
      branches.push({
        key: 'other-house-none', label: 'もう一方の院で同じ略称の会派の議員', people: null,
        reason: otherHouse + 'に、略称が「' + p.group + '」と同じ会派はありません。' +
          '略称が違う会派が同じ政党に対応する場合もありますが、この一覧だけでは分かりません。',
      });
    }
  }
  return branches;
}
function relFilteredPeople(branch) {
  if (!branch.query) return branch.people;
  return branch.people.filter((x) =>
    matchesSearch(x.name + ' ' + x.name_kana, branch.query));
}
function relListHtml(branch) {
  const filtered = relFilteredPeople(branch);
  const shown = filtered.slice(0, branch.shown);
  let html = '';
  if (branch.query) {
    html += '<p class="note">この枝の中で条件に合う議員は' + filtered.length + '人です。</p>';
  }
  if (!shown.length) {
    html += '<p class="note">この条件の議員は見つかりませんでした。</p>';
  }
  html += shown.map((x) =>
    '<button type="button" class="rel-person" data-rel-person="' + esc(x.id) + '">' +
    '<span class="rel-person-main"><b>' + esc(x.name) + '</b> ' +
    '<span class="rel-kana">' + esc(x.name_kana) + '</span><br>' +
    '<span class="rel-person-meta">' + esc(x.house) + '・' + esc(x.seat_name) +
    '・会派「' + esc(x.group) + '」</span></span>' +
    '<span class="rel-arrow" aria-hidden="true">→</span></button>'
  ).join('');
  if (filtered.length > shown.length) {
    html += '<button type="button" class="detail-link rel-more" data-rel-more="' +
      esc(branch.key) + '">もっと見る（あと' + (filtered.length - shown.length) + '人）↓</button>';
  }
  html += (branch.links || []).map((l, i) =>
    '<br><button type="button" class="detail-link rel-listlink" data-rel-link="' +
    esc(branch.key) + ':' + i + '">' + esc(l.label) + '</button>').join('');
  return html;
}
function relBranchHtml(branch) {
  if (!branch.people || !branch.people.length) {
    const count = branch.people ? ' <span class="rel-count">0人</span>' : '';
    return '<div class="rel-branch"><p class="rel-static-label"><span>' +
      esc(branch.label) + count + '</span></p>' +
      '<p class="note rel-basis">' + esc(branch.zeroReason || branch.reason || branch.basis) +
      '</p></div>';
  }
  let extra = '';
  if (branch.blockPrefs) {
    extra = '<p class="note rel-basis">このブロックに含まれる県です。' +
      '議員個人がどの県を代表するかは決まっていません。</p>' +
      '<div class="rel-pref-links">' + branch.blockPrefs.map((c) =>
        '<button type="button" class="detail-link rel-pref-link" data-rel-pref="' + c + '">' +
        esc(prefByCode(c).name) + 'の選挙区の議員を見る→</button>').join('') + '</div>';
  }
  const search = branch.people.length > 30
    ? '<label class="rel-search-label">この枝の中で名前・読みで絞る' +
      '<input type="search" class="rel-search" enterkeyhint="search" data-rel-search="' + esc(branch.key) +
      '" placeholder="例：あいさわ" autocomplete="off"></label>'
    : '';
  return '<div class="rel-branch">' +
    '<button type="button" class="rel-summary" data-rel-toggle="' + esc(branch.key) +
    '" aria-expanded="false" aria-controls="rel-body-' + esc(branch.key) + '">' +
    '<span class="rel-label">' + esc(branch.label) +
    ' <span class="rel-count">' + branch.people.length + '人</span></span>' +
    '<span class="rel-toggle"><span class="rel-toggle-open">開く ↓</span>' +
    '<span class="rel-toggle-close">閉じる ↑</span></span></button>' +
    '<p class="note rel-basis">' + esc(branch.basis) + '</p>' +
    '<div class="rel-body" id="rel-body-' + esc(branch.key) + '" hidden>' + extra + search +
    '<div class="rel-list">' + relListHtml(branch) + '</div></div></div>';
}
function relationshipSection(p, fetched) {
  const branches = buildRelBranches(p);
  relBranches = new Map(branches.map((b) => [b.key,
    { ...b, shown: REL_PAGE_SIZE, query: '' }]));
  const reps = PEOPLE_META.houses.representatives;
  const cous = PEOPLE_META.houses.councillors;
  return '<h4>同じ会派・同じ地域の議員</h4>' +
    '<p>同じ会派・同じ地域にいるという事実だけで、仲が良い・意見が同じという意味ではありません。' +
    '人数は本人を除き、並びは読みの五十音順です。</p>' +
    '<p class="rel-center"><span class="rel-dot" aria-hidden="true"></span>' +
    '<span><b>' + esc(p.name) + '</b>（' + esc(p.house) + '・' + esc(p.seat_name) +
    '・会派「' + esc(p.group) + '」）</span></p>' +
    '<div class="rel-branches">' +
    branches.map((b) => relBranchHtml(relBranches.get(b.key))).join('') + '</div>' +
    '<p class="note">まだ出していない関係があります。同じ委員会の議員と委員長・理事、' +
    '首相・大臣・副大臣・大臣政務官などの政府役職は、公式の名簿を全員分そろえて' +
    '基準日・出典つきで確認する作業が済んでいないため、まだ出していません。次の段階で足す予定です。' +
    '法案を共同で提出した議員と、同じ選挙区で競った相手（落選した人は現在の議員一覧にいません）も、' +
    '公式記録の取得と現職への対応付けが済んでいないため、まだ出していません。</p>' +
    '<p class="note">出典：<a href="' + esc(reps.source_url) + '" target="_blank" rel="noopener">' +
    '衆議院「議員一覧」（公式）↗</a>（' + fmtDate(reps.source_as_of) + '現在）／' +
    '<a href="' + esc(cous.source_url) + '" target="_blank" rel="noopener">' +
    '参議院「議員一覧（50音順）」（公式）↗</a>（' + fmtDate(cous.source_as_of) +
    '現在）。取得日は' + fetched + 'です。基準日より後の辞職・補欠選挙・会派の異動は、' +
    '次回の取得まで反映されません。</p>';
}
function applyRelListFilter(filter) {
  peopleFilter.query = filter.query || '';
  $('peopleSearch').value = peopleFilter.query;
  peopleFilter.house = filter.house || 'すべて';
  document.querySelectorAll('#houseChips .chip').forEach((c) =>
    c.setAttribute('aria-pressed', String(c.textContent === peopleFilter.house)));
  peopleFilter.group = filter.group || 'すべて';
  $('groupSelect').value = peopleFilter.group;
  peopleFilter.includeProportional = false;
  $('propToggle').setAttribute('aria-pressed', 'false');
  selectPrefecture(filter.prefectureCode ? Number(filter.prefectureCode) : 'all');
  $('peopleCount').scrollIntoView({ block: 'start' });
}
function showPersonFromRelation(p) {
  renderPersonDetail(p);
  const detail = $('personDetail');
  detail.scrollIntoView({ block: 'start' });
  const heading = detail.querySelector('h3');
  if (heading) heading.focus({ preventScroll: true });
}

/* 議員詳細は全員同じ節構成にする。節が無い人が「情報が少ない人」に
   見えないよう、出せないものは理由を書いて節自体は残す。 */
function partyPositionSection(p) {
  const head = '<h4>所属会派の政党の主張</h4>';
  const common = '<p>会派と政党は一致しない場合があります。政党の公式ページは、会派全体やこの議員個人の約束ではありません。' +
    '出典の種類と時期は党ごとに揃わないため、そのまま比べないでください。' +
    '主張の要約は、出典の種類と時期を揃えて、書いた担当とは別の担当が原典と照合してから載せるため、まだ出していません。</p>';
  if (partyPositionsFailed || !partyPositions) {
    return head + '<p>政党の公式政策への入口を読み込めませんでした。通信を確認して開き直してください。読み込めていないことは、主張がないという意味ではありません。</p>' + common;
  }
  const entry = partyPositions.groups[p.group];
  if (!entry) {
    return head + '<p>会派「' + esc(p.group) + '」に対応する政党の公式政策を、このサイトでまだ確認できていません。</p>' + common;
  }
  const mapping = '<p class="note">会派と政党の対応の根拠：' + esc(entry.mapping_basis) +
    '（' + fmtDate(entry.mapping_checked_at) + '確認）。</p>';
  if (!entry.url) {
    // リンクが無い理由は種類で分ける。同じ「確認できていない」に潰さない。
    const lead = {
      no_party: '所属政党がないため、政党の公式政策への入口はありません。',
      no_party_source: 'この会派については、政党公約の出典がありません。',
      not_identified: '対応する政党の公式政策ページを特定できていないため、リンクを出していません。',
    }[entry.no_url_kind] || '政党の公式政策への入口を出していません。';
    return head + '<p>' + lead + esc(entry.note) + '</p>' +
      '<p class="note">確認日：' + fmtDate(entry.checked_at) + '。</p>' + mapping + common;
  }
  const links = [{ label: entry.url_label, url: entry.url }, ...(entry.extra_urls || [])]
    .map((l) => '<a class="detail-link" href="' + esc(l.url) + '" target="_blank" rel="noopener">' +
      esc(l.label) + ' ↗</a>').join('<br>');
  const intro = p.group === '中道'
    ? '会派「中道」については、中道改革連合を対応する政党として扱い、その基本政策への入口を置いています。' +
      'ただし、会派全体と中道改革連合が同一とは限りません。'
    : '会派「' + esc(p.group) + '」に対応する政党として扱うのは' + esc(entry.party) +
      'です。主張そのものは公式ページで読めます。';
  return head +
    '<p>' + intro + '</p>' +
    '<p>' + links + '</p>' +
    '<p class="note">出典の種類：' + esc(entry.source_kind) + '。時期：' + esc(entry.source_period) +
    '。確認日：' + fmtDate(entry.checked_at) + '。' + esc(entry.note) + '</p>' + mapping + common;
}
function renderPersonDetail(p) {
  const houseMeta = houseMetaOf(p.house);
  const fetchedIso = new Date(PEOPLE_META.fetched_at)
    .toLocaleDateString('sv-SE', { timeZone: 'Asia/Tokyo' });
  const fetched = fmtDate(fetchedIso);
  // 基準日が取得日より大きく古い院（衆議院2026-09-28など）は、古さを数字で出す。
  const lagDays = Math.round((Date.parse(fetchedIso) - Date.parse(houseMeta.source_as_of)) / 86400000);
  const lagNote = lagDays > 60
    ? '基準日は取得日より約' + Math.max(1, Math.round(lagDays / 30)) + 'か月前（' + lagDays + '日前）で、' +
      'その後の辞職・補欠選挙・会派の異動は次回の取得まで反映されません。'
    : '';
  const entry = partyPositions && partyPositions.groups[p.group];
  const unknowns = [
    'この議員個人の所属政党は、公式の所属情報で確認できていません。会派名から推測して書くことはしません。',
    '主張の要約はまだ出していません（出典の種類と時期が党ごとに揃わないため）。公式ページへの入口だけを置いています。',
    '国会での発言は、このサイトに取り込んでいません。会議録の収録の遅れ（本会議で1〜2か月ほど）で、直近の発言が公式検索にもまだ載っていない場合があります。',
    '個人の賛否は、衆議院では原則として記録に残らず、衆参で条件が揃わないため、まだ出していません。',
    '同じ委員会の議員、政府役職、法案を共同で提出した議員、同じ選挙区で競った相手との関係は、まだ出していません（理由は「同じ会派・同じ地域の議員」の節に書いています）。',
    '基本情報は' + fmtDate(houseMeta.source_as_of) + '現在の公式一覧に基づきます。' +
      (lagNote || 'それより後の辞職・補欠選挙・会派の異動は、次回の取得まで反映されません。'),
  ];
  if (partyPositionsFailed) unknowns.unshift('政党の公式政策への入口を読み込めませんでした。');
  else if (entry && !entry.url) unknowns.unshift({
    no_party: '所属政党がないため、政党の主張の欄はありません（理由は上の節に書いています）。',
    no_party_source: 'この会派については政党公約の出典がありません（理由は上の節に書いています）。',
    not_identified: '対応する政党の公式政策ページを特定できていません（理由は上の節に書いています）。',
  }[entry.no_url_kind] || '政党の公式政策への入口を出していません（理由は上の節に書いています）。');
  currentPersonId = p.id;
  const previous = relHistory.length
    ? PEOPLE.find((x) => x.id === relHistory[relHistory.length - 1]) : null;
  $('personDetail').innerHTML =
    (previous
      ? '<button type="button" class="detail-link rel-back" data-rel-back="1">' +
        '← 前の議員（' + esc(previous.name) + '）に戻る</button>'
      : '') +
    '<h3 tabindex="-1">' + esc(p.name) + '（' + esc(p.name_kana) + '）</h3>' +
    '<section class="person-section"><h4>基本情報</h4>' +
    '<p>' + esc(p.house) + '・会派「' + esc(p.group) + '」（公式一覧の略称）<br>' +
    esc(p.seat_name) + '<br>任期満了：' + fmtDate(p.term_end) +
    (p.house === '衆議院' ? '（解散があればその前に終わります）' : '') + '</p>' +
    '<p><a class="detail-link" href="' + esc(p.profile_url) + '" target="_blank" rel="noopener">' +
    esc(p.house) + '公式のプロフィール ↗</a></p>' +
    '<p class="note">出典：' + esc(p.house) + 'の公式議員一覧（' + fmtDate(houseMeta.source_as_of) +
    '現在、取得日' + fetched + '）。' + lagNote + '</p></section>' +
    '<section class="person-section">' + relationshipSection(p, fetched) + '</section>' +
    '<section class="person-section">' + partyPositionSection(p) + '</section>' +
    '<section class="person-section"><h4>国会で何を言ったか</h4>' +
    '<p>発言の本文はこのサイトに保存していません。国立国会図書館の公式検索で読めます。</p>' +
    '<p><a class="detail-link" href="https://kokkai.ndl.go.jp/" target="_blank" rel="noopener">' +
    '国立国会図書館「国会会議録検索システム」（公式）↗</a></p>' +
    '<p>探し方：発言者名の欄に「' + esc(p.name.replace(/\s+/g, '')) + '」と入れ、院は' + esc(p.house) +
    'を選んでください。会議録での氏名の表記が公式プロフィールと違う場合は、見つからないことがあります。' +
    '検索結果には質問だけでなく討論・答弁なども含まれます。同姓同名の議員がいる場合は、' +
    '院・会派・会議名などで、この議員本人の発言かどうかを確かめてください。</p>' +
    '<p class="note">会議録の収録には時間がかかります（本会議で1〜2か月ほど、委員会で3〜5週間ほど）。' +
    '直近の発言がまだ載っていない場合があり、見つからないことは「何も言っていない」という意味ではありません。</p></section>' +
    '<section class="person-section"><h4>何に賛成・反対したか</h4>' +
    '<p>まだ出していません。衆議院の本会議は起立採決が基本で、議員個人の賛否は原則として公式記録に残りません。' +
    '参議院では押しボタン式投票などで個人の賛否が残る場合がありますが、衆参で条件が揃わないため、' +
    '参議院の議員だけに賛否を出す形にはしていません。会派の態度を、この議員個人の賛否として書くこともしていません' +
    '（欠席や会派と違う投票を区別できないため）。</p></section>' +
    '<section class="person-section"><h4>分からないこと</h4><ul class="person-unknowns">' +
    unknowns.map((u) => '<li>' + esc(u) + '</li>').join('') + '</ul></section>';
}
$('personList').addEventListener('click', (e) => {
  if (e.target.closest('[data-people-reset]')) { resetPeopleFilter(); return; }
  const btn = e.target.closest('[data-person]');
  if (!btn) return;
  const p = PEOPLE.find((x) => x.id === btn.dataset.person);
  if (!p) return;
  relHistory = [];
  renderPersonDetail(p);
  if (window.innerWidth < 820) $('personDetail').scrollIntoView({ block: 'nearest' });
});
$('personDetail').addEventListener('click', (e) => {
  const toggle = e.target.closest('[data-rel-toggle]');
  if (toggle) {
    const body = toggle.closest('.rel-branch').querySelector('.rel-body');
    const opening = body.hidden;
    body.hidden = !opening;
    toggle.setAttribute('aria-expanded', String(opening));
    return;
  }
  const more = e.target.closest('[data-rel-more]');
  if (more) {
    const branch = relBranches.get(more.dataset.relMore);
    if (!branch) return;
    branch.shown += REL_PAGE_SIZE;
    const list = more.closest('.rel-list');
    list.innerHTML = relListHtml(branch);
    const next = list.querySelector('[data-rel-more]') || list.querySelector('[data-rel-link]');
    if (next) next.focus({ preventScroll: true });
    return;
  }
  const personBtn = e.target.closest('[data-rel-person]');
  if (personBtn) {
    const p = PEOPLE.find((x) => x.id === personBtn.dataset.relPerson);
    if (!p) return;
    if (currentPersonId) relHistory.push(currentPersonId);
    showPersonFromRelation(p);
    return;
  }
  const back = e.target.closest('[data-rel-back]');
  if (back) {
    const id = relHistory.pop();
    const p = PEOPLE.find((x) => x.id === id);
    if (p) showPersonFromRelation(p);
    return;
  }
  const link = e.target.closest('[data-rel-link]');
  if (link) {
    const [key, index] = link.dataset.relLink.split(':');
    const branch = relBranches.get(key);
    const target = branch && (branch.links || [])[Number(index)];
    if (target) applyRelListFilter(target.filter);
    return;
  }
  const pref = e.target.closest('[data-rel-pref]');
  if (pref) applyRelListFilter({ prefectureCode: Number(pref.dataset.relPref) });
});
$('personDetail').addEventListener('input', (e) => {
  const input = e.target.closest('[data-rel-search]');
  if (!input) return;
  const branch = relBranches.get(input.dataset.relSearch);
  if (!branch) return;
  branch.query = input.value;
  branch.shown = REL_PAGE_SIZE;
  input.closest('.rel-body').querySelector('.rel-list').innerHTML = relListHtml(branch);
});
$('peopleMore').addEventListener('click', () => {
  const firstNew = peopleShownLimit;
  peopleShownLimit += PEOPLE_PAGE_SIZE;
  renderPeople();
  if ($('peopleMore').hidden) {
    const btn = document.querySelectorAll('#personList .person')[firstNew];
    if (btn) btn.focus({ preventScroll: true });
  }
});
$('peopleSearch').addEventListener('input', (e) => {
  peopleFilter.query = e.target.value;
  applyPeopleFilter();
});
$('groupSelect').addEventListener('change', (e) => {
  peopleFilter.group = e.target.value;
  applyPeopleFilter();
});
chipGroup('houseChips', [['すべて'], ['衆議院'], ['参議院']], 0,
  ([house]) => { peopleFilter.house = house; applyPeopleFilter(); });
renderTileMap('prefMap', selectPrefecture, null);
fillPrefSelect('prefSelect', true);
$('prefSelect').addEventListener('change', (e) => selectPrefecture(e.target.value));
$('prefClear').addEventListener('click', () => selectPrefecture('all'));
$('propToggle').addEventListener('click', (e) => {
  peopleFilter.includeProportional = !peopleFilter.includeProportional;
  e.currentTarget.setAttribute('aria-pressed', String(peopleFilter.includeProportional));
  applyPeopleFilter();
});
applyPeopleFilter();


window.__loadPoliticiansData = loadPoliticiansData;
