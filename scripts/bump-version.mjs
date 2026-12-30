import fs from 'node:fs';
import path from 'node:path';

/**
 * Automatically increments semantic version across package.json & public/manifest.json
 * per SPEC.md requirement: "每次功能更新與修正皆自動遞增版本編號"
 *
 * Usage:
 *   node scripts/bump-version.mjs [patch|minor|major]
 */
const releaseType = (process.argv[2] || 'patch').toLowerCase();
if (!['patch', 'minor', 'major'].includes(releaseType)) {
  console.error(`Invalid bump type "${releaseType}". Expected patch | minor | major.`);
  process.exit(1);
}

const pkgPath = path.resolve('package.json');
const manifestPath = path.resolve('public/manifest.json');

const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
const parts = String(pkg.version || '0.1.0')
  .split('.')
  .map((n) => parseInt(n, 10) || 0);

while (parts.length < 3) parts.push(0);

if (releaseType === 'major') {
  parts[0] += 1;
  parts[1] = 0;
  parts[2] = 0;
} else if (releaseType === 'minor') {
  parts[1] += 1;
  parts[2] = 0;
} else {
  parts[2] += 1;
}

const nextVersion = parts.slice(0, 3).join('.');
pkg.version = nextVersion;
fs.writeFileSync(pkgPath, JSON.stringify(pkg, null, 2) + '\n', 'utf8');

if (fs.existsSync(manifestPath)) {
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  manifest.version = nextVersion;
  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n', 'utf8');
}

const distManifestPath = path.resolve('dist/manifest.json');
if (fs.existsSync(distManifestPath)) {
  const distManifest = JSON.parse(fs.readFileSync(distManifestPath, 'utf8'));
  distManifest.version = nextVersion;
  fs.writeFileSync(distManifestPath, JSON.stringify(distManifest, null, 2) + '\n', 'utf8');
}

console.log(`[version] Bumped version -> v${nextVersion}`);
