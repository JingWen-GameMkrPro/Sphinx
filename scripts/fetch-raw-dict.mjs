import fs from 'node:fs';
import path from 'node:path';

const CANDIDATE_URLS = [
  'https://raw.githubusercontent.com/lxl66566/Japanese-Chinese-thesaurus/main/final.json',
  'https://raw.githubusercontent.com/lxl66566/Japanese-Chinese-thesaurus/master/final.json',
  'https://raw.githubusercontent.com/lxl66566/Japanese-Chinese-thesaurus/main/final/final.json',
];

async function main() {
  const cacheDir = path.resolve('.cache');
  fs.mkdirSync(cacheDir, { recursive: true });
  const target = path.join(cacheDir, 'raw-jp-zh.json');

  for (const url of CANDIDATE_URLS) {
    try {
      console.log(`Fetching ${url}...`);
      const res = await fetch(url);
      if (res.ok) {
        const text = await res.text();
        fs.writeFileSync(target, text, 'utf8');
        console.log(`Saved ${text.length} bytes from ${url} to ${target}`);
        return;
      }
      console.log(`HTTP ${res.status} for ${url}`);
    } catch (err) {
      console.log(`Error for ${url}: ${err.message}`);
    }
  }

  // Query GitHub API contents if path differs
  const apiRes = await fetch('https://api.github.com/repos/lxl66566/Japanese-Chinese-thesaurus/contents');
  if (!apiRes.ok) {
    throw new Error(`GitHub API returned ${apiRes.status}`);
  }
  const items = await apiRes.json();
  console.log('Repo root contents:', items.map((i) => `${i.type}:${i.path}`).join(', '));
  const jsonItem = items.find((i) => i.name.endsWith('.json') && i.download_url);
  if (jsonItem) {
    const r = await fetch(jsonItem.download_url);
    const text = await r.text();
    fs.writeFileSync(target, text, 'utf8');
    console.log(`Saved ${text.length} bytes from ${jsonItem.download_url}`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
