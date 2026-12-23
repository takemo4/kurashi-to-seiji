# 構造・重さの現状（2026-12-23）

structure-ops.md §7「今すぐ」6項目の進捗。手順は
`../../plan-structure-immediate.md`。

| # | 項目 | 状態 |
|---|---|---|
| 1 | PR必須チェック | `.github/workflows/ci.yml` 新設（ジョブ名 `test`、npm test＋build＋重さ警告＋変更ファイル一覧コメント）。**必須チェックとしての登録は未実施**（下記注意） |
| 2 | 版番号ハッシュ自動化 | `scripts/build.mjs` 実装。pages.yml がビルド経由に。ソースの `?v=` はビルドがハッシュ名へ書き換えるため、版上げ忘れでも古いJSと混ざらない。ソース側の `?v=` 削除は index.html 担当と合わせて後日 |
| 3 | /api/v1/* 無条件試行の廃止 | 実施済み（2026-12-22、meta空では試さない） |
| 4 | JSONページ別遅延読み込み | 未実施。app.js の `loadExternalData()` が4JSONを一括取得中。app.js 編集中の担当と競合するため未着手。手順は plan §4（政党チップ再構築の潜在バグ修正も含む） |
| 5 | 重さ予算CI | `scripts/check-weight.mjs` 実装。**トップ初回 gzip 約108KB で予算100KBを超過中**のため、CIでは `--warn`（警告のみ）。予算を黙って上げない |
| 6 | update-data.yml PR方式 | 実施済み（2026-12-22、PR #9/#10で通し確認） |

## 段階B（トピック静的生成）の判断材料

- 発動条件（index.html 生100KB超）を大きく超えている（生約200KB）。
- トップ初回 gzip 約108KB（index 54.1 / app.js 34.8 / css 12.9 /
  numbers 5.8）で予算100KBを超過。追加JSONは全て予算内。
- 遅延読み込み（項目4）で減るのは追加JSON分のみで、トップ必須分は
  減らない。予算内に戻すには index.html の分割（段階B）か、
  ビューHTMLの遅延化が必要。
- 推奨: 次に大きなページを足す前に段階B（トピック詳細・分類の静的生成、
  旧ハッシュURLのリダイレクト受け皿つき）に着手する。実施後は
  check-weight を警告から必須（`--warn` を外す）に切り替える。

## PR必須チェック登録の注意

- ci.yml のジョブ名 `test` を、GitHub Settings → Branches の
  必須チェックに登録すると全PRでマージ条件になる。
- ただし update-data.yml が GITHUB_TOKEN で作るデータPRでは
  pull_request ワークフローが起動しないため、必須化すると
  自動マージが止まる。必須化する時は PAT / GitHub App トークンの
  導入か、データPRの扱いの再設計をセットで行うこと（tasks.md U9）。
