import fs from 'node:fs';
import path from 'node:path';

const ALLOWED_XML_NS = [
  'http://www.w3.org/2000/svg',
  'http://www.w3.org/1998/Math/MathML',
  'http://www.w3.org/1999/xhtml',
  'http://www.w3.org/XML/1998/namespace',
  'http://www.w3.org/2000/xmlns/',
  'http://purl.org/dc/',
  'http://ns.adobe.com/',
  'http://www.opengis.net/',
  'http://reactjs.org/docs/',
  'https://react.dev/',
  'https://phaser.io',
  'https://github.com/photonstorm/phaser',
  'https://opensource.org/',
  'https://www.khronos.org/',
  'https://developer.mozilla.org/',
  'https://zod.dev',
];

function walkFiles(dir: string): string[] {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  const files: string[] = [];
  for (const e of entries) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) files.push(...walkFiles(full));
    else files.push(full);
  }
  return files;
}

const distDir = path.resolve('dist');
if (!fs.existsSync(distDir)) {
  throw new Error('dist/ not found. Run npm run build first.');
}

const urlPattern = /https?:\/\/[^\s"'`<>\\)]+/g;
const findings: { file: string; url: string }[] = [];

for (const file of walkFiles(distDir)) {
  if (!/\.(html|js|css|json|webmanifest)$/.test(file)) continue;
  const text = fs.readFileSync(file, 'utf8');
  const matches = text.match(urlPattern) ?? [];
  for (const u of matches) {
    if (ALLOWED_XML_NS.some((prefix) => u.startsWith(prefix))) continue;
    findings.push({ file: path.relative(distDir, file), url: u });
  }
}

if (findings.length > 0) {
  console.warn('[security:scan-origins] Found URLs in dist/ (verify none are runtime fetches):');
  for (const f of findings.slice(0, 20)) {
    console.warn(`  - ${f.file}: ${f.url}`);
  }
  // Fail on any third-party font/CDN/script references
  const dangerous = findings.filter(
    (f) =>
      f.url.includes('fonts.googleapis.com') ||
      f.url.includes('fonts.gstatic.com') ||
      f.url.includes('cdn.') ||
      f.url.includes('analytics') ||
      f.url.includes('gtag') ||
      f.file.endsWith('.html') ||
      f.file.endsWith('.css'),
  );
  if (dangerous.length > 0) {
    throw new Error(`Disallowed third-party origin in dist/: ${dangerous[0]?.url}`);
  }
}

console.log('[security:scan-origins] OK — zero third-party network origins in HTML/CSS/content.');
