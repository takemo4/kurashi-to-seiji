'use strict';

/* 試作データ。実データに置き換える際は data/current.json と同じ形で、
   出典URL・日付・前提条件を各項目に付けること（scripts/validate.mjs が検査する）。
   ここにある議案・見解・人物はすべてサンプルで、実在の主張ではない。 */

/* 生活テーマ12分類（設計書§1.2）。themes は§1.3の移行表＋新規テーマ。 */
const CATEGORIES = [
  { name: 'お金と仕事', sub: '給料・税金・年金', view: 'tax',
    themes: [
      { id: 'salary', name: 'お給料', kind: 'detail', topicId: 'topic-payroll' },
      { id: 'tax', name: '税金', kind: 'detail', topicId: 'topic-payroll' },
      { id: 'pension', name: '年金', kind: 'guide', guideId: 'pension' },
      { id: 'work', name: '仕事と働き方', kind: 'prepared' },
      { id: 'prices', name: '物価と家計', kind: 'prepared' },
      { id: 'national-budget', name: '借金と国のお金（国の予算はどこにいくら配られるか）', kind: 'ledger' },
      { id: 'business', name: '会社とお店を支えるルール', kind: 'prepared' }] },
  { name: '住まいと暮らし', sub: '家賃・食べもの', view: 'housing',
    themes: [
      { id: 'housing', name: '家賃と住まい', kind: 'ledger' },
      { id: 'utilities', name: '電気・ガス・水道', kind: 'prepared' },
      { id: 'waste', name: 'ゴミとリサイクル', kind: 'prepared' },
      { id: 'food', name: '食べもの（作る人の支援・食料自給を含む）', kind: 'prepared' }] },
  { name: '健康と安心', sub: '病院・薬・介護', view: 'health',
    themes: [
      { id: 'medical', name: '病院と医療費', kind: 'detail', topicId: 'topic-medical' },
      { id: 'medicine', name: '薬', kind: 'prepared' },
      { id: 'care', name: '介護', kind: 'prepared' },
      { id: 'disability', name: '障がいと支援', kind: 'prepared' },
      { id: 'mental-health', name: '心の健康', kind: 'prepared' },
      { id: 'money-trouble', name: 'お金に困った時（使える制度と相談先）', kind: 'prepared' }] },
  { name: '子育てと教育', sub: '子育て・学校',
    themes: [
      { id: 'child-money', name: '子育てのお金', kind: 'detail', topicId: 'topic-child' },
      { id: 'school', name: '保育園と学校', kind: 'guide', guideId: 'school' },
      { id: 'scholarship', name: '大学と奨学金', kind: 'guide', guideId: 'scholarship' },
      { id: 'youth', name: '若者の仕事と住まい', kind: 'prepared' },
      { id: 'research-culture', name: '研究・文化・スポーツ', kind: 'prepared' }] },
  { name: '老後と家族', sub: '老後のお金・相続',
    themes: [
      { id: 'retirement', name: '老後のお金', kind: 'prepared' },
      { id: 'family', name: '結婚と家族の形', kind: 'prepared' },
      { id: 'inheritance', name: '相続と家の片付け', kind: 'prepared' }] },
  { name: '移動と地域', sub: '電車・車・まち',
    themes: [
      { id: 'transport', name: '電車・バス・車', kind: 'prepared' },
      { id: 'roads', name: '道路とまち', kind: 'prepared' },
      { id: 'local-tokyo', name: '地方と東京', kind: 'prepared' },
      { id: 'agriculture', name: '農林水産業と地域の仕事', kind: 'prepared' }] },
  { name: '安全と災害', sub: '地震・台風・詐欺',
    themes: [
      { id: 'disaster', name: '地震・台風・水害', kind: 'ledger' },
      { id: 'crime', name: '犯罪と警察', kind: 'prepared' },
      { id: 'consumer', name: '消費者トラブル', kind: 'prepared' }] },
  { name: 'デジタルと情報', sub: 'スマホ・個人情報',
    themes: [
      { id: 'mobile', name: 'スマホとネット料金', kind: 'prepared' },
      { id: 'privacy-ai', name: '個人情報とAI', kind: 'prepared' },
      { id: 'mynumber', name: 'マイナンバーと行政手続き', kind: 'prepared' },
      { id: 'news', name: 'ニュースの確かめ方', kind: 'prepared' }] },
  { name: '環境とエネルギー', sub: '気候・電気',
    themes: [
      { id: 'climate', name: '気候と暑さ', kind: 'prepared' },
      { id: 'electricity', name: '電気を作る方法', kind: 'prepared' },
      { id: 'pollution', name: '自然と公害', kind: 'prepared' }] },
  { name: '選挙と参加', sub: '投票・議員・お金', view: 'politicians',
    themes: [
      { id: 'voting', name: '投票', kind: 'guide-page' },
      { id: 'my-district', name: '自分の選挙区の議員', kind: 'list' },
      { id: 'participate', name: '政治への関わり方（立候補・請願・パブリックコメント・直接請求など）', kind: 'participate' },
      { id: 'ledger-all', name: '国会で今起きていること（議論の一覧）', kind: 'all-ledger' },
      { id: 'seats', name: '議員の人数と選挙区', kind: 'detail', topicId: 'topic-seats' },
      { id: 'political-money', name: '政治のお金に不正はあるのか（裁判と公式記録で確かめる）', kind: 'records' }] },
  { name: '外交と戦争・平和', sub: '外国・防衛・自衛隊',
    themes: [
      { id: 'peace', name: '戦争と平和（何が決められているか）', kind: 'detail', topicId: 'topic-peace' },
      { id: 'foreign-relations', name: '外国との関係をどう決めるか（外交・条約・国際協力）', kind: 'prepared' },
      { id: 'defense', name: '防衛費と自衛隊', kind: 'prepared' },
      { id: 'okinawa-north-abduction', name: '沖縄・北方・拉致問題', kind: 'prepared' }] },
  { name: '憲法と国の仕組み', sub: '憲法・裁判・皇室',
    themes: [
      { id: 'constitution', name: '憲法はどう変えられるのか', kind: 'ledger' },
      { id: 'diet-cabinet-court', name: '国会・内閣・裁判所', kind: 'prepared' },
      { id: 'court-rights', name: '裁判と権利', kind: 'prepared' },
      { id: 'records', name: '確定したこと、していないこと（裁判と公式記録）', kind: 'records' },
      { id: 'foreign-residents', name: '日本で暮らす外国人のルール', kind: 'ledger' },
      { id: 'imperial', name: '天皇と皇室', kind: 'ledger' },
      { id: 'municipality', name: '住む自治体の仕組み', kind: 'prepared' }] },
];

/* 議論の一覧（台帳）のサンプル（設計書§4.2）。cats は分類番号（1始まり）、空配列は「その他・まだ分類していないもの」。
   topicId がある件だけ詳細ページがあり、ない件は未作成と明記する。 */
let LEDGER = [
  { id: 'topic-seats', themeId: 'seats', title: '議員の人数と選挙区は、誰がどう決めるのか', formal: '議員定数と選挙区に関する議論（サンプル正式名称）',
    status: '委員会で議論中', cats: [10], committee: '議院運営委員会', date: '2026-12-18', topicId: 'topic-seats',
    impact: '決まれば、選挙区ごとの議員の人数や投票の重みが変わります。' },
  { id: 'topic-peace', themeId: 'peace', title: '戦争と平和について、国会で何が決められているか', formal: '安全保障と外交に関する議論（サンプル正式名称）',
    status: '委員会で議論中', cats: [11], committee: '安全保障委員会', date: '2026-12-17', topicId: 'topic-peace',
    impact: '金額では表せません。防衛費や自衛隊の役割など、国の決めごとが変わりえます。' },
  { id: 'topic-medical', themeId: 'medical', title: '医療費の負担割合をどうするか', formal: '医療保険制度の見直しに関する議案（サンプル正式名称）',
    status: '委員会で議論中', cats: [3], committee: '厚生労働委員会', date: '2026-12-16', topicId: 'topic-medical',
    impact: '決まれば、病院の窓口で払う金額が変わります。' },
  { id: 'topic-payroll', themeId: 'salary', title: '給料から引かれる金額をどうするか', formal: '税と社会保険料に関する議案（サンプル正式名称）',
    status: '委員会で議論中', cats: [1], committee: '財務金融委員会', date: '2026-12-15', topicId: 'topic-payroll',
    impact: '決まれば、手取りが変わります。' },
  { id: 'topic-budget', themeId: 'national-budget', title: '国のお金はどこにいくら配られるか', formal: '国の予算に関する議論（サンプル正式名称）',
    status: '本会議で議論中', cats: [1, 12], committee: '予算委員会', date: '2026-12-12', topicId: null,
    impact: '税金の使い道と、生活に関わる制度の予算が決まります。' },
  { id: 'topic-child', themeId: 'child-money', title: '子育て支援の金額と開始時期', formal: '子育て支援に関する議案（サンプル正式名称）',
    status: '決まったこと', cats: [4], committee: '内閣委員会', date: '2026-12-10', topicId: 'topic-child',
    impact: 'いつから、誰に、いくら届くかを確認できます。' },
  { id: 'topic-foreign-residents', themeId: 'foreign-residents', title: '日本で暮らす外国人のルール', formal: '在留と働く人の受け入れに関する議案（サンプル正式名称）',
    status: '委員会で議論中', cats: [12], committee: '法務委員会', date: '2026-12-08', topicId: null,
    impact: '日本で暮らす外国籍の人の在留や働き方のルールが変わりえます。' },
  { id: 'topic-other-operations', themeId: null, title: '国会の運営に関する事項', formal: '議院運営に関する事項（サンプル正式名称）',
    status: '提出', cats: [], committee: '議院運営委員会', date: '2026-12-05', topicId: null,
    impact: '生活の言葉の見出しは未作成です。台帳にのみ載せます。' },
  { id: 'topic-constitution', themeId: 'constitution', title: '憲法はどう変えられるのか', formal: '憲法審査会での議論（サンプル正式名称）',
    status: '委員会で議論中', cats: [12], committee: '憲法審査会', date: '2026-11-26', topicId: null,
    impact: '憲法を変える手続きと論点が議論されています。' },
  { id: 'topic-imperial', themeId: 'imperial', title: '天皇と皇室の仕事と費用は、どう決まっているか', formal: '皇室に関する事項（サンプル正式名称）',
    status: '提出', cats: [12], committee: '内閣委員会', date: '2026-11-20', topicId: null,
    impact: '仕事と費用の決め方が対象です。' },
  { id: 'topic-disaster', themeId: 'disaster', title: '地震・台風・水害への備えをどうするか', formal: '災害対策に関する議案（サンプル正式名称）',
    status: '提出', cats: [7], committee: '災害対策特別委員会', date: '2026-11-12', topicId: null,
    impact: '避難や復旧の仕組みが変わりえます。' },
  { id: 'topic-housing-support', themeId: 'housing', title: '家賃と住まいの支援をどうするか', formal: '住宅支援に関する議案（サンプル正式名称）',
    status: '継続審議', cats: [2], committee: '国土交通委員会', date: '2026-10-28', topicId: null,
    impact: '住まいの費用への支援の形が変わりえます。' },
];

/* トピック詳細（設計書§5の固定した型）。政党の見解は形だけのサンプルで実在の主張ではない。 */
const SAMPLE_PARTIES = [
  { name: '政党1（提出者・サンプル）', stance: 'A案を提案する立場（要約・サンプル）',
    reason: '公式発表に基づく理由を、ここに同じ分量の目安で書きます（サンプル）。',
    impact: 'この立場が実現した場合の生活への影響を、前提つきで書きます（サンプル）。',
    source: '形を示すサンプルです。実際の政党の主張ではありません。国会の公式情報とまだつながっていないため、出典は付けられていません' },
  { name: '政党2（サンプル）', stance: 'B案を提案する立場（要約・サンプル）',
    reason: '公式発表に基づく理由を、ここに同じ分量の目安で書きます（サンプル）。',
    impact: 'この立場が実現した場合の生活への影響を、前提つきで書きます（サンプル）。',
    source: '形を示すサンプルです。実際の政党の主張ではありません。国会の公式情報とまだつながっていないため、出典は付けられていません' },
  { name: '政党3（サンプル）', stance: '未表明', reason: '公式見解は未確認です（サンプル表示）。',
    impact: '見解が確認できていないため、影響の見方は書いていません。',
    source: '公式見解は未確認（2026年12月20日時点・サンプル）' },
];

