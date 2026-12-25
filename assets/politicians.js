/* 政治家ページを開いた時だけ読み込む（トップ初回を重くしないため）。
   app.js の共通部品（$・esc・fmtDate・chipGroup・タイル地図）を使う。 */
/* --- 政治家一覧（実データ） ---
   衆議院・参議院の公式議員一覧の事実項目に加え、議員詳細では全員同じ
   節構成で、所属会派の政党の公式政策への入口（data/party-positions.json、
   主張の要約は載せない）、国会会議録の探し方、賛否をまだ出していない
   理由、分からないことを出す。写真なし（両院とも無断転載不可）。
   データはどちらもこのページを開いた時だけ読み込む（トップを重くしない）。 */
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
     '<span class="party">' + esc(p.name_kana) + '<br>' + esc(p.house) + '・' + esc(p.seat_name) + '</span><br>' +
     '<span class="person-open">主張・発言・賛否を見る ↓</span></span>' +
    '<span>' + esc(p.group) + '</span></button>'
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
      fetchJson('data/party-positions.json?v=20261225-3'),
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
  const houseMeta = p.house === '衆議院'
    ? PEOPLE_META.houses.representatives : PEOPLE_META.houses.councillors;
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
    '基本情報は' + fmtDate(houseMeta.source_as_of) + '現在の公式一覧に基づきます。' +
      (lagNote || 'それより後の辞職・補欠選挙・会派の異動は、次回の取得まで反映されません。'),
  ];
  if (partyPositionsFailed) unknowns.unshift('政党の公式政策への入口を読み込めませんでした。');
  else if (entry && !entry.url) unknowns.unshift({
    no_party: '所属政党がないため、政党の主張の欄はありません（理由は上の節に書いています）。',
    no_party_source: 'この会派については政党公約の出典がありません（理由は上の節に書いています）。',
    not_identified: '対応する政党の公式政策ページを特定できていません（理由は上の節に書いています）。',
  }[entry.no_url_kind] || '政党の公式政策への入口を出していません（理由は上の節に書いています）。');
  $('personDetail').innerHTML =
    '<h3>' + esc(p.name) + '（' + esc(p.name_kana) + '）</h3>' +
    '<section class="person-section"><h4>基本情報</h4>' +
    '<p>' + esc(p.house) + '・会派「' + esc(p.group) + '」（公式一覧の略称）<br>' +
    esc(p.seat_name) + '<br>任期満了：' + fmtDate(p.term_end) +
    (p.house === '衆議院' ? '（解散があればその前に終わります）' : '') + '</p>' +
    '<p><a class="detail-link" href="' + esc(p.profile_url) + '" target="_blank" rel="noopener">' +
    esc(p.house) + '公式のプロフィール ↗</a></p>' +
    '<p class="note">出典：' + esc(p.house) + 'の公式議員一覧（' + fmtDate(houseMeta.source_as_of) +
    '現在、取得日' + fetched + '）。' + lagNote + '</p></section>' +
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
  const btn = e.target.closest('[data-person]');
  if (!btn) return;
  const p = PEOPLE.find((x) => x.id === btn.dataset.person);
  if (!p) return;
  renderPersonDetail(p);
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
