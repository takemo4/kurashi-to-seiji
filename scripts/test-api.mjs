// 最小バックエンドの動作テスト。外部通信はしない（ローカルのみ）。
import { spawn } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const PORT = 18787;
const store = path.join(mkdtempSync(path.join(tmpdir(), 'kurashi-test-')), 'comments.json');
const server = spawn(process.execPath, ['server/server.mjs'], {
  cwd: new URL('..', import.meta.url).pathname,
  env: { ...process.env, PORT: String(PORT), ADMIN_TOKEN: 'test-token', COMMENT_STORE: store },
  stdio: 'ignore',
});
const base = `http://127.0.0.1:${PORT}`;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let failures = 0;
function check(name, cond) {
  console.log((cond ? 'OK  ' : 'NG  ') + name);
  if (!cond) failures++;
}
try {
  for (let i = 0; i < 50; i++) {
    try { if ((await fetch(base + '/api/v1/health')).ok) break; } catch { await sleep(100); }
  }
  const health = await (await fetch(base + '/api/v1/health')).json();
  check('health', health.ok === true);
  const ledger = await (await fetch(base + '/api/v1/ledger')).json();
  check('ledger 12件', ledger.items.length === 12);
  const rent = await (await fetch(base + '/api/v1/rent')).json();
  check('rent 47都道府県・サンプル明記', rent.values.length === 47 && rent.is_sample === true);
  const politicians = await (await fetch(base + '/api/v1/politicians')).json();
  check('議員は実データで人数が合う',
    politicians.is_sample === false && politicians.count === politicians.people.length &&
    politicians.houses.representatives.count + politicians.houses.councillors.count === politicians.count);
  const tokyo = await (await fetch(base + '/api/v1/politicians?prefecture_code=13')).json();
  check('議員を都道府県で絞れる',
    tokyo.people.length > 0 && tokyo.people.every((x) => x.prefecture_codes.includes(13)));
  const withProp = await (await fetch(
    base + '/api/v1/politicians?prefecture_code=13&include_proportional=1')).json();
  check('比例代表を含める切替', withProp.people.length > tokyo.people.length);

  const post = await fetch(base + '/api/v1/comments', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ page_id: 'topic-medical', display_name: 'テスト', body: '質問です' }),
  });
  check('コメント投稿は承認待ちで受付', post.status === 202);
  const before = await (await fetch(base + '/api/v1/comments?page_id=topic-medical')).json();
  check('承認前は公開されない', before.comments.length === 0);
  const noAuth = await fetch(base + '/api/v1/admin/comments');
  check('管理APIは認証なしで使えない', noAuth.status === 401);
  const pending = await (await fetch(base + '/api/v1/admin/comments', {
    headers: { 'x-admin-token': 'test-token' },
  })).json();
  check('承認待ち一覧', pending.comments.length === 1);
  const approve = await fetch(base + '/api/v1/admin/comments/' + pending.comments[0].id, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', 'x-admin-token': 'test-token' },
    body: JSON.stringify({ status: 'approved' }),
  });
  check('承認できる', approve.ok);
  const after = await (await fetch(base + '/api/v1/comments?page_id=topic-medical')).json();
  check('承認後は公開される', after.comments.length === 1 && after.comments[0].body === '質問です');
  const bad = await fetch(base + '/api/v1/comments', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ page_id: 'topic-medical', body: '' }),
  });
  check('空コメントは拒否', bad.status === 400);
  const home = await fetch(base + '/');
  check('静的配信', home.ok && (await home.text()).includes('くらし'));
} finally {
  server.kill();
}
if (failures) { console.error(`失敗 ${failures}件`); process.exit(1); }
console.log('APIテスト全てOK');
