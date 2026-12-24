/* 政治家ページを開いた時だけ読み込む（トップ初回を重くしないため）。
   app.js の共通部品（$・esc・fmtDate・chipGroup・タイル地図）を使う。 */
/* --- 政治家一覧（実データ・段階1） ---
   衆議院・参議院の公式議員一覧の事実項目だけを表示する。写真なし
   （両院とも無断転載不可）、公約本文なし（段階2）。データはこのページを
   開いた時だけ読み込む。関係図はサンプルのまま触らない。 */
const PERSON_ICON = '<svg viewBox="0 0 48 48" aria-hidden="true" fill="none" stroke="#211a16" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><circle cx="24" cy="15" r="6"/><path d="M10 42c2-8 7-12 14-12s12 4 14 12"/></svg>';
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
  // 読みはひらがなで持っているため、カタカナで打たれても当たるように寄せる。
  const q = peopleFilter.query.trim().replace(/\s+/g, '')
    .replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));
  return PEOPLE.filter((p) =>
    (peopleFilter.house === 'すべて' || p.house === peopleFilter.house) &&
    (peopleFilter.group === 'すべて' || p.group === peopleFilter.group) &&
    personMatchesPrefecture(p) &&
    (!q || [p.name, p.name_kana, p.seat_name, p.group, p.house]
      .join('').replace(/\s+/g, '').includes(q)));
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
    $('personList').innerHTML = '<p class="note">公式の議員一覧を読み込んでいます。</p>';
    return;
  }
  if (!list.length) {
    $('personList').innerHTML = '<p class="note">この条件の議員は見つかりませんでした。条件を減らすか、読み方（ひらがな）で探してみてください。</p>';
    return;
  }
  $('personList').innerHTML = shown.map((p) =>
    '<button type="button" class="person" data-person="' + esc(p.id) + '">' +
    '<span class="person-icon" aria-hidden="true">' + PERSON_ICON + '</span>' +
    '<span class="who"><b>' + esc(p.name) + '</b><br>' +
     '<span class="party">' + esc(p.name_kana) + '<br>' + esc(p.house) + '・' + esc(p.seat_name) + '</span></span>' +
    '<span>' + esc(p.group) + '<br><span class="person-open">詳しく見る ↓</span></span></button>'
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
async function loadPoliticiansData() {
  if (peopleLoaded || peopleLoading) return;
  peopleLoading = true;
  try {
    const res = await fetch('data/politicians.json', { signal: AbortSignal.timeout(8000) });
    if (!res.ok) throw new Error(String(res.status));
    const data = await res.json();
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
$('personList').addEventListener('click', (e) => {
  const btn = e.target.closest('[data-person]');
  if (!btn) return;
  const p = PEOPLE.find((x) => x.id === btn.dataset.person);
  if (!p) return;
  const houseMeta = p.house === '衆議院'
    ? PEOPLE_META.houses.representatives : PEOPLE_META.houses.councillors;
  $('personDetail').innerHTML =
    '<h3>' + esc(p.name) + '（' + esc(p.name_kana) + '）</h3>' +
    '<p>' + esc(p.house) + '・会派「' + esc(p.group) + '」（公式一覧の略称）<br>' +
    esc(p.seat_name) + '<br>任期満了：' + fmtDate(p.term_end) +
    (p.house === '衆議院' ? '（解散があればその前に終わります）' : '') + '</p>' +
    '<p><a class="detail-link" href="' + esc(p.profile_url) + '" target="_blank" rel="noopener">' +
    esc(p.house) + '公式のプロフィール ↗</a></p>' +
    '<p class="note">出典：' + esc(p.house) + 'の公式議員一覧（' + fmtDate(houseMeta.source_as_of) +
    '現在、取得日' + fmtDate(new Date(PEOPLE_META.fetched_at).toLocaleDateString('sv-SE', { timeZone: 'Asia/Tokyo' })) + '）。' +
    '公約は、出典の種類を揃えて比べられる形にしてから載せるため、まだ出していません。</p>';
  if (window.innerWidth < 820) $('personDetail').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
});
$('peopleMore').addEventListener('click', () => {
  peopleShownLimit += PEOPLE_PAGE_SIZE;
  renderPeople();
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