const TOPICS = {
  'topic-medical': {
    title: '医療費の負担割合をどうするか', formal: '医療保険制度の見直しに関する議案（サンプル正式名称）',
    status: '委員会で議論中', cats: [3], recent: '2026年12月16日', committee: '厚生労働委員会', updated: '2026年12月16日',
    reason: '病院にかかる人全員に関わり、直近に委員会で動きがあったため（サンプル）。',
    summary: { status: '委員会で議論中（まだ決まっていません）', impact: '決まれば、病院の窓口で払う割合が変わる可能性があります', next: '次に決めるのは国会の審議と採決です。委員会の次の日程は未定です' },
    what: '病院の窓口で払う割合をどうするかが議論されています。対象の年齢や収入の区分、開始時期はまだ決まっていません。（要約・サンプル）',
    terms: [['負担割合', '医療費全体のうち、窓口で自分が払う割合のことです。残りは健康保険から支払われます。']],
    impactRows: [['誰に', '病院にかかる人全員'], ['いつから', 'まだ決まっていません'],
      ['どう変わる', '窓口で払う割合が変わる可能性があります'], ['未定', '対象の年齢・収入区分と開始時期']],
    steps: ['提出された', '委員会で話し合い中', '本会議で決める段階', 'もう一方の院で話し合い・決める', '成立・実施'], currentStep: 1,
    history: [['2026年12月16日', '委員会で議論（サンプル）'], ['2026年11月18日', '議案が提出された形で記録（サンプル）']],
    next: '次は委員会での議論が続きます。決まる時期は未定です。決めるのは国会の審議と採決です。（サンプル）',
  },
  'topic-payroll': {
    title: '給料から引かれる金額をどうするか', formal: '税と社会保険料に関する議案（サンプル正式名称）',
    status: '委員会で議論中', cats: [1], recent: '2026年12月15日', committee: '財務金融委員会', updated: '2026年12月15日',
    reason: '給料をもらって働く人の手取りに直結し、直近に動きがあったため（サンプル）。',
    summary: { status: '委員会で議論中（まだ決まっていません）', impact: '決まれば、給料から引かれる金額と手取りが変わる可能性があります', next: '税率・控除・保険料率のどれを変えるかが論点で、決まる時期は未定です' },
    what: '所得税・住民税と、健康保険料・厚生年金保険料などの社会保険料をどうするかが議論されています。どれをどう変えるかはまだ決まっていません。（要約・サンプル）',
    terms: [['社会保険料', '健康保険や年金など、病気や老後の備えのために払うお金です。税金とは別のものです。'], ['手取り', '給料から税金と社会保険料を引いた後に、実際に受け取る金額のことです。'], ['控除', '税金や保険料を計算する時に、対象の金額から差し引く金額のことです。']],
    impactRows: [['誰に', '給料をもらって働く人'], ['いつから', 'まだ決まっていません'],
      ['どう変わる', '手取りの金額が変わる可能性があります'], ['未定', '税率・控除・保険料率のどれを変えるか']],
    steps: ['提出された', '委員会で話し合い中', '本会議で決める段階', 'もう一方の院で話し合い・決める', '成立・実施'], currentStep: 1,
    history: [['2026年12月15日', '委員会で議論（サンプル）'], ['2026年11月10日', '議案が提出された形で記録（サンプル）']],
    next: '次は委員会での議論が続きます。決まる時期は未定です。（サンプル）',
  },
  'topic-child': {
    title: '子育て支援の金額と開始時期', formal: '子育て支援に関する議案（サンプル正式名称）',
    status: '決まったこと', cats: [4], recent: '2026年12月10日', committee: '内閣委員会', updated: '2026年12月10日',
    reason: '決まったばかりで、受け取る人の手続きが始まるため（サンプル）。',
    summary: { status: '決まったこと（実施の手続きが始まります）', impact: '子育て中の世帯に届く金額が変わります。対象年齢といつからかは、公式案内で確認します（サンプル）', next: '実施に向けた手続きの案内が出ます。時期は公式発表で確認します' },
    what: '子育て支援の金額と開始時期が決まったものとして表示するサンプルです。実際の金額・時期・手続きは公式案内で確認する形にします。（要約・サンプル）',
    terms: [['給付', '国や自治体からお金が支給される仕組みのことです。']],
    impactNote: '以下は行の形を示すサンプルで、金額・時期・手続きは未設定です。',
    impactRows: [['誰に', '子育て中の世帯'],
      ['対象年齢', '—（未設定）'],
      ['金額', '—（未設定）'],
      ['いつから', '—（未設定）'],
      ['手続き', '—（未設定）'],
      ['自治体で違うかどうか', '—（未設定）'],
      ['未定', '手続きの詳細は公式案内へ']],
    steps: ['提出された', '委員会で話し合い', '本会議で決める段階', 'もう一方の院で話し合い・決める', '決まったこと・実施'], currentStep: 4,
    history: [['2026年12月10日', '決まったこととして記録（サンプル）'], ['2026年11月25日', '委員会で議論（サンプル）']],
    next: '次は実施に向けた手続きの案内です。案内の時期は公式発表で確認します。（サンプル）',
  },
  'topic-seats': {
    title: '議員の人数と選挙区は、誰がどう決めるのか', formal: '議員定数と選挙区に関する議論（サンプル正式名称）',
    status: '委員会で議論中', cats: [10], recent: '2026年12月18日', committee: '議院運営委員会', updated: '2026年12月18日',
    reason: '選挙制度は投票する全員に関わり、直近に動きがあったため（サンプル）。',
    summary: { status: '委員会で議論中（まだ決まっていません）', impact: '決まれば、選挙区ごとの議員の人数や一票の重みが変わりえます', next: '人数と区割りの案が出る時期は未定です。決めるのは国会の審議と採決です' },
    what: '議員の人数（定数）と選挙区の分け方を、誰がどう決めるかが議論されています。人数を増やすか減らすかという結論ではなく、決め方と影響を分けて書きます。（要約・サンプル）',
    terms: [['定数', '議員の人数として決められている数のことです。'], ['選挙区', '議員を選ぶために分けられた地域の範囲のことです。'], ['一票の重み', '選挙区ごとの有権者の数と議員の数の違いによって、一票が結果に与える影響の大きさが変わることを表す言葉です。'], ['比例代表', '政党の得票数に応じて議席を配分する選挙の仕組みのことです。']],
    impactRows: [['誰に', '投票する人全員と、候補者'], ['いつから', 'まだ決まっていません'],
      ['どう変わる', '選挙区ごとの議員の人数や、一票の重みが変わりえます'],
      ['金額では表せない影響', '自分の地域の声が国会にどう届くか、という代表のされ方が変わりえます'],
      ['未定', '人数・区割りの案と、決める時期']],
    steps: ['提出された', '委員会で話し合い中', '本会議で決める段階', 'もう一方の院で話し合い・決める', '成立・実施'], currentStep: 1,
    history: [['2026年12月18日', '委員会で議論（サンプル）'], ['2026年11月27日', '議論の記録を開始（サンプル）']],
    next: '次は委員会での議論が続きます。決まる時期は未定です。決めるのは国会の審議と採決です。（サンプル）',
  },
  'topic-peace': {
    title: '戦争と平和について、国会で何が決められているか', formal: '安全保障と外交に関する議論（サンプル正式名称）',
    status: '委員会で議論中', cats: [11], recent: '2026年12月17日', committee: '安全保障委員会', updated: '2026年12月17日',
    reason: '分類の偏りを避ける基準で選んだため、外交と戦争・平和の議論を入れています（サンプル）。',
    summary: { status: '委員会で議論中（まだ決まっていません）', impact: '防衛費や自衛隊の役割など、国の決めごとが変わりえます', next: '防衛費と自衛隊の役割の案の議論が委員会で続き、決まる時期は未定です' },
    what: '外国との関係をどう決めるか、防衛費と自衛隊の役割をどうするかが国会で議論されています。何が決まっていて、何がまだ決まっていないかを分けて書きます。（要約・サンプル）',
    terms: [['安全保障', '外交や防衛など、国と暮らしの安全に関わる決めごとの総称です。'], ['外交', '外国との関係について、国同士で話し合いや取り決めを行うことです。'], ['条約', '国同士で結ぶ、文書による取り決めのことです。'], ['防衛費', '自衛隊の活動や装備など、防衛に関わる支出のことです。'], ['自衛隊', '日本の防衛などを担う組織です。']],
    impactRows: [['誰に', '日本で暮らす人全員'], ['いつから', '決まったものと、まだ決まっていないものを分けて表示します'],
      ['金額では表せない影響', '外交や防衛の決めごとは、税金の使い道だけでなく、安全や国際関係のあり方に関わります'],
      ['未定', 'まだ決まっていない案の内容と、決める時期']],
    steps: ['提出された', '委員会で話し合い中', '本会議で決める段階', 'もう一方の院で話し合い・決める', '成立・実施'], currentStep: 1,
    history: [['2026年12月17日', '委員会で議論（サンプル）'], ['2026年11月20日', '議論の記録を開始（サンプル）']],
    next: '次は委員会での議論が続きます。決まる時期は未定です。（サンプル）',
  },
};

/* 47都道府県。タイル地図（同じ大きさの四角で並べる模式図）の位置つき。
   小さい県も同じ大きさで押せるようにするための形で、面積は表さない。
   rentSample は形を示すための仮の数字（サンプル）。家賃の一次確認できる
   実数がまだないため、実数として扱わない（出典欄にもその旨を書く）。 */
const PREFECTURES = [
  { code: 1, name: '北海道', short: '北海道', region: '北海道', col: 11, row: 0, rentSample: 5.0 },
  { code: 2, name: '青森県', short: '青森', region: '東北', col: 11, row: 1, rentSample: 4.2 },
  { code: 3, name: '岩手県', short: '岩手', region: '東北', col: 11, row: 2, rentSample: 4.3 },
  { code: 4, name: '宮城県', short: '宮城', region: '東北', col: 11, row: 3, rentSample: 5.2 },
  { code: 5, name: '秋田県', short: '秋田', region: '東北', col: 10, row: 2, rentSample: 4.0 },
  { code: 6, name: '山形県', short: '山形', region: '東北', col: 10, row: 3, rentSample: 4.2 },
  { code: 7, name: '福島県', short: '福島', region: '東北', col: 10, row: 4, rentSample: 4.5 },
  { code: 8, name: '茨城県', short: '茨城', region: '関東', col: 11, row: 5, rentSample: 5.0 },
  { code: 9, name: '栃木県', short: '栃木', region: '関東', col: 10, row: 5, rentSample: 4.8 },
  { code: 10, name: '群馬県', short: '群馬', region: '関東', col: 9, row: 5, rentSample: 4.7 },
  { code: 11, name: '埼玉県', short: '埼玉', region: '関東', col: 10, row: 6, rentSample: 6.4 },
  { code: 12, name: '千葉県', short: '千葉', region: '関東', col: 11, row: 6, rentSample: 6.2 },
  { code: 13, name: '東京都', short: '東京', region: '関東', col: 10, row: 7, rentSample: 8.5 },
  { code: 14, name: '神奈川県', short: '神奈川', region: '関東', col: 10, row: 8, rentSample: 7.2 },
  { code: 15, name: '新潟県', short: '新潟', region: '中部', col: 9, row: 4, rentSample: 4.6 },
  { code: 16, name: '富山県', short: '富山', region: '中部', col: 8, row: 4, rentSample: 4.5 },
  { code: 17, name: '石川県', short: '石川', region: '中部', col: 7, row: 4, rentSample: 4.8 },
  { code: 18, name: '福井県', short: '福井', region: '中部', col: 6, row: 5, rentSample: 4.4 },
  { code: 19, name: '山梨県', short: '山梨', region: '中部', col: 9, row: 7, rentSample: 4.6 },
  { code: 20, name: '長野県', short: '長野', region: '中部', col: 8, row: 5, rentSample: 4.8 },
  { code: 21, name: '岐阜県', short: '岐阜', region: '中部', col: 7, row: 6, rentSample: 4.9 },
  { code: 22, name: '静岡県', short: '静岡', region: '中部', col: 8, row: 7, rentSample: 5.4 },
  { code: 23, name: '愛知県', short: '愛知', region: '中部', col: 7, row: 7, rentSample: 5.8 },
  { code: 24, name: '三重県', short: '三重', region: '近畿', col: 6, row: 7, rentSample: 4.8 },
  { code: 25, name: '滋賀県', short: '滋賀', region: '近畿', col: 6, row: 6, rentSample: 5.2 },
  { code: 26, name: '京都府', short: '京都', region: '近畿', col: 5, row: 6, rentSample: 5.9 },
  { code: 27, name: '大阪府', short: '大阪', region: '近畿', col: 5, row: 7, rentSample: 6.2 },
  { code: 28, name: '兵庫県', short: '兵庫', region: '近畿', col: 4, row: 6, rentSample: 5.6 },
  { code: 29, name: '奈良県', short: '奈良', region: '近畿', col: 5, row: 8, rentSample: 5.0 },
  { code: 30, name: '和歌山県', short: '和歌山', region: '近畿', col: 4, row: 8, rentSample: 4.3 },
  { code: 31, name: '鳥取県', short: '鳥取', region: '中国', col: 3, row: 6, rentSample: 3.9 },
  { code: 32, name: '島根県', short: '島根', region: '中国', col: 2, row: 6, rentSample: 3.9 },
  { code: 33, name: '岡山県', short: '岡山', region: '中国', col: 3, row: 7, rentSample: 4.7 },
  { code: 34, name: '広島県', short: '広島', region: '中国', col: 2, row: 7, rentSample: 5.1 },
  { code: 35, name: '山口県', short: '山口', region: '中国', col: 1, row: 7, rentSample: 4.3 },
  { code: 36, name: '徳島県', short: '徳島', region: '四国', col: 4, row: 9, rentSample: 4.2 },
  { code: 37, name: '香川県', short: '香川', region: '四国', col: 3, row: 8, rentSample: 4.5 },
  { code: 38, name: '愛媛県', short: '愛媛', region: '四国', col: 2, row: 8, rentSample: 4.4 },
  { code: 39, name: '高知県', short: '高知', region: '四国', col: 3, row: 9, rentSample: 4.1 },
  { code: 40, name: '福岡県', short: '福岡', region: '九州・沖縄', col: 1, row: 9, rentSample: 5.4 },
  { code: 41, name: '佐賀県', short: '佐賀', region: '九州・沖縄', col: 0, row: 9, rentSample: 4.1 },
  { code: 42, name: '長崎県', short: '長崎', region: '九州・沖縄', col: 0, row: 10, rentSample: 4.3 },
  { code: 43, name: '熊本県', short: '熊本', region: '九州・沖縄', col: 1, row: 10, rentSample: 4.6 },
  { code: 44, name: '大分県', short: '大分', region: '九州・沖縄', col: 2, row: 9, rentSample: 4.4 },
  { code: 45, name: '宮崎県', short: '宮崎', region: '九州・沖縄', col: 2, row: 11, rentSample: 4.1 },
  { code: 46, name: '鹿児島県', short: '鹿児島', region: '九州・沖縄', col: 1, row: 11, rentSample: 4.2 },
  { code: 47, name: '沖縄県', short: '沖縄', region: '九州・沖縄', col: 0, row: 12, rentSample: 5.0 },
];
const prefByCode = (code) => PREFECTURES.find((p) => p.code === Number(code));
const LAND = [['東京圏', 4.2], ['大阪圏', 2.8], ['名古屋圏', 2.1], ['地方圏', 0.6]];
const AGES = [['小学校入学前', 2], ['一般', 3], ['70〜74歳', 2], ['75歳以上', 1]];

/* 議員は公式一覧の実データ（data/politicians.json）。トップでは読まず、
   政治家ページを開いた時だけ読み込む（scripts/fetch-politicians.mjs）。 */
let PEOPLE = [];
let PEOPLE_META = null;

const VIEWS = ['home', 'tax', 'housing', 'health', 'ledger', 'dietday', 'publictopics', 'topic', 'categories', 'category', 'politicians', 'voting', 'records', 'participate', 'topicbox'];
const TITLES = {
  home: 'くらしと政治 — 試作', tax: '税金と社会保険料 | くらしと政治',
  housing: '家賃と土地の値段 | くらしと政治', health: '医療費の負担割合 | くらしと政治',
  ledger: '国会の議論の一覧（台帳・試作） | くらしと政治', voting: '投票の仕組み | くらしと政治', topic: 'トピック | くらしと政治',
  categories: '生活テーマ12分類 | くらしと政治', category: '生活テーマ | くらしと政治',
  politicians: '政治家一覧 | くらしと政治', records: '裁判と公式記録で確かめる | くらしと政治', participate: '政治への関わり方 | くらしと政治', dietday: '国会の1日（中継と要約） | くらしと政治', publictopics: '国民の話題 | くらしと政治', topicbox: 'トピック箱 | くらしと政治',
};

const $ = (id) => document.getElementById(id);
const fmt = (n) => Math.round(n).toLocaleString('ja-JP');
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => (
  { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const catName = (n) => CATEGORIES[n - 1].name;
const fmtDate = (iso) => {
  const [y, m, d] = iso.split('-').map(Number);
  return y + '年' + m + '月' + d + '日';
};
/* 検索の共通部品（政治家・台帳・関係図）。空白で分けた言葉すべてが
   含まれる場合に一致し、カタカナはひらがなに寄せて比べる。 */
const normalizeKanaQuery = (s) => String(s)
  .replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));
function matchesSearch(haystack, query) {
  const tokens = String(query || '').split(/[\s　]+/).filter(Boolean)
    .map(normalizeKanaQuery);
  if (!tokens.length) return true;
  const text = normalizeKanaQuery(String(haystack).replace(/\s+/g, ''));
  return tokens.every((t) => text.includes(t));
}
/* 保存の完了は浮く表示にせず、送信ボタンの直前に通常の文で残す
   （フォームの直上だと、ボタンから離れて画面の外になるため）。 */
function showSaveNotice(form, text) {
  if (!form) return;
  const btn = form.querySelector('button[type="submit"]');
  const anchor = btn || form;
  const prev = anchor.previousElementSibling;
  if (prev && prev.classList.contains('save-notice')) prev.remove();
  const p = document.createElement('p');
  p.className = 'note save-notice';
  p.setAttribute('aria-live', 'polite');
  anchor.before(p);
  requestAnimationFrame(() => { p.textContent = text; });
}

