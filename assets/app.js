'use strict';

/* 試作データ。実データに置き換える際は data/current.json と同じ形で、
   出典URL・日付・前提条件を各項目に付けること（scripts/validate.mjs が検査する）。 */
/* mark は分類を一目で見分けるための一文字。色は分類の識別だけに使う。 */
const CATEGORIES = [
  ['お金と仕事', 'お給料・税金・年金', true, 'tax', '円'],
  ['住まいと暮らし', '家賃・電気・食べもの', true, 'housing', '家'],
  ['健康と安心', '病院・薬・介護', true, 'health', '医'],
  ['子育てと教育', '子育てのお金・学校', false, 'categories', '子'],
  ['老後と家族', '老後のお金・相続', false, 'categories', '年'],
  ['移動と地域', '電車・車・まち', false, 'categories', '駅'],
  ['安全と災害', '地震・台風・詐欺', false, 'categories', '守'],
  ['デジタルと情報', 'スマホ・AI・個人情報', false, 'categories', '情'],
  ['環境とエネルギー', '気候・電気を作る方法', false, 'categories', '空'],
  ['選挙と参加', '投票・自分の選挙区の議員', true, 'politicians', '票'],
];

const TOPICS = [
  { status: '議論中', cls: 'discuss', title: '医療費の負担割合をどうするか',
    rows: [['誰に', '病院にかかる人全員'], ['いつから', 'まだ決まっていません'],
           ['どう変わる', '窓口で払う割合が変わる可能性があります'], ['未定', '対象の年齢・収入区分と開始時期']] },
  { status: '議論中', cls: 'discuss', title: '給料から引かれる金額をどうするか',
    rows: [['誰に', '給料をもらって働く人'], ['いつから', 'まだ決まっていません'],
           ['どう変わる', '手取りの金額が変わる可能性があります'], ['未定', '税率・控除・保険料率のどれを変えるか']] },
  { status: '決まったこと', cls: '', title: '子育て支援の金額と開始時期',
    rows: [['誰に', '子育て中の世帯'], ['いつから', '決まった開始時期を表示します'],
           ['どう変わる', '受け取る金額が変わります'], ['未定', '手続きの詳細は公式案内へ']] },
];

const REGIONS = [['東京都', 8.5], ['大阪府', 6.2], ['愛知県', 5.8], ['福岡県', 5.4], ['北海道', 5.0]];
const LAND = [['東京圏', 4.2], ['大阪圏', 2.8], ['名古屋圏', 2.1], ['地方圏', 0.6]];
const AGES = [['小学校入学前', 2], ['一般', 3], ['70〜74歳', 2], ['75歳以上', 1]];

/* 人物はサンプル。実在の議員を載せる際は公式情報と出典・取得日を付ける。 */
const PEOPLE = [
  { name: '議員A', party: '政党1', seat: '東京都・衆議院', pledge: '公約の要約（サンプル）: 生活費に関わる税と社会保険料の見直しを掲げています。' },
  { name: '議員B', party: '政党1', seat: '大阪府・衆議院', pledge: '公約の要約（サンプル）: 子育て支援の拡充を掲げています。' },
  { name: '議員C', party: '政党2', seat: '全国比例・参議院', pledge: '公約の要約（サンプル）: 医療費負担の見直しを掲げています。' },
  { name: '議員D', party: '政党3', seat: '北海道・参議院', pledge: '公約の要約（サンプル）: 地域の交通維持を掲げています。' },
];

const VIEWS = ['home', 'tax', 'housing', 'health', 'diet', 'categories', 'category', 'politicians'];
const TITLES = {
  home: 'くらしと政治 — 試作', tax: '税金と社会保険料 | くらしと政治',
  housing: '家賃と土地の値段 | くらしと政治', health: '医療費の負担割合 | くらしと政治',
  diet: '国会で今議論されていること | くらしと政治', categories: '生活テーマ10分類 | くらしと政治', category: '生活テーマ | くらしと政治',
  politicians: '政治家一覧 | くらしと政治',
};

