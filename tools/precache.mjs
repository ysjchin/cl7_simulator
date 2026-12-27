// Writes the list of files the game needs, and a version made from their contents, into sw.js.
// Run `npm run precache` after changing anything that ships; a test fails if you forget.
import { createHash } from 'node:crypto'; import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs'; import { join, relative, sep } from 'node:path'; import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url)), walk = d => readdirSync(d).flatMap(f => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : [p]; });
export function shipped() { return ['index.html', 'manifest.webmanifest', ...['css', 'js', 'vendor', 'assets', 'icons'].flatMap(d => walk(join(root, d)).map(p => relative(root, p).split(sep).join('/')))].filter(f => !/(LICENSE|OFL\.txt|card\.jpg)$/.test(f)).sort(); }
export function block() { const files = shipped(), h = createHash('sha256'); for (const f of files) h.update(f).update(readFileSync(join(root, f))); return `const VERSION = 'cl7-${h.digest('hex').slice(0, 10)}';\nconst FILES = ${JSON.stringify(files)};\n`; }
export const read = () => readFileSync(join(root, 'sw.js'), 'utf8');
export const MARK = /\/\/ >>> generated\n[\s\S]*?\/\/ <<< generated\n/;
if (process.argv[1] === fileURLToPath(import.meta.url)) { writeFileSync(join(root, 'sw.js'), read().replace(MARK, `// >>> generated\n${block()}// <<< generated\n`)); console.log(block().split('\n')[0]); }
