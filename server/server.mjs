// 「くらしと政治」最小バックエンド（依存なし・Node標準のみ）。
//
// 役割の分け方（docs/backend.md）:
// - 読み取りデータ（台帳・議員・家賃）は data/*.json をAPIとして配る。
//   静的配信（GitHub Pages）でも同じJSONを直接読めるため、フロントは
//   API / JSON / 内蔵サンプルの順に読める形にしてある。
// - コメントはサーバー保存が要る唯一の書き込み。投稿は承認待ち（pending）で
//   保存し、承認済み（approved）だけを公開する。集計・順位・いいねは持たない。
//   本番公開には運営人手（モデレーション）と公職選挙法の確認が前提で、
//   この実装はローカル／検証用の最小形。外部サービス登録や課金は含まない。
//
// 起動: node server/server.mjs   （PORT 環境変数、既定 8787）
// 管理: ADMIN_TOKEN 環境変数を設定した時だけ管理APIが有効になる。
import { createServer } from 'node:http';
import { readFile, writeFile, mkdir, rename } from 'node:fs/promises';
import { randomUUID, timingSafeEqual } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORT = Number(process.env.PORT || 8787);
const ADMIN_TOKEN = process.env.ADMIN_TOKEN || '';
const COMMENT_STORE = process.env.COMMENT_STORE
  || path.join(ROOT, 'server', '.data', 'comments.json');

const MIME = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8', '.svg': 'image/svg+xml',
};

async function readJson(rel) {
  return JSON.parse(await readFile(path.join(ROOT, rel), 'utf8'));
}

let commentsCache = null;
async function loadComments() {
  if (commentsCache) return commentsCache;
  try {
    commentsCache = JSON.parse(await readFile(COMMENT_STORE, 'utf8'));
    if (!Array.isArray(commentsCache)) commentsCache = [];
  } catch { commentsCache = []; }
  return commentsCache;
}
async function saveComments() {
  await mkdir(path.dirname(COMMENT_STORE), { recursive: true });
  const tmp = COMMENT_STORE + '.tmp';
  await writeFile(tmp, JSON.stringify(commentsCache, null, 2) + '\n');
  await rename(tmp, COMMENT_STORE);
}

function sendJson(res, status, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'Cache-Control': 'no-store',
  });
  res.end(body);
}

// 簡易レート制限（同一IPから1分に5件まで）。本番では前段の仕組みと併用する。
const postLog = new Map();
function rateLimited(ip) {
  const now = Date.now();
  const list = (postLog.get(ip) || []).filter((t) => now - t < 60_000);
  list.push(now);
  postLog.set(ip, list);
  return list.length > 5;
}

async function readBody(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 16_384) throw new Error('too large');
    chunks.push(chunk);
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}');
}

function isAdmin(req) {
  if (!ADMIN_TOKEN) return false;
  const given = req.headers['x-admin-token'] || '';
  const a = Buffer.from(String(given));
  const b = Buffer.from(ADMIN_TOKEN);
  return a.length === b.length && timingSafeEqual(a, b);
}

const publicComment = ({ id, page_id, display_name, body, created_at }) =>
  ({ id, page_id, display_name, body, created_at });

