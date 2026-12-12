/* ==========================================================================
   Run this before publishing:   node tools/update-version.js

   It writes in sw.js (BUILD) a code calculated from the content of the game.
   If any file has changed, the code changes and the players receive the
   update. If nothing changed, it stays the same. Nothing to install.

   node tools/update-version.js --check   only tells if it is up to date
   ========================================================================== */
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const root = path.join(__dirname, '..');
const workerPath = path.join(root, 'sw.js');
const worker = fs.readFileSync(workerPath, 'utf8');
const buildLine = /const BUILD = '([^']*)'/;

if (!buildLine.test(worker)) {
  console.error('sw.js has no "const BUILD = ..." line.');
  process.exit(1);
}

// The files are the ones of the two lists of sw.js
const files = [...worker.matchAll(/^\s+'\.\/([^']*)',?$/gm)].map((match) => match[1] || 'index.html');
const missing = files.filter((file) => !fs.existsSync(path.join(root, file)));
if (missing.length) {
  console.error(`These files are in the lists of sw.js but do not exist:\n  ${missing.join('\n  ')}`);
  process.exit(1);
}

const hash = crypto.createHash('sha256');
// Git may change the line endings between computers: they do not count
const addText = (text) => hash.update(text.replace(/\r\n/g, '\n'));
addText(worker.replace(buildLine, ''));
for (const file of files) {
  const content = fs.readFileSync(path.join(root, file));
  hash.update(file);
  if (/\.(html|css|js|webmanifest)$/.test(file)) addText(content.toString('utf8'));
  else hash.update(content);
}
const build = hash.digest('hex').slice(0, 8);
const current = worker.match(buildLine)[1];

if (build === current) {
  console.log(`Up to date (${build}): nothing has changed since the last time.`);
} else if (process.argv.includes('--check')) {
  console.error(`Not up to date. Run: node tools/update-version.js`);
  process.exit(1);
} else {
  fs.writeFileSync(workerPath, worker.replace(buildLine, `const BUILD = '${build}'`));
  console.log(`New version: ${current} -> ${build}. Publish sw.js together with your changes.`);
}
