import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { KINGDOM_ORDER, KINGDOMS } from '../src/engine/kingdoms';
import { getAllCuratedItems } from '../src/engine/selector';

const distContentDir = path.resolve('dist/content');
fs.mkdirSync(distContentDir, { recursive: true });

const allItems = getAllCuratedItems();
const manifest: Record<string, string> = {};

for (const kId of KINGDOM_ORDER) {
  const payload = {
    kingdom: KINGDOMS[kId],
    items: allItems.filter((i) => i.kingdom === kId),
  };
  const json = JSON.stringify(payload);
  const hash = crypto.createHash('sha256').update(json).digest('hex').slice(0, 10);
  const filename = `kingdom-${kId}.${hash}.json`;
  fs.writeFileSync(path.join(distContentDir, filename), json, 'utf8');
  manifest[kId] = `/content/${filename}`;
}

fs.writeFileSync(
  path.join(distContentDir, 'manifest.json'),
  JSON.stringify(manifest, null, 2),
  'utf8',
);

console.log(`[content:build] Wrote ${KINGDOM_ORDER.length} hashed Kingdom bundles to dist/content.`);