/* --- コメント欄（試作: この端末の localStorage のみに保存） --- */
const COMMENT_PREFIX = 'kurashi-comments-v1:';
function loadComments(pageId) {
  try {
    const raw = localStorage.getItem(COMMENT_PREFIX + pageId);
    const list = raw ? JSON.parse(raw) : [];
    return Array.isArray(list) ? list.filter((c) => c && typeof c.body === 'string') : [];
  } catch { return []; }
}
function saveComments(pageId, list) {
  try { localStorage.setItem(COMMENT_PREFIX + pageId, JSON.stringify(list)); return true; }
  catch { return false; }
}
function renderComments(box, pageId) {
  const list = loadComments(pageId);
  const items = list.map((c, i) => {
    const when = c.createdAt ? new Date(c.createdAt) : null;
    const whenText = when && !isNaN(when)
      ? when.getFullYear() + '年' + (when.getMonth() + 1) + '月' + when.getDate() + '日 ' +
        String(when.getHours()).padStart(2, '0') + ':' + String(when.getMinutes()).padStart(2, '0')
      : '';
    return '<article class="comment"><p class="comment-head"><b>' + esc(c.name || '名前なし') + '</b>' +
      (whenText ? '　<span class="note">' + esc(whenText) + '</span>' : '') + '</p>' +
      '<p class="comment-body">' + esc(c.body) + '</p>' +
      '<button type="button" class="comment-delete" data-delete="' + i + '">このコメントを削除</button></article>';
  }).join('');
  box.innerHTML =
    '<h2>このページへのコメント</h2>' +
    '<p class="comment-invite">質問や、分からないことでも大丈夫です。例：「負担割合ってどういう意味ですか」だけでも書けます。</p>' +
    '<p class="note">共有のコメントは、荒らしや個人情報への対応、削除や通報の仕組み、運用する人が要ります。それらがまだ用意できていないため、この端末にだけ保存され、他の人には見えません。意見は書いた人の声で、世論調査ではありません。</p>' +
    (list.length
      ? '<p class="note">この端末に保存されたコメント' + list.length + '件</p>' : '') +
    '<div class="comment-list">' + items + '</div>' +
    '<form class="comment-form" novalidate>' +
    '<label>表示名（任意・20文字まで）<input type="text" name="name" maxlength="20" autocomplete="off"></label>' +
    '<label><span class="comment-label-row"><span>コメント（500文字まで）</span>' +
    '<span class="comment-remaining-wrap">あと<span class="comment-remaining">500</span>文字</span></span>' +
    '<textarea name="body" maxlength="500" rows="4" required></textarea></label>' +
    '<p class="note">個人情報（住所・電話番号・学校名など）は書かないでください。</p>' +
    '<p class="note comment-error" role="alert" hidden></p>' +
    '<button type="submit" class="comment-submit">この端末に保存する</button>' +
    '<p class="note">共有を始める場合のルール（削除の基準・通報の仕組み）は、運用できる体制が用意できてから、始める前にここに示します。</p></form>';
  const bodyInput = box.querySelector('textarea[name="body"]');
  const remaining = box.querySelector('.comment-remaining');
  bodyInput.addEventListener('input', () => {
    remaining.textContent = String(500 - bodyInput.value.length);
  });
  box.querySelector('.comment-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const form = e.target;
    const body = form.elements.body.value.trim();
    const name = form.elements.name.value.trim().slice(0, 20);
    const error = box.querySelector('.comment-error');
    if (!body) {
      error.textContent = 'コメントを入力してください。';
      error.hidden = false;
      form.elements.body.focus();
      return;
    }
    const next = loadComments(pageId);
    next.push({ name, body: body.slice(0, 500), createdAt: new Date().toISOString() });
    if (!saveComments(pageId, next)) {
      error.textContent = '保存できませんでした。この端末の保存領域を確認してください。';
      error.hidden = false;
      return;
    }
    renderComments(box, pageId);
    const form2 = box.querySelector('.comment-form');
    showSaveNotice(form2, '保存しました（この端末のみ）。');
    form2.querySelector('button[type="submit"]').focus({ preventScroll: true });
  });
  box.querySelectorAll('[data-delete]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const index = Number(btn.dataset.delete);
      const next = loadComments(pageId);
      next.splice(index, 1);
      const ok = saveComments(pageId, next);
      renderComments(box, pageId);
      const form2 = box.querySelector('.comment-form');
      showSaveNotice(form2, ok ? '削除しました（この端末のみ）。'
        : '削除できませんでした。この端末の保存領域を確認してください。');
      const deletes = box.querySelectorAll('[data-delete]');
      (deletes[Math.min(index, deletes.length - 1)] ||
        form2.querySelector('button[type="submit"]')).focus({ preventScroll: true });
    });
  });
}
function mountComments() {
  document.querySelectorAll('[data-comments]').forEach((box) => {
    renderComments(box, box.dataset.comments);
  });
}


/* --- 国会の1日（中継リンクと会議ごとの要約） ---
   会議一覧は Update data が毎日取得する data/diet-meetings.json（メタデータのみ）。
   要約は発言内容を含むため自動マージ対象にせず、書いた担当とは別の担当が
   原典と照合したものだけを data/diet-summaries.json（meeting_url をキー）に
   置く設計。照合前は理由つきで
   「要約はまだありません」と表示する。取得できない時は、2026-12-23に公式APIで
   確認した実データの抜粋を表示し、その旨を明記する。 */
const DIET_LIVE_URL = {
  '衆議院': 'https://www.shugiintv.go.jp/',
  '参議院': 'https://www.webtv.sangiin.go.jp/webtv/',
};
const DIET_DAY_FALLBACK = {
  fetched_at: '2026-12-23T00:00:00+09:00',
  meetings: [
    { session: 222, house: '衆議院', meeting: '本会議', issue: '第12号', date: '2026-12-11', meeting_url: 'https://kokkai.ndl.go.jp/txt/122205254X01220261211' },
    { session: 222, house: '衆議院', meeting: '議院運営委員会', issue: '第12号', date: '2026-12-11', meeting_url: 'https://kokkai.ndl.go.jp/txt/122204024X01220261211' },
    { session: 222, house: '参議院', meeting: '決算委員会', issue: '第1号', date: '2026-12-11', meeting_url: 'https://kokkai.ndl.go.jp/txt/122214103X00120261211' },
  ],
};
/* 要約は data/diet-summaries.json だけを正とする。取得できない時に
   古い例を出すと誤りが戻るため、予備の例は置かない（二重管理の解消）。 */
let dietDayLoaded = false;
async function renderDietDay() {
  const list = $('dietDayList');
  const fresh = $('dietDayFreshness');
  if (!list || dietDayLoaded) return;
  dietDayLoaded = true;
  let data = null;
  let summaries = {};
  try {
    const res = await fetch('data/diet-meetings.json', { signal: AbortSignal.timeout(4000) });
    if (res.ok) data = await res.json();
  } catch { /* 取得できない時は確認済み抜粋を表示する */ }
  try {
    const res = await fetch('data/diet-summaries.json', { signal: AbortSignal.timeout(4000) });
    if (res.ok) summaries = (await res.json()).summaries || {};
  } catch { /* 要約ファイルがなければ全件「まだありません」 */ }
  const isFallback = !data || !Array.isArray(data.meetings) || !data.meetings.length;
  if (isFallback) data = DIET_DAY_FALLBACK;
  const meetings = [...data.meetings].sort((a, b) =>
    (a.date < b.date ? 1 : a.date > b.date ? -1 : 0) ||
    ((a.meeting === '本会議' ? 0 : 1) - (b.meeting === '本会議' ? 0 : 1)));
  const latest = meetings[0].date;
  const today = new Date();
  const lagDays = Math.max(0, Math.round(
    (new Date(today.getFullYear(), today.getMonth(), today.getDate()) - new Date(latest + 'T00:00:00')) / 86400000));
  fresh.textContent = '会議録に収録済みの最新は' + fmtDate(latest) + 'の会議です（今日から' + lagDays + '日前）。' +
    '理由は、会議録が公開まで時間がかかるためです。その日の様子は上の公式中継で見てください。' +
    (isFallback ? '自動取得した一覧をまだ読み込めていないため、2026年12月23日に公式APIで確認した抜粋を表示しています。' : '');
  const byDate = new Map();
  for (const m of meetings) {
    if (!byDate.has(m.date)) byDate.set(m.date, []);
    byDate.get(m.date).push(m);
  }
  /* 収録した全日分を保持し、直近3日から「もっと前の日を見る」で
     3日ずつ遡れるようにする。収録の始まりより前は無いことを、
     最古の日付と件数で正直に示す（遡及取得はしていない）。 */
  const days = [...byDate.entries()];
  const oldest = days[days.length - 1][0];
  let shownDays = 0;
  let unsummarizedShown = false;
  const dayHtml = ([date, items]) => {
    const summarized = items.filter((m) => summaries[m.meeting_url]).length;
    return '<div class="diet-day"><h4>' + fmtDate(date) + 'の会議（' + items.length +
      '件・要約あり' + summarized + '件）</h4>' +
      items.map((m) => {
        const sum = summaries[m.meeting_url];
        const live = DIET_LIVE_URL[m.house];
        let summaryHtml;
        if (sum) {
          summaryHtml = '<p class="note">要約（AI作成・' + esc(sum.created || '') + '作成・' +
            (sum.checked
              ? '別の担当が原典と照合済み' + (sum.checked_at ? '・照合日' + esc(sum.checked_at) : '')
              : '照合はまだ') + '）</p>' +
            '<ul class="plain-list">' + sum.points.map((p) => '<li>' + esc(p) + '</li>').join('') + '</ul>' +
            (sum.unknown ? '<p class="note">分からないこと：' + esc(sum.unknown) + '</p>' : '');
        } else if (!unsummarizedShown) {
          // 理由の全文は最初の1件だけ。以降は同じ文の繰り返しを避けて短くする。
          unsummarizedShown = true;
          summaryHtml = '<p class="note">要約はまだありません。理由は、要約は会議録の公開後に作り、公開前に書いた担当とは別の担当が原典と照合するためです（数字・固有名詞・出典・討論者の立場）。</p>';
        } else {
          summaryHtml = '<p class="note">要約はまだありません。</p>';
        }
        return '<article class="diet-meeting">' +
          '<p class="diet-meeting-name">' + esc(m.house || '') + '　' + esc(m.meeting || '') +
          (m.issue ? '（' + esc(m.issue) + '）' : '') + '</p>' +
          summaryHtml +
          '<div class="guide-links">' +
          (m.meeting_url ? '<a class="detail-link" href="' + esc(m.meeting_url) + '" target="_blank" rel="noopener">会議録の原文 ↗</a>' : '') +
          (live ? '<a class="detail-link" href="' + live + '" target="_blank" rel="noopener">' + esc(m.house) + 'の中継・過去の映像（公式）↗</a>' : '') +
          '</div></article>';
      }).join('') + '</div>';
  };
  const endNote = '<p class="note">収録しているのはここまでです（' + fmtDate(oldest) +
    '〜）。それより前は公式サイトで探せます。</p>';
  const sourceNote = isFallback
    ? '<p class="note">出典：国会会議録検索システム（国立国会図書館）の公式API。表示は2026年12月23日に確認した抜粋です。</p>'
    : '<p class="note">出典：国会会議録検索システム（国立国会図書館）の公式API。収録範囲は' +
      fmtDate(oldest) + '〜' + fmtDate(latest) + 'の全' + days.length + '日・' + meetings.length + '件です。</p>';
  shownDays = Math.min(3, days.length);
  list.innerHTML = days.slice(0, shownDays).map(dayHtml).join('') +
    (isFallback || shownDays >= days.length ? (isFallback ? '' : endNote) : '') +
    sourceNote;
  if (!isFallback && shownDays < days.length) {
    const more = document.createElement('button');
    more.type = 'button';
    more.className = 'detail-link';
    const updateMore = () => {
      more.textContent = 'もっと前の日を見る（残り' + (days.length - shownDays) +
        '日分、最古は' + fmtDate(oldest) + '）↓';
    };
    updateMore();
    // 出典注記の直前に置き、追加分はボタンの直前に差し込む。
    list.lastElementChild.before(more);
    more.addEventListener('click', () => {
      const next = days.slice(shownDays, shownDays + 3);
      const firstNewIndex = shownDays;
      shownDays += next.length;
      more.insertAdjacentHTML('beforebegin', next.map(dayHtml).join(''));
      if (shownDays >= days.length) {
        more.insertAdjacentHTML('beforebegin', endNote);
        more.remove();
      } else {
        updateMore();
      }
      const heading = list.querySelectorAll('.diet-day h4')[firstNewIndex];
      if (heading) {
        heading.scrollIntoView({ block: 'start' });
        focusHeading(heading);
      }
    });
  }
}

/* --- 画面遷移（ハッシュで深いリンクと戻るボタンに対応） ---
   #topic/topic-seats 、#category/11 のように対象IDも持てる。旧 #diet は台帳を表示する。 */
let currentTopicId = null;
let currentCategoryIndex = null;

function parseHash() {
  const raw = location.hash.replace('#', '');
  const [name, param] = raw.split('/');
  if (name === 'diet') return { name: 'ledger', param: null };
  return { name: VIEWS.includes(name) ? name : 'home', param: param || null };
}

// 見出しへフォーカスを移す（画面遷移・目次ジャンプで読み上げ位置を合わせる）。
function focusHeading(el) {
  el.setAttribute('tabindex', '-1');
  el.focus({ preventScroll: true });
}
function go(name, { focus = true, param = null, push = true } = {}) {
  if (name === 'diet') name = 'ledger';
  if (!VIEWS.includes(name)) name = 'home';
  if (name === 'topic') {
    currentTopicId = TOPICS[param] ? param : (currentTopicId || 'topic-medical');
    param = currentTopicId;
    renderTopic(currentTopicId);
  }
  if (name === 'category') {
    const idx = Number(param);
    currentCategoryIndex = (idx >= 1 && idx <= CATEGORIES.length) ? idx - 1
      : (currentCategoryIndex !== null ? currentCategoryIndex : 0);
    param = String(currentCategoryIndex + 1);
    renderCategory(currentCategoryIndex);
  }
  if (name === 'dietday') renderDietDay();
  if (name === 'politicians') loadPoliticians();
  document.querySelectorAll('.view').forEach((v) =>
    v.classList.toggle('active', v.id === 'view-' + name));
  document.querySelectorAll('#siteNav button[data-view]').forEach((b) => {
    if (b.dataset.view === name) b.setAttribute('aria-current', 'page');
    else b.removeAttribute('aria-current');
  });
  document.title = name === 'topic' ? TOPICS[currentTopicId].title + ' | くらしと政治'
    : name === 'category' ? CATEGORIES[currentCategoryIndex].name + ' | くらしと政治'
    : TITLES[name];
  closeMenu();
  const hash = '#' + name + (param ? '/' + param : '');
  if (push && location.hash !== hash) history.pushState(null, '', hash);
  if (focus) {
    const heading = document.querySelector('#view-' + name + ' h1, #view-' + name + ' .page-title');
    if (heading) focusHeading(heading);
  }
  window.scrollTo({ top: 0, behavior: 'instant' });
}
window.addEventListener('popstate', () => {
  const { name, param } = parseHash();
  go(name, { focus: false, param, push: false });
});
window.addEventListener('hashchange', () => {
  const { name, param } = parseHash();
  const expected = '#' + name + (param ? '/' + param : '');
  if (location.hash === expected || location.hash === '#diet') {
    go(name, { focus: false, param, push: false });
  }
});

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
  if (e.key === 'Escape' && siteNav.classList.contains('open')) {
    closeMenu();
    menuToggle.focus({ preventScroll: true });
  }
});