async function handleApi(req, res, url) {
  const p = url.pathname;
  if (req.method === 'GET' && p === '/api/v1/health') {
    return sendJson(res, 200, { ok: true, service: 'kurashi-to-seiji', version: 'v1' });
  }
  if (req.method === 'GET' && p === '/api/v1/ledger') {
    return sendJson(res, 200, await readJson('data/ledger.json'));
  }
  if (req.method === 'GET' && p === '/api/v1/numbers') {
    return sendJson(res, 200, await readJson('data/numbers.json'));
  }
  if (req.method === 'GET' && p === '/api/v1/rent') {
    return sendJson(res, 200, await readJson('data/rent-sample.json'));
  }
  if (req.method === 'GET' && p === '/api/v1/politicians') {
    const data = await readJson('data/politicians.json');
    const pref = url.searchParams.get('prefecture_code');
    const group = url.searchParams.get('group') || url.searchParams.get('party');
    const house = url.searchParams.get('house');
    const includeProp = url.searchParams.get('include_proportional') === '1';
    let people = data.people;
    if (house) people = people.filter((x) => x.house === house);
    if (group) people = people.filter((x) => x.group === group);
    if (pref) {
      people = people.filter((x) =>
        (x.prefecture_codes || []).includes(Number(pref)) ||
        (includeProp && x.seat_type !== 'district'));
    }
    return sendJson(res, 200, { ...data, people });
  }
  if (req.method === 'GET' && p === '/api/v1/comments') {
    const pageId = url.searchParams.get('page_id') || '';
    if (!/^[a-z0-9][a-z0-9-]{0,63}$/.test(pageId)) {
      return sendJson(res, 400, { error: 'page_id が不正です' });
    }
    const all = await loadComments();
    const list = all
      .filter((c) => c.page_id === pageId && c.status === 'approved')
      .sort((a, b) => a.created_at.localeCompare(b.created_at))
      .map(publicComment);
    return sendJson(res, 200, { page_id: pageId, comments: list });
  }
  if (req.method === 'POST' && p === '/api/v1/comments') {
    if (rateLimited(req.socket.remoteAddress || 'unknown')) {
      return sendJson(res, 429, { error: '投稿が多すぎます。少し待ってください' });
    }
    let input;
    try { input = await readBody(req); } catch {
      return sendJson(res, 400, { error: 'JSONとして読めません' });
    }
    const pageId = String(input.page_id || '');
    const body = String(input.body || '').trim();
    const name = String(input.display_name || '').trim().slice(0, 20) || '名前なし';
    if (!/^[a-z0-9][a-z0-9-]{0,63}$/.test(pageId)) {
      return sendJson(res, 400, { error: 'page_id が不正です' });
    }
    if (!body || body.length > 500) {
      return sendJson(res, 400, { error: 'コメントは1〜500文字です' });
    }
    const comment = {
      id: randomUUID(), page_id: pageId, display_name: name, body,
      status: 'pending', created_at: new Date().toISOString(),
    };
    (await loadComments()).push(comment);
    await saveComments();
    // 承認待ちであることを正直に返す。公開されたように見せない。
    return sendJson(res, 202, { status: 'pending', message: '受け付けました。確認後に公開されます。' });
  }
  if (p.startsWith('/api/v1/admin/')) {
    if (!ADMIN_TOKEN) return sendJson(res, 503, { error: '管理APIは無効です（ADMIN_TOKEN未設定）' });
    if (!isAdmin(req)) return sendJson(res, 401, { error: '認証が必要です' });
    if (req.method === 'GET' && p === '/api/v1/admin/comments') {
      const status = url.searchParams.get('status') || 'pending';
      const all = await loadComments();
      return sendJson(res, 200, { comments: all.filter((c) => c.status === status) });
    }
    const m = p.match(/^\/api\/v1\/admin\/comments\/([0-9a-f-]{36})$/);
    if (req.method === 'PATCH' && m) {
      let input;
      try { input = await readBody(req); } catch {
        return sendJson(res, 400, { error: 'JSONとして読めません' });
      }
      if (!['approved', 'rejected', 'pending'].includes(input.status)) {
        return sendJson(res, 400, { error: 'status が不正です' });
      }
      const all = await loadComments();
      const target = all.find((c) => c.id === m[1]);
      if (!target) return sendJson(res, 404, { error: '見つかりません' });
      target.status = input.status;
      target.moderated_at = new Date().toISOString();
      await saveComments();
      return sendJson(res, 200, { comment: target });
    }
  }
  return sendJson(res, 404, { error: '見つかりません' });
}

const server = createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  try {
    if (url.pathname.startsWith('/api/')) return await handleApi(req, res, url);
    // 静的配信（検証用）。公開対象は index.html / assets / data のみ。
    const rel = url.pathname === '/' ? 'index.html' : url.pathname.slice(1);
    if (!/^(index\.html|assets\/|data\/)/.test(rel) || rel.includes('..')) {
      res.writeHead(404); return res.end('not found');
    }
    const file = path.join(ROOT, rel);
    const content = await readFile(file);
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' });
    res.end(content);
  } catch (e) {
    if (res.headersSent) return res.end();
    sendJson(res, 500, { error: 'サーバーエラー' });
  }
});

server.listen(PORT, () => {
  console.log(`kurashi-to-seiji server: http://localhost:${PORT}/ (API: /api/v1/health)`);
});
