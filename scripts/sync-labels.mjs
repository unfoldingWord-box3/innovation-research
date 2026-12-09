#!/usr/bin/env node
// Creates or updates the labels in scripts/labels.json. Never deletes a label.
//
//   GITHUB_TOKEN="$(gh auth token)" node scripts/sync-labels.mjs unfoldingWord-box3/innovation-research [--dry-run]

import { readFile } from 'node:fs/promises';

const [repo, flag] = process.argv.slice(2);
if (!repo) {
  console.error('Usage: node scripts/sync-labels.mjs owner/name [--dry-run]');
  process.exit(1);
}
const dryRun = flag === '--dry-run';
const token = process.env.GITHUB_TOKEN;
if (!token && !dryRun) {
  console.error('Set GITHUB_TOKEN.');
  process.exit(1);
}

const labels = JSON.parse(await readFile(new URL('./labels.json', import.meta.url), 'utf8'));
const headers = {
  Accept: 'application/vnd.github+json',
  'X-GitHub-Api-Version': '2022-11-28',
  'User-Agent': 'innovation-research-labels',
  Authorization: `Bearer ${token}`,
  'Content-Type': 'application/json',
};

for (const label of labels) {
  if (dryRun) {
    console.log(`would sync ${label.name}`);
    continue;
  }
  const path = `https://api.github.com/repos/${repo}/labels/${encodeURIComponent(label.name)}`;
  const existing = await fetch(path, { headers });
  const res = existing.ok
    ? await fetch(path, { method: 'PATCH', headers, body: JSON.stringify({ color: label.color, description: label.description }) })
    : await fetch(`https://api.github.com/repos/${repo}/labels`, { method: 'POST', headers, body: JSON.stringify(label) });
  console.log(`${res.ok ? 'ok' : `failed ${res.status}`} ${existing.ok ? 'updated' : 'created'} ${label.name}`);
  if (!res.ok) process.exitCode = 1;
}