document.addEventListener('click', (e) => {
  if (siteNav.classList.contains('open') && !e.target.closest('header')) closeMenu();
  const navBtn = e.target.closest('#siteNav button[data-view]');
  if (navBtn) { go(navBtn.dataset.view); return; }
  const scrollHome = e.target.closest('[data-scroll-home]');
  if (scrollHome) {
    const el = $(scrollHome.dataset.scrollHome);
    if (el) {
      el.scrollIntoView({ block: 'start' });
      const heading = el.querySelector('h2');
      if (heading) focusHeading(heading);
    }
    return;
  }
  const jump = e.target.closest('[data-jump]');
  if (jump) {
    const target = document.getElementById(jump.dataset.jump);
    if (target) target.scrollIntoView({ block: 'start' });
    return;
  }
  const openMethod = e.target.closest('[data-open-method]');
  if (openMethod) {
    const method = document.getElementById(openMethod.dataset.openMethod);
    if (method) { method.open = true; method.scrollIntoView({ block: 'start' }); }
    return;
  }
  const openGuide = e.target.closest('[data-open-guide]');
  if (openGuide) {
    go('category', { param: '10' });
    const guide = document.querySelector('details[data-guide="' + openGuide.dataset.openGuide + '"]');
    if (guide) {
      guide.open = true;
      guide.scrollIntoView({ block: 'start' });
      const summary = guide.querySelector('summary');
      if (summary) summary.focus({ preventScroll: true });
    }
    return;
  }
  const removeTheme = e.target.closest('[data-remove-theme]');
  if (removeTheme) {
    ledgerFilter.theme = 'all';
    ledgerFilter.themeName = '';
    renderLedgerFilters();
    renderLedger();
    $('ledgerFilterToggle').focus({ preventScroll: true });
    return;
  }
  const resetBtn = e.target.closest('[data-reset-ledger]');
  if (resetBtn) { resetLedgerFilters(); return; }
  const goBtn = e.target.closest('[data-go]');
  if (!goBtn) return;
  const target = goBtn.dataset.go;
  if (target === 'topic') { go('topic', { param: goBtn.dataset.topicId }); return; }
  if (target === 'category') { go('category', { param: String(Number(goBtn.dataset.cat) + 1) }); return; }
  if (target === 'ledger') {
    if (goBtn.dataset.ledgerTheme !== undefined) {
      setLedgerTheme(goBtn.dataset.ledgerTheme, goBtn.dataset.ledgerThemeName || '');
    } else if (goBtn.dataset.ledgerCat !== undefined) {
      ledgerFilter.theme = 'all'; ledgerFilter.themeName = '';
      setLedgerFilter('cat', goBtn.dataset.ledgerCat);
    } else if (goBtn.dataset.openCriteria !== undefined) {
      go('ledger');
      const criteria = $('selectionCriteria');
      if (criteria) {
        criteria.open = true;
        criteria.scrollIntoView({ block: 'start' });
        const summary = criteria.querySelector('summary');
        if (summary) focusHeading(summary);
      }
      return;
    }
    go('ledger');
    return;
  }
  go(target);
  if (goBtn.dataset.scrollTo) {
    const el = $(goBtn.dataset.scrollTo);
    if (el) el.scrollIntoView({ block: 'start' });
  }
});

/* --- 生活テーマ12分類 --- */
const CAT_NAME_HTML = {
  'お金と仕事': 'お金と<wbr>仕事', '住まいと暮らし': '住まいと<wbr>暮らし',
  '健康と安心': '健康と<wbr>安心', '子育てと教育': '子育てと<wbr>教育',
  '老後と家族': '老後と<wbr>家族', '移動と地域': '移動と<wbr>地域',
  '安全と災害': '安全と<wbr>災害', 'デジタルと情報': 'デジタルと<wbr>情報',
  '環境とエネルギー': '環境と<wbr>エネルギー', '選挙と参加': '選挙と<wbr>参加',
  '外交と戦争・平和': '外交と<wbr>戦争・平和', '憲法と国の仕組み': '憲法と<wbr>国の仕組み',
};
function wbrHtml(table, text) {
  return table[text] || esc(text);
}
function catNameHtml(name) {
  return wbrHtml(CAT_NAME_HTML, name);
}
/* サブ表示は「・」の後でのみ折れるよう、語＋「・」を折れない単位にする */
function subHtml(sub) {
  const words = sub.split('・');
  return words.map((w, i) =>
    '<span class="sub-chunk">' + esc(w) + (i < words.length - 1 ? '・' : '') + '</span>').join('');
}
const TITLE_HTML = {
  '医療費の負担割合をどうするか': '医療費の<wbr>負担割合を<wbr>どうするか',
  '給料から引かれる金額をどうするか': '給料から<wbr>引かれる金額を<wbr>どうするか',
  '子育て支援の金額と開始時期': '子育て支援の<wbr>金額と開始時期',
  '議員の人数と選挙区は、誰がどう決めるのか': '議員の人数と選挙区は、<wbr>誰がどう決めるのか',
  '戦争と平和について、国会で何が決められているか': '戦争と平和について、<wbr>国会で何が<wbr>決められているか',
  '国のお金はどこにいくら配られるか': '国のお金は<wbr>どこにいくら<wbr>配られるか',
  '日本で暮らす外国人のルール': '日本で暮らす<wbr>外国人のルール',
  '国会の運営に関する事項': '国会の運営に<wbr>関する事項',
  '憲法はどう変えられるのか': '憲法は<wbr>どう変えられるのか',
  '天皇と皇室の仕事と費用は、どう決まっているか': '天皇と皇室の<wbr>仕事と費用は、<wbr>どう決まっているか',
  '地震・台風・水害への備えをどうするか': '地震・台風・水害への<wbr>備えをどうするか',
  '家賃と住まいの支援をどうするか': '家賃と住まいの<wbr>支援をどうするか',
};
function titleHtml(title) {
  return wbrHtml(TITLE_HTML, title);
}
const THEME_NAME_HTML = {
  '借金と国のお金（国の予算はどこにいくら配られるか）': '借金と国のお金（国の予算は<wbr>どこにいくら配られるか）',
  '会社とお店を支えるルール': '会社とお店を<wbr>支えるルール',
  '食べもの（作る人の支援・食料自給を含む）': '食べもの（作る人の支援・<wbr>食料自給を含む）',
  'お金に困った時（使える制度と相談先）': 'お金に困った時（使える制度と<wbr>相談先）',
  '意見を伝える（請願の仕組みを含む）': '意見を伝える（請願の仕組みを<wbr>含む）',
  '国会で今起きていること（議論の一覧）': '国会で今起きていること（議論の<wbr>一覧）',
  '外国との関係をどう決めるか（外交・条約・国際協力）': '外国との関係をどう決めるか（外交・<wbr>条約・国際協力）',
  '日本で暮らす外国人のルール': '日本で暮らす<wbr>外国人のルール',
  '戦争と平和（何が決められているか）': '戦争と平和（何が<wbr>決められているか）',
};
function themeNameHtml(name) {
  return wbrHtml(THEME_NAME_HTML, name);
}
function renderCats(id) {
  /* 12分類すべて同じ見た目・同じ矢印にする。優先は並び順だけで示し、
     ラベルや色の差で他を「ページがない」ように見せない（2026-12-20 本人指摘）。 */
  $(id).innerHTML = CATEGORIES.map((c, i) =>
    '<button type="button" class="cat" data-go="category" data-cat="' + i + '">' +
    '<span class="cat-top"><b>' + catNameHtml(c.name) + '</b></span>' +
    '<span class="cat-bottom"><span class="cat-sub">' + subHtml(c.sub) + '</span>' +
    '<span class="cat-open" aria-hidden="true">→</span></span>' +
    '</button>').join('');
}
renderCats('catGrid');
renderCats('catGrid2');

/* 次の選挙まであと何日かは、固定文で書かず表示日に計算する。
   投票日を過ぎたら出さない（古い「あと○日」を残さない）。 */
(function renderElectionDaysLeft() {
  const el = $('electionDaysLeft');
  if (!el) return;
  const votingDays = [new Date(2027, 3, 11), new Date(2027, 3, 25)];
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const next = votingDays.find((d) => d >= today);
  if (!next) { el.textContent = ''; return; }
  const days = Math.round((next - today) / 86400000);
  el.textContent = days === 0 ? '今日が投票日です・' : 'あと' + days + '日・';
})();

/* 決まっている仕組みの説明（ガイド）。金額・締切は自治体・学校・年度で変わるため固定表示しない。 */
const GUIDES = {
  school: {
    title: '保育園と学校の仕組み（決まっていること）',
    body: '<p>国の制度では、利用の区分として1号・2号・3号の認定があります。保育の時間は標準時間で最長11時間、短時間で最長8時間です。2号・3号は、市区町村が希望と保育の必要性の程度を踏まえて利用調整をします。保育料は、認定の区分と保護者の所得に応じて、国が定める上限の範囲内で市区町村が定めます。</p>' +
      '<p>幼児教育・保育の無償化では、3〜5歳児クラスは無料（制度の対象外の幼稚園は月2.8万円まで）、0〜2歳児クラスは住民税非課税世帯が無料です。預かり保育は最大で月1.23万円、認可外の施設は3〜5歳で月4.03万円まで、0〜2歳（住民税非課税世帯）で月4.57万円までが上限です。条件があるため、自分の場合は市区町村の案内で確認してください。</p>' +
      '<p>保育園の申込みの時期、入れるかどうかの決め方、保育料の実額は、住んでいる市区町村ごとに違います。小学校入学の手続きも、お住まいの市区町村の教育委員会の案内で確認してください。時期は自治体で違うため、ここでは固定して書きません。</p>' +
      '<p class="note">出典（2026年12月23日確認）：<a href="https://www.cfa.go.jp/policies/kokoseido/sukusuku" target="_blank" rel="noopener">こども家庭庁「よくわかる『子ども・子育て支援新制度』」↗</a>　<a href="https://www.cfa.go.jp/policies/kokoseido/mushouka/about" target="_blank" rel="noopener">こども家庭庁「幼児教育・保育の無償化について」↗</a></p>',
  },
  scholarship: {
    title: '大学と奨学金の仕組み',
    body: '<p>高等教育の修学支援新制度は、授業料等の減免と給付型奨学金を組み合わせた制度です。高校生は、進学する前年の春頃から、在籍する学校を通じて日本学生支援機構へ予約採用を申し込みます。学力と家計の基準があり、時期と方法は学校で異なります。金額や年収の目安は区分と世帯の構成で変わるため、ここでは固定して書きません。学校の窓口で確認してください。</p>' +
      '<p class="note">公式案内：<a href="https://www.mext.go.jp/kyufu/high-school/index.html" target="_blank" rel="noopener">文部科学省「高等教育の修学支援新制度（高校生の皆さんへ）」↗</a></p>',
  },
  pension: {
    title: '年金の仕組み（決まっていること）',
    body: '<p>年金の目安（2026年度、日本年金機構）：老齢基礎年金は、40年間保険料を納めた場合の満額で月70,608円です（昭和31年4月1日以前生まれは月70,408円）。納めた期間などで実際の額は変わります。</p>' +
      '<p>夫婦2人分の標準的な年金額は月237,279円とされています（2026年度）。これは平均的な収入で40年間働いた場合のモデルで、受け取っている人の平均ではありません。</p>' +
      '<p class="note">出典：<a href="https://www.nenkin.go.jp/oshirase/taisetu/kojin/2026/202604/0401.html" target="_blank" rel="noopener">日本年金機構「令和8年4月分からの年金額等について」↗</a></p>',
  },
};
function themeLedgerCount(themeId) {
  return LEDGER.filter((item) => item.themeId === themeId).length;
}
function renderCategory(index) {
  const c = CATEGORIES[index];
  $('catDetailTitle').innerHTML = catNameHtml(c.name);
  $('catDetailSub').innerHTML = subHtml(c.sub);
  const preparedCount = c.themes.filter((t) => t.kind === 'prepared').length;
  $('catThemeNote').textContent =
    '国会の議論の詳細、台帳の件数、決まっている仕組みの説明、まだ準備中のものがあります。' +
    'この分類では' + c.themes.length + '件中' + preparedCount + '件が準備中です。理由は、公式情報を確認して説明を作る作業が終わっていないからです。';
  $('catThemes').innerHTML = c.themes.map((theme) => {
    const nameSpan = '<span class="theme-name">' + themeNameHtml(theme.name) + '</span>';
    let row;
    if (theme.kind === 'detail') {
      row = '<button type="button" class="theme-row" data-go="topic" data-topic-id="' + esc(theme.topicId) + '">' +
        nameSpan + '<span class="theme-action">詳細を見る →</span></button>';
    } else if (theme.kind === 'ledger') {
      row = '<button type="button" class="theme-row" data-go="ledger" data-ledger-theme="' + esc(theme.id) +
        '" data-ledger-theme-name="' + esc(theme.name) + '">' +
        nameSpan + '<span class="theme-action">台帳に' + themeLedgerCount(theme.id) + '件 →</span></button>';
    } else if (theme.kind === 'list') {
      row = '<button type="button" class="theme-row" data-go="politicians">' +
        nameSpan + '<span class="theme-action">一覧で探す →</span></button>';
    } else if (theme.kind === 'all-ledger') {
      row = '<button type="button" class="theme-row" data-go="ledger">' +
        nameSpan + '<span class="theme-action">台帳を見る →</span></button>';
    } else if (theme.kind === 'records') {
      row = '<button type="button" class="theme-row" data-go="records">' +
        nameSpan + '<span class="theme-action">記録を見る →</span></button>';
    } else if (theme.kind === 'participate') {
      row = '<button type="button" class="theme-row" data-go="participate">' +
        nameSpan + '<span class="theme-action">経路を見る →</span></button>';
    } else if (theme.kind === 'guide-page') {
      row = '<button type="button" class="theme-row" data-go="voting">' +
        nameSpan + '<span class="theme-action">仕組みを見る →</span></button>';
    } else if (theme.kind === 'guide') {
      const guide = GUIDES[theme.guideId];
      row = '<details class="guide-note" data-guide="' + esc(theme.guideId) + '">' +
        '<summary class="theme-row">' + nameSpan +
        '<span class="theme-action">仕組みを開いて読む ↓</span></summary>' +
        '<div class="guide-body"><h4>' + esc(guide.title) + '</h4>' + guide.body + '</div></details>';
    } else {
      row = '<div class="theme-row is-prepared" aria-disabled="true">' +
        nameSpan + '<span class="theme-action">準備中</span><span class="theme-unknown">公式情報を確認して説明を作る作業が終わっていません</span></div>';
    }
    if (theme.id === 'constitution') {
      row += '<details class="constitution-note"><summary>憲法を変える手続き（決まっていること）</summary>' +
        '<p>憲法を変えるには、国会の衆議院と参議院のそれぞれで、全議員の3分の2以上の賛成で発議し、国民投票で過半数の賛成が必要です。何をどう変えるかという論点は、台帳の議論で確認できます。</p>' +
        '<p class="note">出典：日本国憲法第96条　<a href="https://laws.e-gov.go.jp/law/321CONSTITUTION?occasion_date=20250704" target="_blank" rel="noopener">e-Gov法令検索で原文を見る ↗</a></p></details>';
    }
    return '<li>' + row + '</li>';
  }).join('');
  const related = $('catRelated');
  if (c.view === 'politicians') {
    related.innerHTML = '<button type="button" class="detail-link" data-go="politicians">政治家一覧を見る →</button>';
  } else if (c.view) {
    related.innerHTML = '<button type="button" class="detail-link" data-go="' + c.view + '">' +
      esc(c.name) + 'の数字・一覧を見る →</button>';
  } else {
    related.innerHTML = '';
  }
  document.querySelectorAll('#catThemes details.guide-note').forEach((guide) => {
    guide.addEventListener('toggle', () => {
      const action = guide.querySelector('.theme-action');
      if (action) action.textContent = guide.open ? '閉じる ↑' : '仕組みを開いて読む ↓';
    });
  });
  $('catLedgerLink').dataset.ledgerCat = String(index + 1);
  renderComments($('catComments'), 'category-' + (index + 1));
}

/* --- 税金・社会保険料シミュレーター ---
   料率と計算式の値は data/numbers.json（数字と計算式の台帳）で管理する。
   ここにある NUMBERS は、台帳を読めない時のための同じ値の写し。
   台帳を読めたら loadExternalData が NUMBERS を差し替えて再計算する。
   簡略化: 標準報酬月額の等級・賞与・扶養・自治体の違いは入れていない。 */
