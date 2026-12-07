#!/usr/bin/env node
/**
 * Writes the Tauri updater's latest.json for a release.
 *
 *   node scripts/updater-manifest.mjs v2.0.2 owner/repo sigs/ > latest.json
 *
 * sigs/ holds the release's .sig files (one per signed installer). Each one
 * becomes the platform entries the updater looks up: `{os}-{arch}-{installer}`
 * first, then `{os}-{arch}`. On Windows the setup .exe is the default, since
 * that is what most people install; an MSI install finds its own entry.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const [tag, repo, dir] = process.argv.slice(2);
if (!tag || !repo || !dir) {
  console.error('usage: updater-manifest.mjs <tag> <owner/repo> <sig dir>');
  process.exit(1);
}

const KINDS = [
  { test: /-setup\.exe\.sig$/, keys: ['windows-x86_64-nsis', 'windows-x86_64'] },
  { test: /\.msi\.sig$/, keys: ['windows-x86_64-msi'] },
  { test: /\.AppImage\.sig$/, keys: ['linux-x86_64-appimage', 'linux-x86_64'] },
  // Universal macOS build: one archive for both chips
  { test: /\.app\.tar\.gz\.sig$/, keys: ['darwin-aarch64-app', 'darwin-aarch64', 'darwin-x86_64-app', 'darwin-x86_64'] },
];

let files = [];
try {
  files = readdirSync(dir);
} catch {
  /* no signatures: an empty manifest, so apps simply find no update */
}

const platforms = {};
for (const name of files.sort()) {
  const kind = KINDS.find((k) => k.test.test(name));
  if (!kind) continue;
  const asset = name.slice(0, -'.sig'.length);
  const entry = {
    signature: readFileSync(join(dir, name), 'utf8').trim(),
    url: `https://github.com/${repo}/releases/download/${tag}/${encodeURIComponent(asset)}`,
  };
  for (const key of kind.keys) if (!platforms[key]) platforms[key] = entry;
}

process.stdout.write(
  JSON.stringify(
    {
      version: tag.replace(/^v/, ''),
      notes: `See https://github.com/${repo}/releases/tag/${tag}`,
      pub_date: new Date().toISOString().replace(/\.\d{3}Z$/, 'Z'),
      platforms,
    },
    null,
    2,
  ) + '\n',
);
