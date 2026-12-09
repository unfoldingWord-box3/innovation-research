import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { ENTRY_FIELDS, IDEA_FIELDS, AREAS, EVIDENCE, CONFIDENCE } from '../lib/fields.mjs';

const form = (name) => readFile(new URL(`../../.github/ISSUE_TEMPLATE/${name}`, import.meta.url), 'utf8');

// Field labels sit at six spaces of indentation; checkbox option labels are deeper.
const labels = (yaml) => [...yaml.matchAll(/^ {6}label: (.+)$/gm)].map((m) => m[1].trim());

function optionsAfter(yaml, id) {
  const block = yaml.split(/^ {2}- type:/m).find((b) => new RegExp(`^ {4}id: ${id}$`, 'm').test(b));
  return [...block.matchAll(/^ {8}- ([a-z-]+)$/gm)].map((m) => m[1]);
}

test('entry form labels match ENTRY_FIELDS exactly', async () => {
  assert.deepEqual(labels(await form('entry.yml')), Object.keys(ENTRY_FIELDS));
});

test('idea form labels match IDEA_FIELDS exactly', async () => {
  assert.deepEqual(labels(await form('proposed-idea.yml')), Object.keys(IDEA_FIELDS));
});

test('dropdown options match the shared lists', async () => {
  const entry = await form('entry.yml');
  const idea = await form('proposed-idea.yml');
  assert.deepEqual(optionsAfter(entry, 'area'), AREAS);
  assert.deepEqual(optionsAfter(idea, 'area'), AREAS);
  assert.deepEqual(optionsAfter(entry, 'evidence'), EVIDENCE);
  assert.deepEqual(optionsAfter(entry, 'confidence'), CONFIDENCE);
});

test('the log-research skill uses every entry heading', async () => {
  const skill = await readFile(new URL('../../.claude/skills/log-research/SKILL.md', import.meta.url), 'utf8');
  for (const heading of Object.keys(ENTRY_FIELDS)) assert.ok(skill.includes(`### ${heading}`), `missing ### ${heading}`);
});

test('labels.json defines every stage and area label, once', async () => {
  const { STAGES } = await import('../lib/fields.mjs');
  const labels = JSON.parse(await readFile(new URL('../labels.json', import.meta.url), 'utf8')).map((l) => l.name);
  assert.equal(new Set(labels).size, labels.length);
  for (const s of STAGES) assert.ok(labels.includes(`stage:${s}`), `missing stage:${s}`);
  for (const a of AREAS) assert.ok(labels.includes(`area:${a}`), `missing area:${a}`);
  for (const l of ['entry', 'proposed-idea', 'needs-triage', 'priority:now', 'idea-inbox']) assert.ok(labels.includes(l), `missing ${l}`);
});
