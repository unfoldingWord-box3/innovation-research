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

const skill = () => readFile(new URL('../../skills/add-research/SKILL.md', import.meta.url), 'utf8');

// Each heading must appear as a line of its own, after the previous one, starting from `from`.
function assertInOrder(text, headings, from) {
  let at = text.indexOf(from);
  assert.notEqual(at, -1, `missing section ${from}`);
  for (const heading of headings) {
    const next = text.indexOf(`\n### ${heading}\n`, at);
    assert.notEqual(next, -1, `missing or out of order: ### ${heading}`);
    at = next + 1;
  }
}

test('the add-research skill writes every entry heading, in form order', async () => {
  assertInOrder(await skill(), Object.keys(ENTRY_FIELDS), '## 3. An entry');
});

test('the add-research skill writes every idea heading, in form order', async () => {
  assertInOrder(await skill(), Object.keys(IDEA_FIELDS), '## 4. A proposed idea');
});

test('the add-research skill names every area and evidence level', async () => {
  const text = await skill();
  for (const a of AREAS) assert.ok(text.includes(`\`${a}\``), `missing area ${a}`);
  for (const e of EVIDENCE) assert.ok(text.includes(`\`${e}\``), `missing evidence level ${e}`);
});

test('labels.json defines every stage and area label, once', async () => {
  const { STAGES } = await import('../lib/fields.mjs');
  const labels = JSON.parse(await readFile(new URL('../labels.json', import.meta.url), 'utf8')).map((l) => l.name);
  assert.equal(new Set(labels).size, labels.length);
  for (const s of STAGES) assert.ok(labels.includes(`stage:${s}`), `missing stage:${s}`);
  for (const a of AREAS) assert.ok(labels.includes(`area:${a}`), `missing area:${a}`);
  for (const l of ['entry', 'proposed-idea', 'needs-triage', 'priority:now', 'idea-inbox']) assert.ok(labels.includes(l), `missing ${l}`);
});

// Pre-filled links work only for text fields: GitHub ignores dropdowns. Checked on 2026-12-09.
const textIds = (yaml) => yaml.split(/^ {2}- type:/m)
  .map((b) => ({ type: b.split('\n')[0].trim(), id: (b.match(/^ {4}id: (\S+)$/m) || [])[1] }))
  .filter((f) => f.id && (f.type === 'input' || f.type === 'textarea'))
  .map((f) => f.id);

function linkIds(text, heading) {
  const start = text.indexOf(heading);
  assert.notEqual(start, -1, `missing ${heading}`);
  const table = text.slice(start).split('\n\n| id | Field |')[1].split('\n\n')[0];
  return [...table.matchAll(/^\| `([a-z_]+)` \|/gm)].map((m) => m[1]).filter((id) => id !== 'title');
}

test('the add-research link tables list exactly the forms’ text-field ids', async () => {
  const text = await skill();
  assert.deepEqual(linkIds(text, '**Entry**, form `entry.yml`'), textIds(await form('entry.yml')));
  assert.deepEqual(linkIds(text, '**Proposed idea**, form `proposed-idea.yml`'), textIds(await form('proposed-idea.yml')));
});

test('the org loader matches the skill and points at it on main', async () => {
  const loader = await readFile(new URL('../../org-skill/add-research/SKILL.md', import.meta.url), 'utf8');
  const header = (t) => t.split('\n---\n')[0];
  assert.equal(header(loader), header(await skill()), 'name and description must match');
  const urls = [...loader.matchAll(/https:\/\/raw\.githubusercontent\.com\/\S+/g)].map((m) => m[0]);
  assert.deepEqual(urls, ['https://raw.githubusercontent.com/unfoldingWord-box3/innovation-research/main/skills/add-research/SKILL.md']);
});

test('both skill files open with a closed header and a short enough description', async () => {
  for (const path of ['../../skills/add-research/SKILL.md', '../../org-skill/add-research/SKILL.md']) {
    const text = await readFile(new URL(path, import.meta.url), 'utf8');
    const m = text.match(/^---\nname: add-research\ndescription: (.+)\n---\n/);
    assert.ok(m, `${path}: header must be ---, name, description, --- on their own lines`);
    assert.ok(m[1].length <= 1024, `${path}: description is ${m[1].length} characters`);
  }
});
