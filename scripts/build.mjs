// 公開用 _site を組み立てる。assets は内容ハッシュ付きファイル名にし、
// index.html の参照（?v= 手作業版番号つきでも可）を書き換える。
// 参照が見つからなければ例外で止める（古いJSと新しいHTMLの混在事故防止）。
import { readFile, writeFile, mkdir, cp, rm, access } from 'node:fs/promises';
import { createHash } from 'node:crypto';

const hash = (buf) => createHash('sha256').update(buf).digest('hex').slice(0, 10);

await rm('_site', { recursive: true, force: true });
await mkdir('_site', { recursive: true });
await cp('assets', '_site/assets', { recursive: true });
await cp('data', '_site/data', { recursive: true });

let html = await readFile('index.html', 'utf8');
// 政治家ページの遅延読み込みコードもハッシュ化し、app.js 内の参照を書き換える。
{
  const buf = await readFile('assets/politicians.js');
  const hashed = `politicians.${hash(buf)}.js`;
  await writeFile(`_site/assets/${hashed}`, buf);
  await rm('_site/assets/politicians.js', { force: true });
  const app = await readFile('assets/app.js', 'utf8');
  const replaced = app.replace(/assets\/politicians\.js(\?v=[^"']*)?/g, `assets/${hashed}`);
  if (replaced === app) throw new Error('app.js に assets/politicians.js の参照がありません');
  await writeFile('_site/assets/app.js', replaced);
  console.log(`assets/politicians.js -> assets/${hashed}`);
}
for (const name of ['app.js', 'styles.css']) {
  const buf = name === 'app.js'
    ? await readFile('_site/assets/app.js')
    : await readFile(`assets/${name}`);
  const hashed = name.replace(/(\.\w+)$/, `.${hash(buf)}$1`);
  await writeFile(`_site/assets/${hashed}`, buf);
  await rm(`_site/assets/${name}`, { force: true });
  const pattern = new RegExp(`assets/${name.replace('.', '\\.')}(\\?v=[^"']*)?`, 'g');
  const before = html;
  html = html.replace(pattern, `assets/${hashed}`);
  if (html === before) throw new Error(`index.html に assets/${name} の参照がありません`);
  await access(`_site/assets/${hashed}`);
  console.log(`assets/${name} -> assets/${hashed}`);
}
if (/assets\/(app\.js|styles\.css)\?v=/.test(html)) {
  throw new Error('index.html に手作業の ?v= 参照が残っています');
}
await writeFile('_site/index.html', html);
console.log('build OK: _site/index.html');