let NUMBERS = {
  parameters: {
    health_insurance_employee_rate: 0.04925,
    child_support_employee_rate: 0.00115,
    pension_employee_rate: 0.0915,
    pension_standard_remuneration_cap_monthly: 650000,
    employment_insurance_employee_rate: 0.005,
    resident_tax_rate: 0.10,
    resident_tax_flat_annual: 5000,
    reconstruction_surtax_rate: 0.021,
    resident_basic_deduction: 430000,
  },
  salary_deduction_brackets_2026: [
    { up_to: 2200000, flat: 740000 },
    { up_to: 3600000, rate: 0.30, plus: 80000 },
    { up_to: 6600000, rate: 0.20, plus: 440000 },
    { up_to: 8500000, rate: 0.10, plus: 1100000 },
    { up_to: null, flat: 1950000 },
  ],
  basic_deduction_2026: [
    { total_income_up_to: 4890000, amount: 1040000 },
    { total_income_up_to: 6550000, amount: 670000 },
    { total_income_up_to: 23500000, amount: 620000 },
    { total_income_up_to: null, amount: 480000 },
  ],
  income_tax_brackets: [
    { up_to: 1949000, rate: 0.05, deduction: 0 },
    { up_to: 3299000, rate: 0.10, deduction: 97500 },
    { up_to: 6949000, rate: 0.20, deduction: 427500 },
    { up_to: 8999000, rate: 0.23, deduction: 636000 },
    { up_to: 17999000, rate: 0.33, deduction: 1536000 },
    { up_to: 39999000, rate: 0.40, deduction: 2796000 },
    { up_to: null, rate: 0.45, deduction: 4796000 },
  ],
  national_budget_2026: {"label": "令和8年度（2026年度）一般会計・補正予算（第1号）成立後の予算", "status": "2026年6月5日に補正予算（第1号）が成立した後の計画額。決算ではない", "total_oku_yen": 1254228, "expenditure": [{"id": "social_security", "label": "社会保障関係費", "amount_oku_yen": 390559, "color": "#211a16", "note": "年金・医療・介護・少子化対策などへの国の負担。社会保障給付全体ではない"}, {"id": "debt_service", "label": "国債費", "amount_oku_yen": 312758, "color": "#8a7f76", "note": "過去に発行した国債の返済と利払い"}, {"id": "local_allocation", "label": "地方交付税交付金等", "amount_oku_yen": 208778, "color": "#b8aa9d", "note": "地方自治体へ配る財源。配られた先の最終的な使い道はこの割合では分からない"}, {"id": "defense", "label": "防衛関係費", "amount_oku_yen": 89843, "color": "#3f3a36"}, {"id": "public_works", "label": "公共事業関係費", "amount_oku_yen": 61078, "color": "#7a6a53"}, {"id": "education_science", "label": "文教及び科学振興費", "amount_oku_yen": 60406, "color": "#c9b458"}, {"id": "other", "label": "その他", "amount_oku_yen": 130806, "color": "#cbbfae", "components": [{"label": "その他の事項経費（重点支援地方交付金の追加1,000億円を含む）", "amount_oku_yen": 62640}, {"label": "中東情勢等対応予備費", "amount_oku_yen": 25000}, {"label": "予備費", "amount_oku_yen": 15135}, {"label": "食料安定供給関係費", "amount_oku_yen": 12729}, {"label": "エネルギー対策費", "amount_oku_yen": 8001}, {"label": "経済協力費", "amount_oku_yen": 5108}, {"label": "中小企業対策費", "amount_oku_yen": 1700}, {"label": "恩給関係費", "amount_oku_yen": 493}]}], "revenue": [{"id": "tax_stamp", "label": "租税及び印紙収入", "amount_oku_yen": 837350, "color": "#211a16"}, {"id": "other_income", "label": "その他収入", "amount_oku_yen": 89902, "color": "#b8aa9d", "note": "この画面では中身の内訳まで示していない。理由は、内訳の公式表をまだ台帳に取り込んでいないため"}, {"id": "public_bonds", "label": "公債金（国債の発行）", "amount_oku_yen": 326975, "color": "#8a7f76"}], "rounding_note": "歳入の3項目を足すと125兆4,227億円で、公式総額125兆4,228億円と1億円違う。億円未満の四捨五入による差で、割合も合計が100.0%にならないことがある", "unknowns": ["第2次補正予算は2026年11月27日に財務省が編成中と説明しており、成立後の数字を確認できていないため含めていない", "2026年度はまだ終わっておらず決算が出ていないため、実際にいくら使われたかはまだ分からない", "予備費は使い道をあらかじめ決めずに置くお金なので、予算の時点では最終的な使い道が分からない"]}
};
function salaryDeduction(yen) {
  for (const b of NUMBERS.salary_deduction_brackets_2026) {
    if (b.up_to === null || yen <= b.up_to) {
      return b.flat !== undefined ? Math.min(b.flat, yen) : yen * b.rate + b.plus;
    }
  }
  return 1950000;
}
function basicDeduction(totalIncome) {
  for (const b of NUMBERS.basic_deduction_2026) {
    if (b.total_income_up_to === null || totalIncome <= b.total_income_up_to) return b.amount;
  }
  return 480000;
}
const BREAKDOWN_COLORS = {
  incomeTax: '#b03310', residentTax: '#dd6538',
  pension: '#6b5546', health: '#a89c92', childSupport: '#8a7360', employment: '#d8cfc7',
};
function calcTax(source) {
  const man = Number(source.value);
  const yen = man * 10000;
  $('income').value = man;
  $('homeIncome').value = man;
  $('incomeLabel').textContent = man + '万円';
  $('homeIncomeLabel').textContent = man + '万円';
  $('income').setAttribute('aria-valuetext', man + '万円');
  $('homeIncome').setAttribute('aria-valuetext', man + '万円');
  const P = NUMBERS.parameters;
  const health = yen * P.health_insurance_employee_rate;
  const childSupport = yen * P.child_support_employee_rate;
  const pension = Math.min(yen, P.pension_standard_remuneration_cap_monthly * 12) * P.pension_employee_rate;
  const employ = yen * P.employment_insurance_employee_rate;
  const social = health + childSupport + pension + employ;
  const salaryIncome = Math.max(0, yen - salaryDeduction(yen));
  const taxableIncome = Math.max(0, salaryIncome - social - basicDeduction(salaryIncome));
  const bracket = NUMBERS.income_tax_brackets.find(
    (b) => b.up_to === null || taxableIncome <= b.up_to);
  const incomeTax = Math.max(0, taxableIncome * bracket.rate - bracket.deduction) *
    (1 + P.reconstruction_surtax_rate);
  const residentTaxable = Math.max(0, salaryIncome - social - P.resident_basic_deduction);
  const resident = residentTaxable * P.resident_tax_rate + P.resident_tax_flat_annual;
  const rows = [
    { key: 'incomeTax', label: '所得税', kind: '税金', value: incomeTax },
    { key: 'residentTax', label: '住民税', kind: '税金', value: resident },
    { key: 'pension', label: '厚生年金保険料', kind: '社会保険料', value: pension },
    { key: 'health', label: '健康保険料', kind: '社会保険料', value: health },
    { key: 'childSupport', label: '子ども・子育て支援金', shortLabel: '子育て支援金', kind: '社会保険料と合わせて徴収', value: childSupport },
    { key: 'employment', label: '雇用保険料', kind: '社会保険料', value: employ },
  ];
  const total = rows.reduce((s, r) => s + r.value, 0);
  const taxTotal = incomeTax + resident;
  const pct = (v, base) => (base ? (v / base * 100).toFixed(1) : '0.0');
  $('totalPay').textContent = '年 約' + fmt(total / 10000) + '万円';
  $('homeTotalPay').textContent = '年 約' + fmt(total / 10000) + '万円';
  $('homeMonthlyPay').textContent =
    '月 約' + (Math.round(total / 12 / 1000) / 10) + '万円／手取り 年 約' +
    fmt((yen - total) / 10000) + '万円';
  $('monthlyPay').textContent =
    '月にすると約' + (Math.round(total / 12 / 1000) / 10) + '万円です。' +
    '手取りは年 約' + fmt((yen - total) / 10000) + '万円の概算です。' +
    '引かれる合計は年収の' + pct(total, yen) + '%で、そのうち税金が' + pct(taxTotal, total) +
    '%、社会保険料などが' + pct(total - taxTotal, total) + '%です。';
  const stackHtml = rows.map((r) =>
    '<span class="stack-seg" style="width:' + pct(r.value, total) + '%;background:' +
    BREAKDOWN_COLORS[r.key] + '"></span>').join('');
  $('homeStackBar').innerHTML = stackHtml;
  $('taxStackBar').innerHTML = stackHtml;
  const legendHtml = rows.map((r) =>
    '<li class="legend-item"><span class="legend-swatch" style="background:' +
    BREAKDOWN_COLORS[r.key] + '" aria-hidden="true"></span>' + esc(r.shortLabel || r.label) + ' ' +
    pct(r.value, total) + '%（年収の' + pct(r.value, yen) + '%）</li>').join('');
  $('homeStackLegend').innerHTML = legendHtml;
  /* トップでは棒の色が開かなくても分かるよう、上位3件だけ色見本つきで出す（全件はdetails内）。 */
  const topLabels = { pension: '厚生年金', health: '健康保険', incomeTax: '所得税', residentTax: '住民税' };
  $('homeStackTop').innerHTML = [...rows].sort((a, b) => b.value - a.value).slice(0, 3).map((r) =>
    '<li class="legend-item"><span class="legend-swatch" style="background:' +
    BREAKDOWN_COLORS[r.key] + '" aria-hidden="true"></span>' +
    esc(topLabels[r.key] || r.shortLabel || r.label) + ' ' + Math.round(r.value / total * 100) + '%</li>').join('');
  const tsl = $('taxStackLegend'); if (tsl) tsl.innerHTML = legendHtml;
  const max = total || 1;
  $('taxBars').innerHTML = rows.map((r) =>
    '<div class="bar-row"><div><span class="legend-swatch" style="background:' +
    BREAKDOWN_COLORS[r.key] + '" aria-hidden="true"></span> ' + esc(r.label) +
    '<span class="bar-kind">（' + esc(r.kind) + '）</span></div>' +
    '<div class="track" aria-hidden="true"><div class="fill" style="width:' +
    (r.value / max * 100).toFixed(1) + '%;background:' + BREAKDOWN_COLORS[r.key] + '"></div></div>' +
    '<div>年 約' + fmt(r.value / 10000) + '万円<br><span class="bar-pct">年収の' +
    pct(r.value, yen) + '%／合計の' + pct(r.value, total) + '%</span></div></div>').join('');
}

/* 国の使い道。個人の負担額には割合を掛けない。理由は、住民税と
   社会保険料が国の一般会計とは範囲が違い、一般財源は1対1で追えないため。 */
function budgetStackHtml(items,total){
  return items.map((x)=>{
    const pct=x.amount_oku_yen/total*100;
    return '<span class="stack-seg" style="width:'+pct+'%;background:'+x.color+'"></span>';
  }).join('');
}
function budgetLegendHtml(items,total){
  return items.map((x)=>{
    const pct=x.amount_oku_yen/total*100;
    const cho=(x.amount_oku_yen/10000).toFixed(1);
    const gloss={social_security:'（年金・医療・介護などへの国の負担）',debt_service:'（過去の借金の返済と利子）',local_allocation:'（自治体へ配るお金）',education_science:'（教育と科学）',other:'（予備費など）',tax_stamp:'（税金など）',public_bonds:'（国の借金）'}[x.id]||'';
    return '<li class="legend-item"><span class="legend-swatch" style="background:'+x.color+'" aria-hidden="true"></span>'+pct.toFixed(1)+'% '+esc(x.label)+gloss+'・'+cho+'兆円</li>';
  }).join('');
}
function renderBudgetUse(){
  const b=NUMBERS.national_budget_2026;
  if(!b) return;
  const total=b.total_oku_yen;
  const expBar=budgetStackHtml(b.expenditure,total);
  const expLegend=budgetLegendHtml(b.expenditure,total);
  /* 国の予算グラフは税金ページだけに置く。トップは1〜2行＋出典のみ（2026-12-24 トップ再設計）。 */
  if($('taxBudgetBar')) $('taxBudgetBar').innerHTML=expBar;
  if($('taxBudgetLegend')) $('taxBudgetLegend').innerHTML=expLegend;
  if($('taxRevenueBar')) $('taxRevenueBar').innerHTML=budgetStackHtml(b.revenue,total);
  if($('taxRevenueLegend')) $('taxRevenueLegend').innerHTML=budgetLegendHtml(b.revenue,total);
}
renderBudgetUse();

for (const id of ['income', 'homeIncome']) {
  $(id).addEventListener('input', (e) => calcTax(e.target));
  $(id).addEventListener('change', (e) => calcTax(e.target));
}
calcTax($('income'));

/* --- 選択ボタン群（aria-pressed で状態を示す） --- */
function chipGroup(containerId, items, initialIndex, onSelect) {
  const box = $(containerId);
  box.innerHTML = items.map((item, i) =>
    '<button type="button" class="chip" data-index="' + i + '" aria-pressed="' + (i === initialIndex) + '">' + esc(item[0]) + '</button>').join('');
  box.addEventListener('click', (e) => {
    const btn = e.target.closest('.chip');
    if (!btn) return;
    box.querySelectorAll('.chip').forEach((c) => c.setAttribute('aria-pressed', 'false'));
    btn.setAttribute('aria-pressed', 'true');
    onSelect(items[Number(btn.dataset.index)]);
  });
  return box;
}

/* --- 都道府県タイル地図（政治家一覧と家賃で共用） ---
   地図が苦手な人・小さい県を押しにくい人のために、一覧（select）も必ず並べる。
   選択は保存しない。 */
function renderTileMap(containerId, onSelect, decorate) {
  const box = $(containerId);
  box.innerHTML = PREFECTURES.map((p) => {
    const d = decorate ? decorate(p) : {};
    return '<button type="button" class="tile' + (p.short.length > 2 ? ' tile-long' : '') + '" data-pref="' + p.code + '"' +
      ' style="grid-column:' + (p.col + 1) + ';grid-row:' + (p.row + 1) +
      (d.bg ? ';background:' + d.bg : '') + (d.fg ? ';color:' + d.fg : '') + '"' +
      ' aria-pressed="false" aria-label="' + esc(p.name) + (d.label ? ' ' + esc(d.label) : '') + '">' +
      esc(p.short) + '</button>';
  }).join('');
  if (!box.dataset.bound) {
    box.dataset.bound = '1';
    box.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-pref]');
      if (btn && box._onSelect) box._onSelect(Number(btn.dataset.pref));
    });
  }
  box._onSelect = onSelect;
  return box;
}
function markTileSelected(containerId, code) {
  $(containerId).querySelectorAll('[data-pref]').forEach((btn) => {
    const selected = Number(btn.dataset.pref) === Number(code);
    btn.setAttribute('aria-pressed', String(selected));
    btn.classList.toggle('is-selected', selected);
  });
}
function fillPrefSelect(selectId, includeAll) {
  const regions = [...new Set(PREFECTURES.map((p) => p.region))];
  $(selectId).innerHTML =
    (includeAll ? '<option value="all">すべての都道府県</option>' : '') +
    regions.map((region) => '<optgroup label="' + esc(region) + '">' +
      PREFECTURES.filter((p) => p.region === region)
        .map((p) => '<option value="' + p.code + '">' + esc(p.name) + '</option>').join('') +
      '</optgroup>').join('');
}

