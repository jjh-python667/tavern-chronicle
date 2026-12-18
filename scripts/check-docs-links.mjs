import fs from 'node:fs';
import path from 'node:path';

const rootDir = path.resolve(import.meta.dirname, '..');
const IGNORE_DIRS = new Set(['.git', 'node_modules', 'dist', 'target', 'artifacts', 'coverage']);

function collectMarkdownFiles(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (IGNORE_DIRS.has(entry.name)) continue;
      collectMarkdownFiles(path.join(dir, entry.name), out);
    } else if (entry.isFile() && entry.name.toLowerCase().endsWith('.md')) {
      out.push(path.join(dir, entry.name));
    }
  }
  return out;
}

function stripFencedCodeBlocks(markdown) {
  return markdown.replace(/^```[\s\S]*?^```/gm, '');
}

const files = collectMarkdownFiles(rootDir).sort();
const broken = [];
let checkedLinks = 0;

for (const file of files) {
  const relFile = path.relative(rootDir, file).replace(/\\/g, '/');
  const content = stripFencedCodeBlocks(fs.readFileSync(file, 'utf8'));
  const dir = path.dirname(file);
  const linkRe = /!?\[[^\]]*\]\(([^)]+)\)/g;
  let match;
  while ((match = linkRe.exec(content)) !== null) {
    const rawTarget = match[1].trim().replace(/^<|>$/g, '');
    if (!rawTarget || /^(https?:|mailto:|tel:|data:|#)/i.test(rawTarget)) continue;
    const targetPath = rawTarget.split(/[?#]/)[0].trim();
    if (!targetPath) continue;
    checkedLinks += 1;
    let decoded = targetPath;
    try {
      decoded = decodeURIComponent(targetPath);
    } catch {
      // Keep raw target if percent-encoding is malformed
    }
    const resolved = path.resolve(dir, decoded);
    if (!fs.existsSync(resolved)) {
      broken.push({ file: relFile, target: rawTarget });
    }
  }
}

if (broken.length > 0) {
  console.error(`[check-docs-links] Found ${broken.length} broken relative link(s):`);
  for (const item of broken) {
    console.error(`  - ${item.file} -> ${item.target}`);
  }
  process.exit(1);
}

console.log(`[check-docs-links] OK: verified ${checkedLinks} relative links across ${files.length} markdown files.`);
