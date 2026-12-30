// Static check: every literal i18n key used via t()/T()/_msg() exists in src/core/i18n.js (en or hi).
import fs from 'node:fs';
import path from 'node:path';

const s = fs.readFileSync('src/core/i18n.js', 'utf8');
const keys = new Set();
for (const m of s.matchAll(/(?:^|[\s{,])([A-Za-z_][A-Za-z0-9_]*)\s*:\s*['"`]/g)) keys.add(m[1]);
// keys that are defined through Object.assign with quoted keys are also caught above; catch unquoted in
// format `key: '...'` inside multi-line literals is already covered.
const files = [];
const walk = (d) => { for (const f of fs.readdirSync(d)) { const p = path.join(d, f); if (fs.statSync(p).isDirectory()) walk(p); else if (p.endsWith('.js')) files.push(p); } };
walk('src');
const missing = new Map();
const re = /(?:\bt\(|g\.t\(|\bT\(|_msg\(|tx\(|L\(tr\.name)\s*['"]([A-Za-z_][A-Za-z0-9_]*)['"]/g;
for (const f of files) {
  const c = fs.readFileSync(f, 'utf8');
  for (const m of c.matchAll(re)) if (!keys.has(m[1])) missing.set(m[1], f);
}
console.log('missing keys:', missing.size ? [...missing.entries()].map(([k, f]) => `${k} <- ${f}`).join('\n') : 'none');