/* --- 家賃コロプレス（サンプル値。色は朱色の濃淡、数値でも読める形にする） --- */
const RENT_BINS = [
  { max: 4.5, label: '4.5万円未満', bg: '#fdeee7', fg: '#211a16' },
  { max: 5.5, label: '4.5〜5.5万円', bg: '#f6c9b3', fg: '#211a16' },
  { max: 6.5, label: '5.5〜6.5万円', bg: '#ee9a76', fg: '#211a16' },
  { max: 7.5, label: '6.5〜7.5万円', bg: '#dd6538', fg: '#211a16' },
  { max: Infinity, label: '7.5万円以上', bg: '#b03310', fg: '#ffffff' },
];
const rentBin = (value) => RENT_BINS.find((b) => value < b.max) || RENT_BINS[RENT_BINS.length - 1];
let rentPrefCode = 13;
function selectRentPref(code) {
  rentPrefCode = Number(code);
  const p = prefByCode(rentPrefCode);
  markTileSelected('rentMap', rentPrefCode);
  $('rentPrefSelect').value = String(rentPrefCode);
  $('rentBig').textContent = '月 約' + p.rentSample.toFixed(1) + '万円';
  $('rentSelectedName').textContent = p.name + '（サンプル値）';
  $('rentNote').textContent = p.name + '・一人暮らし向けを想定したサンプル値です。広さ・築年数などの条件をそろえた統計をまだ確認できていないため、実際の家賃ではありません。';
}
renderTileMap('rentMap', selectRentPref, (p) => {
  const bin = rentBin(p.rentSample);
  return { bg: bin.bg, fg: bin.fg, label: '月 約' + p.rentSample.toFixed(1) + '万円（サンプル）' };
});
fillPrefSelect('rentPrefSelect', false);
$('rentPrefSelect').addEventListener('change', (e) => selectRentPref(e.target.value));
$('rentLegend').innerHTML = RENT_BINS.map((b) =>
  '<li class="legend-item"><span class="legend-swatch" style="background:' + b.bg + '" aria-hidden="true"></span>' +
  esc(b.label) + '</li>').join('');
$('rentTable').innerHTML = '<table><tr><th scope="col">都道府県</th><th scope="col">家賃（サンプル）</th></tr>' +
  PREFECTURES.slice().sort((x, y) => y.rentSample - x.rentSample)
    .map((p) => '<tr><td>' + esc(p.name) + '</td><td>月 約' + p.rentSample.toFixed(1) + '万円</td></tr>').join('') +
  '</table><p class="note">高い順。条件をそろえた統計をまだ確認できていないため、すべてサンプル値で実際の家賃ではありません。</p>';
selectRentPref(13);

$('landBars').innerHTML = LAND.map(([name, value]) =>
  '<div class="bar-row"><div>' + esc(name) + '</div>' +
  '<div class="track" aria-hidden="true"><div class="fill" style="width:' + (value / 4.2 * 100).toFixed(1) + '%"></div></div>' +
  '<div>前年比 +' + value + '%</div></div>').join('') +
  '<p class="note">サンプル値です。理由は、公式の地価データの利用手続きが終わっておらず、取り込めていないからです。</p>';

chipGroup('ageChips', AGES, 1, ([, rate]) => {
  $('copayBig').textContent = rate + '割';
  $('copayNote').textContent =
    '1万円の医療を受けた場合、窓口では' + fmt(rate * 1000) + '円です。' +
    '原則の割合で、所得の区分で変わる場合があります。';
});

/* --- 議論の一覧（台帳）（分類・状態・委員会・年月で絞り込み、月で区切る） --- */
const STATUS_WORDS = ['提出', '委員会で議論中', '本会議で議論中', '決まったこと', '決まらなかったこと', '継続審議'];
const STATUS_MEANINGS = [
  ['提出', '国会に出されたばかりで、まだ話し合いが始まっていないもの'],
  ['委員会で議論中', '担当の委員会（分野ごとに分かれた小さい会議）で話し合っている段階。まだ決まっていない'],
  ['本会議で議論中', '議員全員が集まる本会議で決める段階に来ているもの'],
  ['決まったこと', '採決などで決まったもの（実施の時期は別に書きます）'],
  ['決まらなかったこと', '否決されるなど、決まらなかったもの'],
  ['継続審議', '次の会期に議論を持ち越したもの'],
];
const ledgerFilter = { cat: 'all', committee: 'all', status: 'all', month: 'all', theme: 'all', themeName: '', query: '' };

function ledgerMonths() {
  return [...new Set(LEDGER.map((item) => item.date.slice(0, 7)))].sort().reverse();
}
function monthLabel(ym) {
  const [y, m] = ym.split('-').map(Number);
  return y + '年' + m + '月';
}

function renderLedgerScope() {
  const total = LEDGER.length;
  const other = LEDGER.filter((item) => item.cats.length === 0).length;
  const withDetail = LEDGER.filter((item) => item.topicId).length;
  $('ledgerRangeText').textContent = '試作のサンプル' + total + '件だけです。全部ではありません。国会の公式ページとまだつながっていないため、実際の議案はまだ載せられていません。';
  $('ledgerScope').innerHTML =
    '<p>その他・まだ分類していないもの：' + other + '件（' + total + '件中）／詳細ページあり：' +
    withDetail + '件／未作成：' + (total - withDetail) + '件</p>' +
    '<p>国会の運営に関するものは、暮らしの言葉の見出しが作れていないため、分類に入れず台帳にだけ置いています。詳細ページが未作成のものは、公式情報を確認して説明を作る作業が終わっていません。</p>' + '<p>国会公式ページとはまだつながっていません。つながった時は、対象の会期・種別（法律案・請願など、含むものと含まないもの）と最終確認日時をここに示します。</p>';
}

function ledgerConditionParts() {
  const parts = [];
  if (ledgerFilter.cat !== 'all') {
    parts.push('分類：' + (ledgerFilter.cat === 'other'
      ? 'その他・まだ分類していないもの' : catName(Number(ledgerFilter.cat))));
  }
  if (ledgerFilter.status !== 'all') parts.push('状態：' + ledgerFilter.status);
  if (ledgerFilter.committee !== 'all') parts.push('委員会：' + ledgerFilter.committee);
  if (ledgerFilter.month !== 'all') parts.push('年月：' + monthLabel(ledgerFilter.month));
  if (ledgerFilter.query) parts.push('言葉：' + ledgerFilter.query);
  return parts;
}
function ledgerConditionText() {
  const parts = [];
  if (ledgerFilter.theme !== 'all') parts.push('テーマ：' + ledgerFilter.themeName);
  parts.push(...ledgerConditionParts());
  return parts.length ? parts.join('／') : '絞り込み：なし';
}
function ledgerHasCondition() {
  return ledgerFilter.cat !== 'all' || ledgerFilter.committee !== 'all' ||
    ledgerFilter.status !== 'all' || ledgerFilter.month !== 'all' ||
    ledgerFilter.theme !== 'all' || ledgerFilter.query !== '';
}
function renderLedgerSummary() {
  const parts = ledgerConditionParts();
  let html = '';
  if (ledgerFilter.theme !== 'all') {
    html += '<span class="theme-condition">テーマ：' + esc(ledgerFilter.themeName) +
      ' <button type="button" class="inline-link theme-remove" data-remove-theme="1">この条件を外す</button></span>';
  }
  if (parts.length) html += (html ? '／' : '') + esc(parts.join('／'));
  if (!html) html = '絞り込み：なし';
  $('ledgerFilterSummary').innerHTML = html;
  $('ledgerFilterReset').hidden = !ledgerHasCondition();
  const toggle = $('ledgerFilterToggle');
  const open = !$('ledgerFilters').hidden;
  toggle.textContent = open ? '絞り込みを閉じる ↑'
    : ledgerHasCondition() ? '絞り込みを変える ↓' : '絞り込みを開く ↓';
  toggle.setAttribute('aria-expanded', String(open));
}

function renderLedgerFilters() {
  const groups = [
    ['cat', '分類', [['all', 'すべて'],
      ...CATEGORIES.map((c, i) => [String(i + 1), c.name]),
      ['other', 'その他・まだ分類していないもの']]],
    ['status', '状態', [['all', 'すべて'], ...STATUS_WORDS.map((w) => [w, w])]],
    ['committee', '委員会', [['all', 'すべて'],
      ...[...new Set(LEDGER.map((item) => item.committee))].map((c) => [c, c])]],
    ['month', '年月', [['all', 'すべて'], ...ledgerMonths().map((ym) => [ym, monthLabel(ym)])]],
  ];
  $('ledgerFilters').innerHTML =
    '<p class="note search-note">議員名・政党名ではまだ探せません。理由は、今のデータに名前が入っていないからです。</p>' +
    groups.map(([key, label, options]) =>
    '<div class="filter-group"><span class="filter-label" id="filterLabel-' + key + '">' + esc(label) + '</span>' +
    '<div class="controls filter-chips" role="group" aria-labelledby="filterLabel-' + key + '">' +
    options.map(([value, text]) =>
      '<button type="button" class="chip" data-filter="' + key + '" data-value="' + esc(value) +
      '" aria-pressed="' + (ledgerFilter[key] === value) + '">' + esc(text) + '</button>').join('') +
    '</div></div>').join('');
  renderLedgerSummary();
}
function setLedgerFilter(key, value) {
  ledgerFilter[key] = value;
  renderLedgerFilters();
  renderLedger();
}
function setLedgerTheme(themeId, themeName) {
  ledgerFilter.theme = themeId;
  ledgerFilter.themeName = themeName;
  ledgerFilter.cat = 'all';
  renderLedgerFilters();
  renderLedger();
}
function resetLedgerFilters() {
  ledgerFilter.cat = 'all';
  ledgerFilter.committee = 'all';
  ledgerFilter.status = 'all';
  ledgerFilter.month = 'all';
  ledgerFilter.theme = 'all';
  ledgerFilter.themeName = '';
  ledgerFilter.query = '';
  $('ledgerSearch').value = '';
  renderLedgerFilters();
  renderLedger();
  $('ledgerSearch').focus();
}
$('ledgerFilters').addEventListener('click', (e) => {
  const btn = e.target.closest('[data-filter]');
  if (!btn) return;
  const { filter, value } = btn.dataset;
  setLedgerFilter(filter, value);
  // 再描画で消えたチップと同じ条件のチップへフォーカスを戻す。
  const next = [...document.querySelectorAll('#ledgerFilters [data-filter]')]
    .find((c) => c.dataset.filter === filter && c.dataset.value === value);
  if (next) next.focus({ preventScroll: true });
});
$('ledgerFilterToggle').addEventListener('click', () => {
  const panel = $('ledgerFilters');
  panel.hidden = !panel.hidden;
  renderLedgerSummary();
});
$('ledgerFilterReset').addEventListener('click', resetLedgerFilters);
$('ledgerSearch').addEventListener('input', (e) => {
  ledgerFilter.query = e.target.value.trim();
  renderLedgerSummary();
  renderLedger();
});

function ledgerMatches(item) {
  if (ledgerFilter.theme !== 'all' && item.themeId !== ledgerFilter.theme) return false;
  if (ledgerFilter.cat === 'other' && item.cats.length !== 0) return false;
  if (ledgerFilter.cat !== 'all' && ledgerFilter.cat !== 'other' &&
      !item.cats.includes(Number(ledgerFilter.cat))) return false;
  if (ledgerFilter.committee !== 'all' && item.committee !== ledgerFilter.committee) return false;
  if (ledgerFilter.status !== 'all' && item.status !== ledgerFilter.status) return false;
  if (ledgerFilter.month !== 'all' && item.date.slice(0, 7) !== ledgerFilter.month) return false;
  if (ledgerFilter.query && !matchesSearch(
    [item.title, item.formal, item.committee, item.status,
      ...item.cats.map(catName)].join(' '), ledgerFilter.query)) return false;
  return true;
}

function renderLedger() {
  const items = LEDGER.filter(ledgerMatches)
    .slice().sort((a, b) => b.date.localeCompare(a.date));
  $('ledgerCount').textContent = 'この条件で' + items.length + '件（サンプル表示）';
  if (!items.length) {
    $('ledgerList').innerHTML = '<p class="note">この条件に当てはまるものはありません。現在の条件：' +
      esc(ledgerConditionText()) +
      '。議員名・政党名ではまだ探せません。理由は、今のデータに名前が入っていないからです。' +
      '　<button type="button" class="inline-link" data-reset-ledger="1">すべてに戻す</button></p>';
    return;
  }
  let html = '';
  let lastMonth = '';
  for (const item of items) {
    const ym = item.date.slice(0, 7);
    if (ym !== lastMonth) {
      html += '<h3 class="ledger-month">' + esc(monthLabel(ym)) + '</h3>';
      lastMonth = ym;
    }
    const catText = item.cats.length ? item.cats.map(catName).join('・') : 'その他・まだ分類していないもの';
    /* 詳細ページがある行は、トップのカードと同じく行全体が押せて右端に矢印。
       未作成の行は面を付けず、押せないことが見た目で分かる形にする。 */
    const body =
      '<span class="status' + (item.status === '決まったこと' ? '' : ' discuss') + '">' + esc(item.status) + '</span>' +
      '<span class="ledger-title">' + titleHtml(item.title) + '</span>' +
      '<span class="ledger-formal">正式な名前：' + esc(item.formal) + '</span>' +
      '<span class="impact">' + esc(item.impact) + '</span>' +
      '<span class="meta">分類：' + esc(catText) + '／委員会：' + esc(item.committee) +
      '／直近の動き：<span class="date-nowrap">' + esc(fmtDate(item.date)) + '</span></span>' +
      '<span class="meta">サンプル</span>';
    html += item.topicId
      ? '<button type="button" class="ledger-row is-link" data-go="topic" data-topic-id="' + esc(item.topicId) + '">' +
        '<span class="ledger-body">' + body +
        '</span>' +
        '<span class="card-open" aria-hidden="true">→</span></button>'
      : '<article class="ledger-row is-uncreated">' + body +
        '<span class="note">詳細ページは未作成です。原文へのリンクは、国会の公式ページとつながってから付けます。</span></article>';
  }
  $('ledgerList').innerHTML = html;
}
renderLedgerScope();
renderLedgerFilters();
renderLedger();
$('statusMeaningsBody').innerHTML = STATUS_MEANINGS.map(([word, meaning]) =>
  '<div><dt>' + esc(word) + '</dt><dd>' + esc(meaning) + '</dd></div>').join('');
$('ledgerScopeJump').addEventListener('click', () => {
  const scope = $('ledgerScopeDetail');
  const criteria = $('selectionCriteria');
  scope.open = true;
  criteria.open = true;
  scope.scrollIntoView({ block: 'start' });
  const summary = scope.querySelector('summary');
  if (summary) focusHeading(summary);
});

