/**
 * build-deploy.mjs — turns the source tree into the folder you upload to Vercel.
 *
 *   node scripts/build-deploy.mjs
 *
 * Result: ./deploy — the site at the root, the api/ functions beside it, and a
 * config that cannot fall back to demo: the demo dataset and demo backend are
 * deleted from the build, and ALLOW_DEMO is false.
 */
import { cp, rm, mkdir, readFile, writeFile, readdir, stat } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';

const root = path.resolve(process.argv[2] || '.');
const src = path.join(root, 'public');
const out = path.join(root, 'deploy');

const DEMO_FILES = ['js/demo-data.js', 'js/demo-backend.js'];

async function walk(dir) {
  const out = [];
  for (const name of await readdir(dir)) {
    const p = path.join(dir, name);
    const s = await stat(p);
    if (s.isDirectory()) out.push(...await walk(p));
    else out.push(p);
  }
  return out;
}

await rm(out, { recursive: true, force: true });
await mkdir(out, { recursive: true });

// 1. the site, at the root
await cp(src, out, { recursive: true });

// 2. the demo is not shipped at all
for (const f of DEMO_FILES) {
  await rm(path.join(out, f), { force: true });
}

// 3. strip every reference to it from the pages
for (const file of await walk(out)) {
  if (!file.endsWith('.html')) continue;
  let html = await readFile(file, 'utf8');
  for (const f of DEMO_FILES) {
    html = html.replace(new RegExp(`\\s*<script src="${f}"></script>`, 'g'), '');
  }
  // the demo sign-in block on the login page
  html = html.replace(/\s*<div id="demo-block">[\s\S]*?<\/div>\s*<\/div>\s*<\/div>/, '\n');
  await writeFile(file, html);
}

// 4. production config: no demo, ever
const cfgPath = path.join(out, 'js/config.js');
let cfg = await readFile(cfgPath, 'utf8');
cfg = cfg.replace('ALLOW_DEMO: true,', 'ALLOW_DEMO: false,');
cfg = cfg.replace(/\s*DEMO_STUDENT_PASSWORD:[^\n]*,/, '');
cfg = cfg.replace(/\s*DEMO_ADMIN_PASSWORD:[^\n]*,/, '');
cfg = cfg.replace(
  '   ALLOW_DEMO is true in the development copy and false in the deploy bundle.',
  '   ALLOW_DEMO is false in this deploy bundle: the demo files are not shipped.'
);
await writeFile(cfgPath, cfg);

// 5. the api functions and the host config travel with it
await cp(path.join(root, 'api'), path.join(out, 'api'), { recursive: true });
await cp(path.join(root, 'vercel.json'), path.join(out, 'vercel.json'));
await cp(path.join(root, 'README-DEPLOY.md'), path.join(out, 'README-DEPLOY.md'));

// 6. proof the demo is gone
const files = await walk(out);
const offenders = [];
for (const file of files) {
  if (!/\.(html|js)$/.test(file)) continue;
  const text = await readFile(file, 'utf8');
  if (/<script src="js\/demo-/.test(text)) offenders.push(path.relative(out, file));
}
const cfgOut = await readFile(cfgPath, 'utf8');
const allowDemo = /ALLOW_DEMO:\s*true/.test(cfgOut);

console.log('deploy/ written:', files.length, 'files');
console.log('demo files present:', DEMO_FILES.filter((f) => existsSync(path.join(out, f))).length);
console.log('ALLOW_DEMO true anywhere in config:', allowDemo);
console.log('files still referencing the demo:', offenders.length ? offenders : 'none');
if (allowDemo || offenders.length || DEMO_FILES.some((f) => existsSync(path.join(out, f)))) {
  console.error('DEPLOY BUILD IS NOT CLEAN');
  process.exit(1);
}
