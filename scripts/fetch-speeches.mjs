// 要約下書きの材料として、1会議分の発言を公式APIから取得する雛形。
// 公式仕様: https://kokkai.ndl.go.jp/api.html （発言単位出力 /api/speech）
// - 手続き・キー不要。多重リクエスト禁止、取得後は数秒空ける（公式の利用条件）。
// - 発言本文の著作権は原則発言者に帰属するため、本文はリポジトリに保存しない。
//   このスクリプトは標準出力にだけ出し、要約下書きを作る人がその場で読む用途。
//   公開するのは要約（短い言い換え）と原文リンクだけ。
// 使い方: node scripts/fetch-speeches.mjs 2026-12-11 衆議院 本会議
const [date, house, meeting] = process.argv.slice(2);
if (!date || !house || !meeting) {
  console.error('使い方: node scripts/fetch-speeches.mjs <YYYY-MM-DD> <衆議院|参議院> <会議名>');
  process.exit(1);
}
const params = new URLSearchParams({
  from: date, until: date, nameOfHouse: house, nameOfMeeting: meeting,
  maximumRecords: '100', recordPacking: 'json',
});
const res = await fetch(`https://kokkai.ndl.go.jp/api/speech?${params}`, {
  headers: { 'User-Agent': 'kurashi-to-seiji summary drafting (manual, low frequency)' },
  signal: AbortSignal.timeout(30000),
});
if (!res.ok) throw new Error(`取得に失敗しました: HTTP ${res.status}`);
const data = await res.json();
const records = data.speechRecord ?? [];
console.log(JSON.stringify({
  date, house, meeting, count: records.length,
  note: '本文は保存せず要約下書きの材料としてのみ使う。公開は要約と原文リンクだけ。',
  speeches: records.map((r) => ({
    speaker: r.speaker ?? null, speakerGroup: r.speakerGroup ?? null,
    speechURL: r.speechURL ?? null, speech: r.speech ?? null,
  })),
}, null, 2));
