// SPDX-FileCopyrightText: Malte Janduda
// SPDX-License-Identifier: Apache-2.0

// build-index builds the marketplace's index from the catalogue
// (ADR 0010 of Thatch): every plugins/<publisher>.<name>.json with its
// publisher from publishers/<publisher>.json, into site/index.json, which
// Pages serves to Thatch and to Thatch's site. It checks what an entry
// must have and stops at the first that lacks it, so that a broken entry
// never reaches the index. Signing the index comes with the app's
// marketplace; until then the index is unsigned.
//
// An entry's icon is icons/<id>.svg, which the index holds as text, for
// Thatch 0.4.3 and later to show as an image: at most 64 KB, an SVG with
// nothing that runs or loads.
//
//   node scripts/build-index.mjs [outDir]

import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const root = new URL('..', import.meta.url).pathname;
const out = process.argv[2] || join(root, 'site');

const ID = /^[a-z0-9-]+\.[a-z0-9-]+$/;
const SEMVER = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/;
const SHA256 = /^[0-9a-f]{64}$/;

async function readJSON(dir) {
  const files = (await readdir(join(root, dir))).filter((f) => f.endsWith('.json')).sort();
  return Promise.all(files.map(async (f) => ({ file: `${dir}/${f}`, value: JSON.parse(await readFile(join(root, dir, f), 'utf8')) })));
}

function need(ok, file, what) {
  if (!ok) throw new Error(`${file}: ${what}`);
}

const publishers = new Map();
for (const { file, value: p } of await readJSON('publishers')) {
  need(/^[a-z0-9-]+$/.test(p.id || ''), file, 'id must be lowercase letters, digits and dashes');
  need(file === `publishers/${p.id}.json`, file, `must be named publishers/${p.id}.json`);
  need(typeof p.name === 'string' && p.name, file, 'name is missing');
  need(Array.isArray(p.keys), file, 'keys must be a list');
  publishers.set(p.id, { id: p.id, name: p.name, github: p.github || null, keys: p.keys });
}

const plugins = [];
for (const { file, value: e } of await readJSON('plugins')) {
  need(ID.test(e.id || ''), file, 'id must be <publisher>.<name>');
  need(file === `plugins/${e.id}.json`, file, `must be named plugins/${e.id}.json`);
  const pub = e.id.split('.')[0];
  need(e.publisher === pub, file, `publisher must be ${pub}, the id's first part`);
  need(publishers.has(pub), file, `publisher ${pub} has no publishers/${pub}.json`);
  for (const k of ['name', 'description', 'repository', 'license']) need(typeof e[k] === 'string' && e[k], file, `${k} is missing`);
  need(/^https:\/\/github\.com\/[\w.-]+\/[\w.-]+$/.test(e.repository), file, 'repository must be a GitHub repository URL');
  need(Array.isArray(e.activation?.apiGroups), file, 'activation.apiGroups must be a list');
  need(e.suggestion === undefined || (typeof e.suggestion === 'string' && e.suggestion.length <= 200), file, 'suggestion must be a short text');
  need(Array.isArray(e.versions), file, 'versions must be a list');
  for (const v of e.versions) {
    need(SEMVER.test(v.version || ''), file, `version ${v.version} is not semver`);
    need(/^https:\/\//.test(v.url || ''), file, `version ${v.version}: url must be https`);
    need(SHA256.test(v.sha256 || ''), file, `version ${v.version}: sha256 must be 64 hex digits`);
    need(v.engines === undefined || typeof v.engines?.thatch === 'string', file, `version ${v.version}: engines.thatch must be a range`);
  }
  let icon;
  if (e.icon !== undefined) {
    need(e.icon === `icons/${e.id}.svg`, file, `icon must be icons/${e.id}.svg`);
    icon = await readFile(join(root, e.icon), 'utf8');
    need(icon.length <= 64 * 1024, e.icon, 'must be at most 64 KB');
    need(/<svg[\s>]/.test(icon), e.icon, 'is not an SVG');
    need(!/<script|<foreignObject|\son[a-z]+\s*=|(?:xlink:)?href\s*=\s*["'](?!#)/i.test(icon), e.icon, 'must have no script, event handler or link');
  }
  plugins.push({ ...e, publisher: publishers.get(pub), ...(icon ? { icon } : {}) });
}

const index = { schema: 1, generated: new Date().toISOString(), signed: false, plugins };
await mkdir(out, { recursive: true });
await writeFile(join(out, 'index.json'), JSON.stringify(index, null, 2) + '\n');
console.log(`index.json: ${plugins.length} plugin(s) from ${publishers.size} publisher(s)`);
