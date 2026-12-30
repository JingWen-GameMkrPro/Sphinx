import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import * as esbuild from 'esbuild';

const DIST_DIR = path.resolve('dist');
const PUBLIC_DIR = path.resolve('public');
const KUROMOJI_DICT_DIR = path.resolve('node_modules/kuromoji/dict');

function copyDirRecursive(src, dest) {
  fs.mkdirSync(dest, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const srcPath = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);
    if (entry.isDirectory()) {
      copyDirRecursive(srcPath, destPath);
    } else {
      fs.copyFileSync(srcPath, destPath);
    }
  }
}

async function build() {
  // 1. Ensure icons & JP-ZH dictionary exist
  if (!fs.existsSync(path.resolve('public/icons/icon128.png'))) {
    execFileSync(process.execPath, [path.resolve('scripts/generate-icons.mjs')], {
      stdio: 'inherit',
    });
  }
  if (!fs.existsSync(path.resolve('public/data/ja-zh-dict.json'))) {
    execFileSync(process.execPath, [path.resolve('scripts/build-dict.mjs')], {
      stdio: 'inherit',
    });
  }

  // 2. Clean and recreate dist/
  fs.rmSync(DIST_DIR, { recursive: true, force: true });
  fs.mkdirSync(DIST_DIR, { recursive: true });

  // 3. Copy static public assets & Kuromoji IPADIC .dat.gz files
  copyDirRecursive(PUBLIC_DIR, DIST_DIR);
  copyDirRecursive(KUROMOJI_DICT_DIR, path.join(DIST_DIR, 'dict'));

  // Keep manifest.json version synced with package.json
  const pkg = JSON.parse(fs.readFileSync(path.resolve('package.json'), 'utf8'));
  const distManifestPath = path.join(DIST_DIR, 'manifest.json');
  const manifest = JSON.parse(fs.readFileSync(distManifestPath, 'utf8'));
  manifest.version = pkg.version;
  // Also allow demo.html & dict access from extension pages
  fs.writeFileSync(distManifestPath, JSON.stringify(manifest, null, 2) + '\n', 'utf8');

  // 4. Bundle all Chrome Extension MV3 targets as self-contained browser IIFEs
  const commonOptions = {
    bundle: true,
    format: 'iife',
    platform: 'browser',
    target: ['chrome114'],
    jsx: 'automatic',
    jsxImportSource: 'preact',
    legalComments: 'none',
    logLevel: 'info',
  };

  await Promise.all([
    esbuild.build({
      ...commonOptions,
      entryPoints: ['src/bridge/page-bridge.ts'],
      outfile: path.join(DIST_DIR, 'page-bridge.js'),
    }),
    esbuild.build({
      ...commonOptions,
      entryPoints: ['src/content/index.tsx'],
      outfile: path.join(DIST_DIR, 'content.js'),
    }),
    esbuild.build({
      ...commonOptions,
      entryPoints: ['src/background/index.ts'],
      outfile: path.join(DIST_DIR, 'background.js'),
    }),
    esbuild.build({
      ...commonOptions,
      entryPoints: ['src/popup/index.tsx'],
      outfile: path.join(DIST_DIR, 'popup.js'),
    }),
    esbuild.build({
      ...commonOptions,
      entryPoints: ['src/demo/index.tsx'],
      outfile: path.join(DIST_DIR, 'demo.js'),
    }),
  ]);

  console.log(`[build] Sphinx v${pkg.version} built successfully -> ${DIST_DIR}`);
}

build().catch((err) => {
  console.error(err);
  process.exit(1);
});