const $ = (id) => document.getElementById(id);
const fmt = (n) => Math.round(n).toLocaleString('ja-JP');
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => (
  { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/* --- 画面遷移（ハッシュで深いリンクと戻るボタンに対応） --- */
function go(name, { focus = true } = {}) {
  if (!VIEWS.includes(name)) name = 'home';
  document.querySelectorAll('.view').forEach((v) =>
    v.classList.toggle('active', v.id === 'view-' + name));
  document.querySelectorAll('nav button[data-view]').forEach((b) => {
    if (b.dataset.view === name) b.setAttribute('aria-current', 'page');
    else b.removeAttribute('aria-current');
  });
  document.title = TITLES[name];
  if (typeof closeMenu === 'function' && document.getElementById('siteNav')) closeMenu();
  if (location.hash !== '#' + name) history.pushState(null, '', '#' + name);
  window.scrollTo({ top: 0 });
  if (focus) {
    const heading = document.querySelector('#view-' + name + ' h1, #view-' + name + ' .page-title');
    if (heading) { heading.setAttribute('tabindex', '-1'); heading.focus({ preventScroll: true }); }
  }
}
window.addEventListener('popstate', () =>
  go(location.hash.replace('#', '') || 'home', { focus: false }));
window.addEventListener('hashchange', () =>
  go(location.hash.replace('#', '') || 'home', { focus: false }));

/* --- スマホ用ハンバーガーメニュー --- */
const menuToggle = $('menuToggle');
const siteNav = $('siteNav');
function closeMenu() {
  siteNav.classList.remove('open');
  menuToggle.setAttribute('aria-expanded', 'false');
  menuToggle.setAttribute('aria-label', 'メニューを開く');
}
menuToggle.addEventListener('click', () => {
  const open = siteNav.classList.toggle('open');
  menuToggle.setAttribute('aria-expanded', String(open));
  menuToggle.setAttribute('aria-label', open ? 'メニューを閉じる' : 'メニューを開く');
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') closeMenu();
});

document.addEventListener('click', (e) => {
  const navBtn = e.target.closest('nav button[data-view]');
  if (navBtn) { go(navBtn.dataset.view); return; }
  const goBtn = e.target.closest('[data-go]');
  if (goBtn) {
    if (goBtn.dataset.go === 'category') {
      const [name, sub] = CATEGORIES[Number(goBtn.dataset.cat)];
      $('catDetailTitle').textContent = name;
      $('catDetailSub').textContent = sub;
      $('catDetailTopic').textContent = name + 'に関わる今の議題';
    }
    go(goBtn.dataset.go);
    if (goBtn.dataset.topic !== undefined) {
      const card = document.getElementById('topic-' + goBtn.dataset.topic);
      if (card) card.scrollIntoView({ block: 'start' });
    }
  }
});

/* --- 生活テーマ10分類 --- */
function renderCats(id) {
  $(id).innerHTML = CATEGORIES.map(([name, sub, priority, view, mark], i) =>
    `<button type="button" class="cat${priority ? ' priority c' + (i % 5) : ''}" data-go="${priority ? view : 'category'}" data-cat="${i}">` +
    `<span class="cat-no">${String(i + 1).padStart(2, '0')}</span>` +
    `<span class="cat-mark" aria-hidden="true">${esc(mark)}</span>` +
    `<b>${esc(name)}</b><span>${esc(sub)}</span>` +
    (priority ? '<span class="first">まずここ</span>' : '') +
    '</button>').join('');
}
renderCats('catGrid');
renderCats('catGrid2');

/* --- 税金・社会保険料シミュレーター（簡略化した試作モデル） --- */
function calcTax(source) {
  const man = Number(source.value);
  const yen = man * 10000;
  $('income').value = man;
  $('homeIncome').value = man;
  $('incomeLabel').textContent = man + '万円';
  $('homeIncomeLabel').textContent = man + '万円';
  const health = yen * 0.04925;
  const pension = Math.min(yen, 7800000) * 0.0915;
  const employ = yen * 0.005;
  const taxable = Math.max(0, yen * 0.72 - 480000 - (health + pension + employ));
  const rate = taxable < 1950000 ? 0.05 : taxable < 3300000 ? 0.10 : 0.20;
  const incomeTax = taxable * rate * 1.021;
  const resident = taxable * 0.10 + 5000;
  const rows = [
    ['所得税（税金）', incomeTax, 'tax'],
    ['住民税（税金）', resident, 'tax'],
    ['健康保険料（社会保険料）', health, ''],
    ['厚生年金保険料（社会保険料）', pension, ''],
    ['雇用保険料（社会保険料）', employ, ''],
  ];
  const total = rows.reduce((s, r) => s + r[1], 0);
  const max = Math.max(...rows.map((r) => r[1]));
  $('totalPay').textContent = '年 約' + fmt(total / 10000) + '万円';
  $('homeTotalPay').textContent = '年 約' + fmt(total / 10000) + '万円';
  $('homeMonthlyPay').textContent =
    '月にすると約' + (Math.round(total / 12 / 1000) / 10) + '万円／手取りは年 約' +
    fmt((yen - total) / 10000) + '万円';
  $('monthlyPay').textContent =
    '月にすると約' + (Math.round(total / 12 / 1000) / 10) + '万円です。' +
    '手取りは年 約' + fmt((yen - total) / 10000) + '万円の概算です。';
  $('taxBars').innerHTML = rows.map(([label, value, cls]) =>
    `<div class="bar-row"><div>${esc(label)}</div>` +
    `<div class="track" aria-hidden="true"><div class="fill ${cls}" style="width:${(value / max * 100).toFixed(1)}%"></div></div>` +
    `<div>年 約${fmt(value / 10000)}万円</div></div>`).join('');
}
for (const id of ['income', 'homeIncome']) {
  $(id).addEventListener('input', (e) => calcTax(e.target));
  $(id).addEventListener('change', (e) => calcTax(e.target));
}
calcTax($('income'));

/* --- 選択ボタン群（aria-pressed で状態を示す） --- */
function chipGroup(containerId, items, initialIndex, onSelect) {
  const box = $(containerId);
  box.innerHTML = items.map((item, i) =>
    `<button type="button" class="chip" data-index="${i}" aria-pressed="${i === initialIndex}">${esc(item[0])}</button>`).join('');
  box.addEventListener('click', (e) => {
    const btn = e.target.closest('.chip');
    if (!btn) return;
    box.querySelectorAll('.chip').forEach((c) => c.setAttribute('aria-pressed', 'false'));
    btn.setAttribute('aria-pressed', 'true');
    onSelect(items[Number(btn.dataset.index)]);
  });
}

chipGroup('regionChips', REGIONS, 0, ([name, value]) => {
  $('rentBig').textContent = '月 約' + value + '万円';
  $('rentNote').textContent = name + '・一人暮らし向け・サンプル値です。位置情報は許可を得た時だけ使い、保存しません。';
});

$('landBars').innerHTML = LAND.map(([name, value]) =>
  `<div class="bar-row"><div>${esc(name)}</div>` +
  `<div class="track" aria-hidden="true"><div class="fill" style="width:${(value / 4.2 * 100).toFixed(1)}%"></div></div>` +
  `<div>前年比 +${value}%</div></div>`).join('') +
  '<p class="note">サンプル値。出典：未設定。</p>';

chipGroup('ageChips', AGES, 1, ([, rate]) => {
  $('copayBig').textContent = rate + '割';
  $('copayNote').textContent =
    '1万円の医療を受けた場合、窓口では' + fmt(rate * 1000) + '円です。' +
    '収入の区分で変わる場合があります。サンプル表示です。';
});

/* --- 国会テーマ --- */
$('dietList').innerHTML = TOPICS.map((t) =>
  `<article class="diet-card" id="topic-${TOPICS.indexOf(t)}"><p class="status ${t.cls}">${esc(t.status)}</p><h3>${esc(t.title)}</h3>` +
  '<table>' + t.rows.map(([k, v]) =>
    `<tr><th scope="row">${esc(k)}</th><td>${esc(v)}</td></tr>`).join('') + '</table>' +
  '<p class="note">サンプル表示。出典：未設定。</p></article>'
).join('');

/* --- 政治家一覧 --- */
/* 政党の識別は灰色の濃淡+政党名併記。サイトの基調色を政党色にしない。 */
const PARTY_COLORS = { '政党1': '#343a55', '政党2': '#7a8199', '政党3': '#b9bfe0' };
const AVATAR_BG = ['#e9ebf7', '#fde9e2', '#fdf0d2', '#fbe7ef'];
function renderPeople(list) {
  $('personList').innerHTML = list.map((p) => {
    const initial = esc(p.name.replace('議員', ''));
    const bg = AVATAR_BG[PEOPLE.indexOf(p) % AVATAR_BG.length];
    const dot = PARTY_COLORS[p.party] || '#565d78';
    return `<button type="button" class="person" data-person="${esc(p.name)}">` +
      `<span class="avatar" style="background:${bg}" aria-hidden="true">${initial}</span>` +
      `<span class="who"><b>${esc(p.name)}</b><br><span class="party">${esc(p.seat)}</span></span>` +
      `<span><span class="party-dot" style="background:${dot}" aria-hidden="true"></span>${esc(p.party)} →</span></button>`;
  }).join('');
}
$('personList').addEventListener('click', (e) => {
  const btn = e.target.closest('[data-person]');
  if (!btn) return;
  const p = PEOPLE.find((x) => x.name === btn.dataset.person);
  if (!p) return;
  $('personDetail').innerHTML =
    `<h3>${esc(p.name)}（${esc(p.party)}）</h3><p>${esc(p.seat)}</p><p>${esc(p.pledge)}</p>` +
    '<p class="note">サンプル表示。出典：未設定。</p>';
  if (window.innerWidth < 820) $('personDetail').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
});
chipGroup('partyChips', [['すべて'], ...[...new Set(PEOPLE.map((p) => p.party))].map((p) => [p])], 0,
  ([party]) => renderPeople(party === 'すべて' ? PEOPLE : PEOPLE.filter((p) => p.party === party)));
renderPeople(PEOPLE);

/* 初期表示（ハッシュがあればその画面） */
go(location.hash.replace('#', '') || 'home', { focus: false });