/* --- トピック詳細（固定した型） --- */
const TOPIC_SECTIONS = [
  ['what', '何が起きているか'], ['impact', '生活への影響'], ['progress', 'どこまで進んだか'],
  ['voices', '誰が何と言っているか'], ['next', '次に何が起きるか'], ['join', '参加の入口'],
  ['sources', '出典'], ['comments', 'コメント'],
];
function renderTopic(id) {
  const t = TOPICS[id];
  const catText = t.cats.map(catName).join('・');
  const steps = t.steps.map((step, i) =>
    '<li' + (i === t.currentStep ? ' class="current" aria-current="step"' : '') + '>' +
    esc(step) + (i === t.currentStep ? '（今ここ）' : '') + '</li>').join('');
  const parties = SAMPLE_PARTIES.map((p) =>
    '<article class="compare-block"><h4>' + esc(p.name) + '</h4><table>' +
    '<tr><th scope="row">立場の一文</th><td>' + esc(p.stance) + '</td></tr>' +
    '<tr><th scope="row">理由</th><td>' + esc(p.reason) + '</td></tr>' +
    '<tr><th scope="row">生活への影響の見方</th><td>' + esc(p.impact) + '</td></tr>' +
    '<tr><th scope="row">出典と日付</th><td>' + esc(p.source) + '</td></tr>' +
    '</table></article>').join('');
  const terms = t.terms.map(([word, definition]) =>
    '<details class="term"><summary>言葉：' + esc(word) + '</summary><p>' + esc(definition) + '</p></details>').join('') +
    '<p class="note">言葉の説明は形を示すサンプルです。公式の説明を確認して出典を付ける作業が終わっていないため、出典は付けられていません。</p>';
  const toc = TOPIC_SECTIONS.map(([key, label]) =>
    '<button type="button" class="toc-link" data-toc="' + key + '">' + esc(label) + ' ↓</button>').join('');
  $('topicDetail').innerHTML =
    '<h2 class="page-title">' + titleHtml(t.title) + '</h2>' +
    '<p class="ledger-formal">正式な名前：' + esc(t.formal) +
    '　<span class="status' + (t.status === '決まったこと' ? '' : ' discuss') + '">' + esc(t.status) + '</span></p>' +
    '<p class="note">分からない言葉があっても、そのまま読んで大丈夫です。言葉はその場で開けます。</p>' +
    '<div class="topic-summary" role="group" aria-label="要点">' +
    '<p><b>状態：</b>' + esc(t.summary.status) + '</p>' +
    '<p><b>影響：</b>' + esc(t.summary.impact) + '</p>' +
    '<p><b>次：</b>' + esc(t.summary.next) + '</p></div>' +
    '<nav class="topic-toc" aria-label="このページの目次">' + toc + '</nav>' +
    '<p class="meta topic-meta">分類：' + esc(catText) + '／委員会：' + esc(t.committee) +
    '／直近の動き：<span class="date-nowrap">' + esc(t.recent) + '</span>' +
    '／このページの最終更新：<span class="date-nowrap">' + esc(t.updated) + '</span>' +
    '／形を示すサンプルです。国会の公式情報とまだつながっていないため、出典は付けられていません</p>' +
    '<p class="note">このトピックを選んだ理由：' + esc(t.reason) + '</p>' +

    '<section class="topic-section" id="topic-sec-what"><h3 tabindex="-1">何が起きているか</h3>' +
    '<p>' + esc(t.what) + '</p>' + terms + '</section>' +

    '<section class="topic-section" id="topic-sec-impact"><h3 tabindex="-1">生活への影響</h3>' +
    (t.impactNote ? '<p class="note">' + esc(t.impactNote) + '</p>' : '') + '<table>' +
    t.impactRows.map(([k, v]) =>
      '<tr><th scope="row">' + esc(k) + '</th><td>' + esc(v) + '</td></tr>').join('') +
    '</table><p class="note">金額や時期が分からないものは、公式の案内で確認できていないため示していません。</p></section>' +

    '<section class="topic-section" id="topic-sec-progress"><h3 tabindex="-1">どこまで進んだか</h3>' +
    '<p class="note">法案が決まるまでの大まかな段階です（サンプル表示）。予算や条約など、衆議院の決定が優先されるものや、両院で意見が合わない時の話し合いなど、例外もあります。段階の定義は議論の一覧の「状態の言葉の意味」に書いています。</p>' +
    '<ol class="progress" aria-label="進み具合">' + steps + '</ol>' +
    '<h4>動きの記録</h4><ul class="history">' +
    t.history.map(([date, text]) =>
      '<li><span class="note date-nowrap">' + esc(date) + '</span>　' + esc(text) + '</li>').join('') +
    '</ul></section>' +

    '<section class="topic-section" id="topic-sec-voices"><h3 tabindex="-1">誰が何と言っているか</h3>' +
    '<p class="note">同じ項目・同じ条件で並べています。表示順は、議案の提出者を先に置き、その他は政党名の五十音順です（サンプル）。議員個人の発言は政党の公式見解と分けて表示します。</p>' +
    parties + '</section>' +

    '<section class="topic-section" id="topic-sec-next"><h3 tabindex="-1">次に何が起きるか</h3><p>' + esc(t.next) + '</p></section>' +

    '<section class="topic-section" id="topic-sec-join"><h3 tabindex="-1">参加の入口</h3>' +
    '<p>意見募集や自分の選挙区の議員への連絡先は、まだ置けていません。理由は、国会の公式情報とまだつながっていないからです。意見を伝える経路（請願・パブリックコメントなど）は「政治への関わり方」で読めます。送るかどうかは、あなたが決めることです。</p>' +
    '<button type="button" class="detail-link" data-go="participate">政治への関わり方を見る →</button>' +
    '<button type="button" class="detail-link" data-go="politicians">政治家一覧を見る →</button></section>' +

    '<section class="topic-section" id="topic-sec-sources"><h3 tabindex="-1">出典</h3>' +
    '<p>原文へのリンクはまだ置けていません。理由は、国会の公式情報とまだつながっていないからです。つながったら、国会公式（議案・会議録・委員会資料）、省庁公式、政党公式発表、議員本人の公式発信、報道の順に置きます。</p>' +
    '<button type="button" class="detail-link" data-go="ledger">国会の議論の一覧を見る →</button></section>';
  const commentsBox = $('topicComments');
  commentsBox.querySelector('h2')?.removeAttribute('id');
  renderComments(commentsBox, id);
  const commentsHeading = commentsBox.querySelector('h2');
  if (commentsHeading) { commentsHeading.id = 'topic-sec-comments'; commentsHeading.setAttribute('tabindex', '-1'); }
  $('topicDetail').querySelectorAll('[data-toc]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const key = btn.dataset.toc;
      const target = key === 'comments' ? $('topic-sec-comments')
        : document.querySelector('#topic-sec-' + key + ' h3');
      if (target) {
        target.scrollIntoView({ block: 'start' });
        target.focus({ preventScroll: true });
      }
    });
  });
}

/* --- 政治家一覧は遅延読み込み ---
   データ（710人）と描画コードは、政治家ページを開いた時だけ読む。
   トップしか見ない人に不要な重さを送らないため。 */
let politiciansScriptLoading = false;
function loadPoliticians() {
  if (window.__loadPoliticiansData) { window.__loadPoliticiansData(); return; }
  if (politiciansScriptLoading) return;
  politiciansScriptLoading = true;
  const script = document.createElement('script');
  script.src = 'assets/politicians.js?v=20261230-1';
  script.onload = () => { if (window.__loadPoliticiansData) window.__loadPoliticiansData(); };
  script.onerror = () => {
    politiciansScriptLoading = false;
    $('peopleMeta').textContent = '政治家一覧を読み込めませんでした。通信を確認して開き直してください。';
  };
  document.head.appendChild(script);
}

/* --- データ層: API → JSON → 内蔵サンプルの順に読む ---
   バックエンド（server/server.mjs）があればAPIから、静的配信では
   data/*.json から読み、どちらも読めなければ内蔵サンプルで表示する。
   APIの場所は index.html の meta[name=kurashi-api-base] で指定する。
   metaが空の公開サイト（静的配信）ではAPIを試さない。試すと404を
   4回往復し、回線の遅い人ほど表示が遅れるため。手元の開発サーバー
   （localhost）だけは同一オリジンの /api/v1 を試す。個人の入力は送らない。 */
async function loadExternalData() {
  if (!/^https?:$/.test(location.protocol)) return;
  const meta = document.querySelector('meta[name="kurashi-api-base"]');
  const apiBase = meta ? meta.getAttribute('content').replace(/\/$/, '') : '';
  const useApi = apiBase !== '' || ['localhost', '127.0.0.1'].includes(location.hostname);
  const sources = [
    ...(useApi ? [{ ledger: apiBase + '/api/v1/ledger', rent: apiBase + '/api/v1/rent', numbers: apiBase + '/api/v1/numbers' }] : []),
    { ledger: 'data/ledger.json', rent: 'data/rent-sample.json', numbers: 'data/numbers.json' },
  ];
  for (const src of sources) {
    try {
      const fetchJson = async (url) => {
        const res = await fetch(url, { signal: AbortSignal.timeout(2500) });
        if (!res.ok) throw new Error(String(res.status));
        return res.json();
      };
      const [ledger, rent, numbers] = await Promise.all([
        fetchJson(src.ledger), fetchJson(src.rent),
        fetchJson(src.numbers).catch(() => null),
      ]);
      if (!Array.isArray(ledger.items) || !Array.isArray(rent.values)) throw new Error('shape');
      LEDGER = ledger.items;
      for (const v of rent.values) {
        const pref = prefByCode(v.prefecture_code);
        if (pref) pref.rentSample = v.value_man_yen;
      }
      if (numbers && numbers.parameters) { NUMBERS = numbers; calcTax($('income')); renderBudgetUse(); }
      renderLedgerScope(); renderLedgerFilters(); renderLedger();
      renderTileMap('rentMap', selectRentPref, (p) => {
        const bin = rentBin(p.rentSample);
        return { bg: bin.bg, fg: bin.fg, label: '月 約' + p.rentSample.toFixed(1) + '万円（サンプル）' };
      });
      selectRentPref(rentPrefCode);
      return;
    } catch { /* 次の取得元へ。全部だめなら内蔵サンプルのまま */ }
  }
}
loadExternalData();

/* 静的ページのコメント欄を置く（動的ページは描画時に置く） */

/* --- トピック箱（試作: この端末の localStorage のみに保存） ---
   本番は1日1回の審査で承認されたものだけ公開し、不承認も理由つきで公開する。
   攻撃的・個人情報・宣伝は本文を伏せ、重複など安全なものだけ内容を出す。 */
