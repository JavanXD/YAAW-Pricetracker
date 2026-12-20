import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');

function load(lang) {
  return JSON.parse(readFileSync(join(root, 'locales', `${lang}.json`), 'utf8'));
}

function flattenKeys(node, prefix = '') {
  const keys = [];
  for (const [key, value] of Object.entries(node)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      keys.push(...flattenKeys(value, path));
    } else if (typeof value === 'string') {
      keys.push(path);
    }
  }
  return keys;
}

function placeholders(value) {
  const matches = [...value.matchAll(/\{(\w+)\}/g)];
  return matches.map((m) => m[1]).sort();
}

const de = load('de');
const en = load('en');
const deKeys = flattenKeys(de).sort();
const enKeys = flattenKeys(en).sort();

if (JSON.stringify(deKeys) !== JSON.stringify(enKeys)) {
  console.error('Key mismatch between de.json and en.json');
  process.exit(1);
}

for (const key of deKeys) {
  const parts = key.split('.');
  let deVal = de;
  let enVal = en;
  for (const p of parts) {
    deVal = deVal[p];
    enVal = enVal[p];
  }
  const phDe = placeholders(deVal).join(',');
  const phEn = placeholders(enVal).join(',');
  if (phDe !== phEn) {
    console.error(`Placeholder mismatch for ${key}`);
    process.exit(1);
  }
}

console.log(`Locale parity OK (${deKeys.length} keys)`);