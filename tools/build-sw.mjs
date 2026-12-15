// Fills sw.js in the built site with this deploy's version and every file to save for use with no signal.
// Usage: node tools/build-sw.mjs <site dir> <version>
import { readdirSync, statSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
const [dir, ver = String(Date.now())] = process.argv.slice(2);
const files = [];
(function walk(d) { for (const f of readdirSync(d)) { const p = join(d, f); if (statSync(p).isDirectory()) walk(p); else files.push(relative(dir, p).split('\\').join('/')); } })(dir);
const skip = /(^|\/)(sw\.js|\.nojekyll)$|\.map$|^supabase\//;
const list = ['./', ...files.filter(f => !skip.test(f)),
  'https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.js',
  'https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.css',
  'https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+Hebrew:wght@400;500;600;700&display=swap',
  'https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+Hebrew:wght@400;500;600;700&family=IBM+Plex+Mono:wght@400;600&display=swap'];
const p = join(dir, 'sw.js');
let s = readFileSync(p, 'utf8');
s = s.replace("const VERSION = 'dev';", `const VERSION = ${JSON.stringify(ver.slice(0, 12))};`)
     .replace('const PRECACHE = [];', `const PRECACHE = ${JSON.stringify(list)};`);
writeFileSync(p, s);
console.log(`sw.js: version ${ver.slice(0, 12)}, ${list.length} files`);