const TOPICBOX_KEY = 'kurashi-topicbox-v1';
const TOPICBOX_STANCES = ['賛成', '反対', '分からない', '知りたい'];
const TOPICBOX_SAMPLE_TOPICS = [
  { id: 'sample-pay', question: '給料から引かれるお金は、なぜこんなに多いの？',
    reason: '明細を見ても、何に使われているのか分からなかったから。', name: 'サンプル投稿者', date: '2026年12月19日承認',
    facts: ['給料から引かれるものは、税金（所得税・住民税）と社会保険料（健康保険・厚生年金・雇用保険など）に分かれます。',
      '社会保険料は、医療や年金などの制度ごとに使われます。税金は国や自治体の予算に入ります。'],
    sources: ['国税庁・厚生労働省の公式資料（サンプル表示のためリンクは付けていません）'],
    unknown: '自分の負担が将来の給付と釣り合うかどうかは、制度と将来の見通しによるため、ここでは断定しません。理由は、前提で答えが変わるからです。',
    opinions: [
      { stance: '分からない', body: '税金と社会保険料の区別が、明細だけでは分からない。', name: 'サンプル' },
      { stance: '反対', body: '引かれる割合が高いと感じる。使い道の説明をもっと見たい。', name: 'サンプル' },
    ] },
  { id: 'sample-local', question: '住んでいる町の選挙は、何が決まるの？',
    reason: '国政選挙は分かるけど、地方の選挙は意味が分からない。', name: 'サンプル投稿者', date: '2026年12月19日承認',
    facts: ['保育料・ごみの出し方・水道料金などは、自治体ごとに決められています。',
      '首長は提案して実行する側、議会は通すか止めるか決める側です。'],
    sources: ['総務省・各自治体の公式資料（サンプル表示のためリンクは付けていません）'],
    unknown: '自分の町の具体的な金額は自治体ごとに違うため、ここでは出しません。理由は、住んでいる自治体の公式資料で確認する必要があるからです。',
    opinions: [
      { stance: '分からない', body: '保育料やごみの出し方が町で違うと知らなかった。', name: 'サンプル' },
    ] },
];
const TOPICBOX_SAMPLE_REJECTIONS = [
  { date: '2026年12月19日', category: '重複', note: '既に「給料から引かれるお金は、なぜこんなに多いの？」という話題があります。',
    question: '給料の天引きが多すぎる理由を話したい', linkText: '既にある話題を見る', linkView: 'topicbox' },
  { date: '2026年12月19日', category: '攻撃的・差別的', note: '人への攻撃を含むため、本文は公開しません。', question: null },
  { date: '2026年12月19日', category: '個人情報', note: '個人が特定できる内容を含むため、本文は公開しません。', question: null },
  { date: '2026年12月19日', category: '事実確認できない断定', note: '出典で確かめられない断定のため。「本当なのか？」という問いに直せば再投稿できます。',
    question: '（断定の形だったため、問いに直すよう案内）' },
  { date: '2026年12月19日', category: '選挙運動', note: '特定の候補者への投票の呼びかけのため。支持・不支持で扱いは変えません。', question: null },
  { date: '2026年12月19日', category: '宣伝', note: '外部サイトへの誘導が目的のため、本文は公開しません。', question: null },
  { date: '2026年12月19日', category: 'サイトの範囲外', note: '政治や暮らしの決めごとと関係がないため。', question: '好きな音楽の話をしたい' },
];
function loadTopicbox() {
  try {
    const raw = localStorage.getItem(TOPICBOX_KEY);
    const data = raw ? JSON.parse(raw) : {};
    return { pending: Array.isArray(data.pending) ? data.pending : [],
             opinions: (data.opinions && typeof data.opinions === 'object') ? data.opinions : {},
             corrections: Array.isArray(data.corrections) ? data.corrections : [],
             account: (data.account && typeof data.account === 'object') ? data.account : null,
             loggedIn: !!data.loggedIn,
             myTopics: Array.isArray(data.myTopics) ? data.myTopics : [] };
  } catch { return { pending: [], opinions: {}, corrections: [], account: null, loggedIn: false, myTopics: [] }; }
}
function saveTopicbox(data) {
  try { localStorage.setItem(TOPICBOX_KEY, JSON.stringify(data)); return true; }
  catch { return false; }
}
function topicboxUser(data) { return (data.account && data.loggedIn) ? data.account : null; }
/* 再描画後の同じフォームに完了文を残し、送信ボタンへフォーカスを戻す。 */
const TOPICBOX_SAVED = '保存しました（試作のため、この端末にだけ保存されています）。';
function topicboxSaved(formSelector, ok) {
  renderTopicbox();
  const form = document.querySelector(formSelector);
  if (!form) return;
  showSaveNotice(form, ok ? TOPICBOX_SAVED
    : '保存できませんでした。この端末の保存領域を確認してください。');
  form.querySelector('button[type="submit"]').focus({ preventScroll: true });
}
function focusTopicboxAccount() {
  const box = $('topicboxAccount'); if (!box) return;
  const target = box.querySelector('input, button');
  if (target) target.focus({ preventScroll: true });
}
function renderTopicboxAccount(data) {
  const box = $('topicboxAccount'); if (!box) return;
  const user = topicboxUser(data);
  if (user) {
    box.innerHTML = '<p><b>' + esc(user.name) + '</b> としてログイン中（試作・この端末のみ）</p>' +
      '<p class="note">できること: トピックの提案（1日1件まで）、議論への投稿、自分のトピックの状態確認・補足・取り下げ・解決表示。</p>' +
      '<button type="button" class="comment-delete" id="topicboxLogout">ログアウト</button> ' +
      '<button type="button" class="comment-delete" id="topicboxDeleteAccount">アカウントを削除する（試作）</button>';
    $('topicboxLogout').addEventListener('click', () => { const n = loadTopicbox(); n.loggedIn = false; saveTopicbox(n); renderTopicbox(); focusTopicboxAccount(); });
    $('topicboxDeleteAccount').addEventListener('click', () => {
      const n = loadTopicbox(); n.account = null; n.loggedIn = false;
      n.pending = []; n.myTopics.forEach((t) => { t.name = '（削除したアカウント）'; t.withdrawn = true; });
      saveTopicbox(n); renderTopicbox(); focusTopicboxAccount();
    });
    return;
  }
  box.innerHTML =
    '<form class="comment-form" id="topicboxAccountForm" novalidate>' +
    '<label>表示名（20文字まで・本名でなくてよい）<input type="text" name="name" maxlength="20" autocomplete="off" required></label>' +
    '<label>メールアドレス（本番ではログイン用リンクを送ります。試作では送りません）<input type="email" name="email" autocomplete="email" required></label>' +
    '<label class="topicbox-age"><input type="checkbox" name="age13" required> 13歳以上です</label>' +
    '<p class="note comment-error" role="alert" hidden></p>' +
    '<button type="submit" class="comment-submit">アカウントを作る／ログインする（試作）</button>' +
    '<p class="note">パスワードは作りません。本番では、メールに届くリンクを開くとログインできます。表示名だけが公開され、メールアドレスは公開されません。</p></form>';
  $('topicboxAccountForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const form = e.target, error = form.querySelector('.comment-error');
    const name = form.elements.name.value.trim().slice(0, 20);
    const email = form.elements.email.value.trim();
    if (!name || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || !form.elements.age13.checked) {
      error.textContent = '表示名・メールアドレス・13歳以上の確認を入力してください。'; error.hidden = false; return;
    }
    const n = loadTopicbox();
    n.account = { name: name, email: email, createdAt: new Date().toISOString() };
    n.loggedIn = true; saveTopicbox(n); renderTopicbox(); focusTopicboxAccount();
  });
}
function renderTopicbox() {
  const data = loadTopicbox();
  renderTopicboxAccount(data);
  const user = topicboxUser(data);
  const pendingBox = $('topicboxPending');
  if (pendingBox) {
    pendingBox.innerHTML = data.pending.length
      ? '<h4>審査待ち（この端末に保存）</h4><p class="note">本番では翌日の審査で結果が公開されます。試作では審査されません。</p>' +
        data.pending.map((p, i) =>
          '<article class="comment"><p class="comment-head"><b>' + esc(p.question) + '</b></p>' +
          (p.reason ? '<p class="comment-body">' + esc(p.reason) + '</p>' : '') +
          ((p.supplements || []).map((x) => '<p class="comment-body">補足：' + esc(x) + '</p>').join('')) +
          '<p class="note">' + esc(p.name || '名前なし') + '　審査待ち　受付番号 ' + esc(p.receipt || 'なし') + '（本番ではこの番号で結果を確認できます）</p>' +
          '<form class="comment-form topicbox-supplement" data-pending="' + i + '" novalidate>' +
          '<label>補足を追加（300文字まで）<textarea name="body" maxlength="300" rows="2"></textarea></label>' +
          '<button type="submit" class="comment-submit">補足を保存する</button></form>' +
          '<button type="button" class="comment-delete" data-topicbox-delete="' + i + '">取り下げる</button> ' +
          '<button type="button" class="comment-delete" data-topicbox-approve="' + i + '">試作：承認されたことにする</button></article>').join('')
      : '';
    pendingBox.querySelectorAll('[data-topicbox-delete]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const next = loadTopicbox();
        next.pending.splice(Number(btn.dataset.topicboxDelete), 1);
        saveTopicbox(next); renderTopicbox();
      });
    });
    pendingBox.querySelectorAll('.topicbox-supplement').forEach((form) => {
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const body = form.elements.body.value.trim(); if (!body) return;
        const next = loadTopicbox(); const item = next.pending[Number(form.dataset.pending)];
        if (!item) return;
        if (!Array.isArray(item.supplements)) item.supplements = [];
        item.supplements.push(body.slice(0, 300));
        topicboxSaved('.topicbox-supplement[data-pending="' + form.dataset.pending + '"]',
          saveTopicbox(next));
      });
    });
    pendingBox.querySelectorAll('[data-topicbox-approve]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const next = loadTopicbox();
        const item = next.pending.splice(Number(btn.dataset.topicboxApprove), 1)[0];
        if (!item) return;
        next.myTopics.unshift({ id: 'my-' + Date.now().toString(36), question: item.question,
          reason: item.reason, supplements: item.supplements || [], name: item.name,
          date: '試作で承認', status: 'open', opinions: [] });
        saveTopicbox(next); renderTopicbox();
      });
    });
  }
  const topicsBox = $('topicboxTopics');
  if (topicsBox) {
    const myHtml = data.myTopics.map((t, ti) => {
      const resolved = t.status === 'resolved';
      return '<article class="topicbox-topic"><h4>' + esc(t.question) + '</h4>' +
        (t.reason ? '<p>' + esc(t.reason) + '</p>' : '') +
        ((t.supplements || []).map((x) => '<p>補足：' + esc(x) + '</p>').join('')) +
        '<p class="note">' + esc(t.name || '名前なし') + '　' + esc(t.date) + '（あなたのトピック・試作）</p>' +
        '<p><b>状態</b>：' + (t.withdrawn ? '取り下げ済み（表示名は伏せています）'
          : resolved ? '解決した（提案者が「知りたいことが分かった」と表示。議論は7日間続けられ、その後は新しい投稿だけ止まります）'
          : '議論中') + '</p>' +
        '<div class="topicbox-facts"><h5>AIが調べたこと</h5>' +
        '<p class="note">試作のため、AIによる調査ページはまだ作られていません。本番では承認後にAIが1回調べて、事実・出典・分かっていないことをここに書きます。</p></div>' +
        '<h5 class="topicbox-discuss">みんなの議論</h5>' +
        '<div class="comment-list">' + (t.opinions || []).map((o) =>
          '<article class="comment"><p class="comment-head"><b>' + esc(o.stance) + '</b>　<span class="note">' +
          esc(o.name || '名前なし') + '</span></p><p class="comment-body">' + esc(o.body) + '</p></article>').join('') + '</div>' +
        (user && !t.withdrawn
          ? '<form class="comment-form topicbox-my-opinion" data-my-topic="' + ti + '" novalidate>' +
            '<fieldset class="topicbox-stances"><legend>あなたの立場</legend>' +
            TOPICBOX_STANCES.map((x) =>
              '<label><input type="radio" name="stance" value="' + x + '"' + (x === '分からない' ? ' checked' : '') + '> ' + x + '</label>').join('') +
            '</fieldset><label>理由（300文字まで）<textarea name="body" maxlength="300" rows="3" required></textarea></label>' +
            '<p class="note comment-error" role="alert" hidden></p>' +
            '<button type="submit" class="comment-submit">理由を保存する（試作・この端末のみ）</button></form>' +
            '<form class="comment-form topicbox-my-supplement" data-my-topic="' + ti + '" novalidate>' +
            '<label>提案者として補足を追加（300文字まで・本番では審査後に公開）<textarea name="body" maxlength="300" rows="2"></textarea></label>' +
            '<button type="submit" class="comment-submit">補足を保存する</button></form>' +
            (resolved ? '' : '<button type="button" class="comment-delete" data-my-resolve="' + ti + '">知りたいことが分かった（解決にする）</button> ') +
            '<button type="button" class="comment-delete" data-my-withdraw="' + ti + '">取り下げる（表示名を伏せて議論を閉じる）</button>'
          : '<p class="note">議論に投稿するにはアカウントが必要です。見るだけなら不要です。</p>') +
        '</article>';
    }).join('');
    topicsBox.innerHTML = myHtml + TOPICBOX_SAMPLE_TOPICS.map((t) => {
      const mine = Array.isArray(data.opinions[t.id]) ? data.opinions[t.id] : [];
      const all = t.opinions.concat(mine);
      const counts = TOPICBOX_STANCES.map((s) =>
        s + ' ' + all.filter((o) => o.stance === s).length + '件').join('／');
      return '<article class="topicbox-topic"><h4>' + esc(t.question) + '</h4>' +
        '<p>' + esc(t.reason) + '</p>' +
        '<p class="note">' + esc(t.name) + '　' + esc(t.date) + '（サンプル）</p>' +
        '<div class="topicbox-facts"><h5>AIが調べたこと（サンプル）</h5>' +
        '<p class="note">AI作成・作成日 2026年12月20日。出典は下に書きます。間違いがあれば訂正受付から知らせてください。</p>' +
        '<ul>' + (t.facts || []).map((f) => '<li>' + esc(f) + '</li>').join('') + '</ul>' +
        '<p><b>分かっていないこと</b>：' + esc(t.unknown || '') + '</p>' +
        '<p class="note">出典：' + esc((t.sources || []).join('／')) + '</p></div>' +
        '<h5 class="topicbox-discuss">みんなの議論</h5>' +
        '<p class="note">投稿件数（サンプル＋この端末）: ' + esc(counts) + '。世論調査ではありません。</p>' +
        '<div class="comment-list">' + all.map((o) =>
          '<article class="comment"><p class="comment-head"><b>' + esc(o.stance) + '</b>　<span class="note">' +
          esc(o.name || '名前なし') + '</span></p><p class="comment-body">' + esc(o.body) + '</p></article>').join('') + '</div>' +
        (user ? '<form class="comment-form topicbox-opinion" data-topic="' + esc(t.id) + '" novalidate>' : '<p class="note">議論に投稿するにはアカウントが必要です。見るだけなら不要です。</p><form class="comment-form topicbox-opinion" data-topic="' + esc(t.id) + '" novalidate hidden>') +
        '<fieldset class="topicbox-stances"><legend>あなたの立場</legend>' +
        TOPICBOX_STANCES.map((s) =>
          '<label><input type="radio" name="stance" value="' + s + '"' + (s === '分からない' ? ' checked' : '') + '> ' + s + '</label>').join('') +
        '</fieldset>' +
        '<label>理由（300文字まで）<textarea name="body" maxlength="300" rows="3" required></textarea></label>' +
        '<p class="note comment-error" role="alert" hidden></p>' +
        '<button type="submit" class="comment-submit">理由を保存する（試作・この端末のみ）</button></form>' +
        '<details class="topicbox-correction"><summary>このページの間違いを知らせる（訂正受付）</summary>' +
        '<form class="comment-form topicbox-correct" data-topic="' + esc(t.id) + '" novalidate>' +
        '<label>どこが、どう違うか（300文字まで）<textarea name="body" maxlength="300" rows="3" required></textarea></label>' +
        '<p class="note">出典があれば一緒に書いてください。訂正したら、直した日と内容の履歴をページに残します。</p>' +
        '<p class="note comment-error" role="alert" hidden></p>' +
        '<button type="submit" class="comment-submit">訂正を知らせる（試作・この端末のみ）</button></form></details></article>';
    }).join('');
    topicsBox.querySelectorAll('.topicbox-opinion').forEach((form) => {
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const body = form.elements.body.value.trim();
        const error = form.querySelector('.comment-error');
        if (!body) { error.textContent = '理由を入力してください。'; error.hidden = false; return; }
        const next = loadTopicbox();
        const id = form.dataset.topic;
        if (!Array.isArray(next.opinions[id])) next.opinions[id] = [];
        next.opinions[id].push({ stance: form.elements.stance.value, body: body.slice(0, 300),
          name: (topicboxUser(next) || {}).name || '名前なし' });
        if (!saveTopicbox(next)) { error.textContent = '保存できませんでした。'; error.hidden = false; return; }
        topicboxSaved('.topicbox-opinion[data-topic="' + id + '"]', true);
      });
    });
  }

    topicsBox.querySelectorAll('.topicbox-my-opinion').forEach((form) => {
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const body = form.elements.body.value.trim();
        const error = form.querySelector('.comment-error');
        if (!body) { error.textContent = '理由を入力してください。'; error.hidden = false; return; }
        const next = loadTopicbox(); const t = next.myTopics[Number(form.dataset.myTopic)];
        if (!t) return;
        if (!Array.isArray(t.opinions)) t.opinions = [];
        t.opinions.push({ stance: form.elements.stance.value, body: body.slice(0, 300),
          name: (topicboxUser(next) || {}).name || '名前なし' });
        topicboxSaved('.topicbox-my-opinion[data-my-topic="' + form.dataset.myTopic + '"]',
          saveTopicbox(next));
      });
    });
    topicsBox.querySelectorAll('.topicbox-my-supplement').forEach((form) => {
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const body = form.elements.body.value.trim(); if (!body) return;
        const next = loadTopicbox(); const t = next.myTopics[Number(form.dataset.myTopic)];
        if (!t) return;
        if (!Array.isArray(t.supplements)) t.supplements = [];
        t.supplements.push(body.slice(0, 300));
        topicboxSaved('.topicbox-my-supplement[data-my-topic="' + form.dataset.myTopic + '"]',
          saveTopicbox(next));
      });
    });
    topicsBox.querySelectorAll('[data-my-resolve]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const next = loadTopicbox(); const t = next.myTopics[Number(btn.dataset.myResolve)];
        if (t) { t.status = 'resolved'; t.resolvedAt = new Date().toISOString(); }
        saveTopicbox(next); renderTopicbox();
      });
    });
    topicsBox.querySelectorAll('[data-my-withdraw]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const next = loadTopicbox(); const t = next.myTopics[Number(btn.dataset.myWithdraw)];
        if (t) { t.withdrawn = true; t.name = '（取り下げた提案者）'; }
        saveTopicbox(next); renderTopicbox();
      });
    });
    topicsBox.querySelectorAll('.topicbox-correct').forEach((form) => {
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const body = form.elements.body.value.trim();
        const error = form.querySelector('.comment-error');
        if (!body) { error.textContent = 'どこがどう違うか入力してください。'; error.hidden = false; return; }
        const next = loadTopicbox();
        if (!Array.isArray(next.corrections)) next.corrections = [];
        next.corrections.push({ topic: form.dataset.topic, body: body.slice(0, 300),
          createdAt: new Date().toISOString() });
        if (!saveTopicbox(next)) { error.textContent = '保存できませんでした。'; error.hidden = false; return; }
        form.innerHTML = '<p tabindex="-1">ありがとうございます。訂正を受け付けました（試作のため、この端末にだけ保存されています）。</p>';
        form.querySelector('p').focus({ preventScroll: true });
      });
    });
  const rejBox = $('topicboxRejections');
  if (rejBox) {
    rejBox.innerHTML = TOPICBOX_SAMPLE_REJECTIONS.map((r) =>
      '<article class="topicbox-rejection"><p class="comment-head"><b>' + esc(r.category) + '</b>　<span class="note">' +
      esc(r.date) + '審査（サンプル）</span></p>' +
      (r.question ? '<p class="comment-body">' + esc(r.question) + '</p>'
                  : '<p class="note">本文は公開していません。理由は下のとおりです。</p>') +
      '<p>' + esc(r.note) + '</p>' +
      (r.linkView ? '<button type="button" class="detail-link" data-go="' + esc(r.linkView) + '">' +
        esc(r.linkText) + ' →</button>' : '') +
      '</article>').join('');
    rejBox.querySelectorAll('[data-go]').forEach((btn) => {
      btn.addEventListener('click', () => go(btn.dataset.go));
    });
  }
}
function mountTopicbox() {
  const form = $('topicboxForm');
  if (!form) return;
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const question = form.elements.question.value.trim();
    const error = $('topicboxError');
    if (!question) {
      error.textContent = '問いを入力してください。「これってどうなってるの？」だけでも大丈夫です。';
      error.hidden = false; form.elements.question.focus(); return;
    }
    const data = loadTopicbox();
    const user = topicboxUser(data);
    if (!user) {
      error.textContent = 'トピックの提案にはアカウントが必要です。上の「アカウント」から作ってください。見るだけなら不要です。';
      error.hidden = false; return;
    }
    const today = new Date().toDateString();
    const todays = data.pending.filter((x) => new Date(x.createdAt).toDateString() === today).length;
    if (todays >= 1) {
      error.textContent = '提案は1日1件までです。審査する人の上限を超えないためです。明日また送れます。';
      error.hidden = false; return;
    }
    data.pending.push({ receipt: 'TB-' + Date.now().toString(36).toUpperCase(), question: question.slice(0, 80),
      reason: form.elements.reason.value.trim().slice(0, 300),
      name: user.name,
      createdAt: new Date().toISOString() });
    if (!saveTopicbox(data)) {
      error.textContent = '保存できませんでした。この端末の保存領域を確認してください。';
      error.hidden = false; return;
    }
    error.hidden = true; form.reset(); renderTopicbox();
    showSaveNotice(form, '審査待ちとして保存しました（試作のため、この端末にだけ保存されています）。');
    form.querySelector('button[type="submit"]').focus({ preventScroll: true });
  });
  renderTopicbox();
}

mountComments();
mountTopicbox();

/* 初期表示（ハッシュがあればその画面） */
{
  const { name, param } = parseHash();
  go(name, { focus: false, param, push: false });
}
