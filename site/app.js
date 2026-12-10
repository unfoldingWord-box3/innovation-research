'use strict';

const REPO = document.body.dataset.repo;
const REPO_URL = `https://github.com/${REPO}`;
const TABS = ['overview', 'log', 'proposals', 'rollup', 'stages'];
const STAGES = ['idea', 'needs-definition', 'experimenting', 'needs-research', 'verified', 'adopted', 'parked'];
const EVIDENCE = ['observed', 'confirmed', 'inferred', 'assumed'];
const COLORS = { inspire: '#31ADE3', ocean: '#014263', cultivate: '#70C9CC', gray: '#9AA5AE' };
const EVIDENCE_COLORS = { confirmed: COLORS.ocean, observed: COLORS.inspire, inferred: COLORS.cultivate, assumed: COLORS.gray, unset: '#D5DCE1' };

// Issue text is written by anyone; it is only ever placed with textContent.
function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === null || v === undefined || v === false) continue;
    if (k === 'class') node.className = v;
    else if (k === 'text') node.textContent = v;
    else node.setAttribute(k, v);
  }
  for (const c of children.flat()) if (c) node.append(c);
  return node;
}

const words = (s) => (s ?? '').replace(/-/g, ' ');
const day = (iso) => (iso ? new Date(iso).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' }) : '');
const when = (iso) => (iso ? new Date(iso).toLocaleString(undefined, { year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : '');
// Date-only values (weeks, dates run) are calendar days, so show them in UTC.
const calendarDay = (ymd) => (ymd ? new Date(`${ymd}T00:00:00Z`).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric', timeZone: 'UTC' }) : '');

// ---- Tabs ---------------------------------------------------------------

function showTab(name) {
  const target = TABS.includes(name) ? name : 'overview';
  for (const t of TABS) {
    const tab = document.getElementById(`tab-${t}`);
    const panel = document.getElementById(`panel-${t}`);
    const on = t === target;
    tab.setAttribute('aria-selected', String(on));
    tab.tabIndex = on ? 0 : -1;
    panel.hidden = !on;
    if (on) tab.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }
}

function wireTabs() {
  window.addEventListener('hashchange', () => showTab(location.hash.slice(1)));
  document.querySelector('.tabs').addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    const i = TABS.indexOf(location.hash.slice(1) || 'overview');
    const next = TABS[(i + (e.key === 'ArrowRight' ? 1 : TABS.length - 1)) % TABS.length];
    location.hash = next;
    document.getElementById(`tab-${next}`).focus();
  });
  showTab(location.hash.slice(1));
}

// ---- Overview -----------------------------------------------------------

function renderOverview(stats) {
  const cards = document.getElementById('cards');
  const items = [
    ['Entries', stats.totals.entries],
    ['Open ideas', stats.totals.open_ideas],
    ['Verified', stats.totals.verified],
    ['Contributors', stats.totals.contributors],
  ];
  cards.replaceChildren(...items.map(([label, value]) =>
    el('div', { class: 'card' }, el('p', { class: 'label', text: label }), el('p', { class: 'value', text: String(value) }))));

  document.getElementById('new-entry').href = `${REPO_URL}/issues/new?template=entry.yml`;
  document.getElementById('new-idea').href = `${REPO_URL}/issues/new?template=proposed-idea.yml`;

  if (!window.Chart) {
    for (const id of ['chart-timeline', 'chart-evidence']) {
      document.getElementById(id).parentElement.replaceChildren(el('p', { class: 'empty', text: 'Charts could not load.' }));
    }
    return;
  }
  Chart.defaults.font.family = getComputedStyle(document.body).fontFamily;
  Chart.defaults.color = '#55606A';

  const timeline = document.getElementById('chart-timeline');
  if (stats.timeline.length === 0) {
    timeline.parentElement.replaceChildren(el('p', { class: 'empty', text: 'No entries yet.' }));
  } else {
    new Chart(timeline, {
      type: 'bar',
      data: {
        labels: stats.timeline.map((w) => `Week of ${calendarDay(w.week)}`),
        datasets: [{ label: 'Entries', data: stats.timeline.map((w) => w.entries), backgroundColor: COLORS.inspire, borderRadius: 4 }],
      },
      options: { maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true, ticks: { precision: 0 } } } },
    });
  }

  const evidence = document.getElementById('chart-evidence');
  const keys = [...EVIDENCE, 'unset'].filter((k) => stats.entries_by_evidence[k] > 0);
  if (keys.length === 0) {
    evidence.parentElement.replaceChildren(el('p', { class: 'empty', text: 'No entries yet.' }));
  } else {
    new Chart(evidence, {
      type: 'bar',
      data: {
        labels: keys.map((k) => (k === 'unset' ? 'not given' : k)),
        datasets: [{ label: 'Entries', data: keys.map((k) => stats.entries_by_evidence[k]), backgroundColor: keys.map((k) => EVIDENCE_COLORS[k]), borderRadius: 4 }],
      },
      options: { indexAxis: 'y', maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { x: { beginAtZero: true, ticks: { precision: 0 } } } },
    });
  }
}

// ---- Shared pieces --------------------------------------------------------

function chips(r) {
  return el('div', { class: 'chips' },
    r.area && el('span', { class: 'chip', text: words(r.area) }),
    el('span', { class: 'chip stage', text: r.stage ? words(r.stage) : 'no stage' }),
    r.kind === 'entry' && r.evidence && el('span', { class: 'chip', text: `${r.evidence}${r.confidence ? `, ${r.confidence} confidence` : ''}` }),
    r.priority_now && el('span', { class: 'chip priority', text: 'priority now' }),
    r.needs_triage && el('span', { class: 'chip triage', text: 'needs triage' }));
}

function titleLink(r) {
  return el('h3', {}, el('a', { href: r.url, text: `#${r.number} ${r.title}` }));
}

// ---- Log ----------------------------------------------------------------

function fillSelect(id, values) {
  const select = document.getElementById(id);
  for (const v of values) select.append(el('option', { value: v, text: words(v) }));
}

function entryItem(r) {
  const details = el('dl', {},
    r.method && [el('dt', { text: 'How it was tested' }), el('dd', { text: r.method })],
    r.results && [el('dt', { text: 'Results' }), el('dd', { text: r.results })],
    r.related && [el('dt', { text: 'Related' }), el('dd', { text: r.related })],
    r.links && [el('dt', { text: 'Data and notes' }), el('dd', { text: r.links })]);
  return el('li', { class: 'item' },
    titleLink(r),
    el('p', { class: 'sub', text: `Logged ${day(r.created_at)} by ${r.author ?? 'unknown'}${r.date_run ? ` · run ${calendarDay(r.date_run)}` : ''} · ${r.comments} comment${r.comments === 1 ? '' : 's'}` }),
    chips(r),
    r.claim && el('p', { class: 'text', text: r.claim }),
    details.childElementCount > 0 && el('details', {}, el('summary', { text: 'Method and results' }), details));
}

function renderLog(records) {
  const entries = records.filter((r) => r.kind === 'entry').sort((a, b) => b.created_at.localeCompare(a.created_at));
  fillSelect('f-area', [...new Set(entries.map((r) => r.area).filter(Boolean))].sort());
  fillSelect('f-stage', STAGES);
  fillSelect('f-evidence', EVIDENCE);
  const ids = ['f-text', 'f-area', 'f-stage', 'f-evidence'];
  const list = document.getElementById('log-list');
  const count = document.getElementById('log-count');

  function apply() {
    const [text, area, stage, evidence] = ids.map((id) => document.getElementById(id).value.trim().toLowerCase());
    const shown = entries.filter((r) =>
      (!area || r.area === area) && (!stage || r.stage === stage) && (!evidence || r.evidence === evidence) &&
      (!text || [r.title, r.claim, r.method, r.results].join(' ').toLowerCase().includes(text)));
    count.textContent = `${shown.length} of ${entries.length} entries`;
    list.replaceChildren(...(shown.length
      ? shown.map(entryItem)
      : [el('li', { class: 'empty', text: entries.length ? 'No entries match these filters.' : 'No entries yet. Log the first finding from the Overview tab.' })]));
  }
  for (const id of ids) document.getElementById(id).addEventListener('input', apply);
  apply();
}

// ---- Proposals ------------------------------------------------------------

function renderProposals(records, stats) {
  const byNumber = new Map(records.map((r) => [r.number, r]));
  const filtered = stats.vote_filter === 'collaborators';
  const note = document.getElementById('vote-note');
  note.textContent = filtered
    ? 'Open ideas, ranked by 👍 from people with access to this repository. Vote on GitHub; counts refresh every hour.'
    : 'The vote filter could not run on the last build, so these counts include every 👍, from anyone.';
  note.className = filtered ? 'note' : 'note warn';

  const list = document.getElementById('proposal-list');
  const ranked = stats.ideas_ranked.map((x) => ({ ...x, r: byNumber.get(x.number) })).filter((x) => x.r);
  if (ranked.length === 0) {
    list.replaceChildren(el('li', { class: 'empty', text: 'No open ideas yet.' }));
    return;
  }
  list.replaceChildren(...ranked.map(({ r, votes }) => el('li', { class: 'item rank' },
    el('div', { class: 'votes' }, el('b', { text: String(votes) }), el('span', { text: votes === 1 ? 'vote' : 'votes' })),
    el('div', {},
      titleLink(r),
      el('p', { class: 'sub', text: `Proposed ${day(r.created_at)} by ${r.author ?? 'unknown'}${filtered && r.votes.total !== votes ? ` · ${r.votes.total} 👍 in all` : ''}` }),
      chips(r),
      r.idea && el('p', { class: 'text', text: r.idea }),
      r.current_thinking && el('div', { class: 'thinking' }, el('b', { text: 'Current thinking, from the weekly rollup' }), r.current_thinking),
      el('p', { class: 'sub' }, el('a', { href: r.url, text: 'Vote or comment on GitHub' }))))));
}

// Ideas the weekly rollup suggested, as comments on the inbox issues. They are
// not issues until people vote them up.
function renderSuggestions(suggestions, stats) {
  const filtered = stats.vote_filter === 'collaborators';
  const inbox = stats.inbox ?? { days: 28, promote_at: 2 };
  document.getElementById('inbox-note').textContent =
    `Ideas the weekly rollup suggested in the last ${inbox.days} days. Each is a comment on that week's idea inbox issue. ` +
    `At ${inbox.promote_at} 👍${filtered ? ' from people with access to this repository' : ''}, the next rollup turns it into a proposed idea.`;
  const list = document.getElementById('inbox-list');
  if (suggestions.length === 0) {
    list.replaceChildren(el('li', { class: 'empty', text: 'No suggestions in the inbox right now.' }));
    return;
  }
  const issueUrl = (n) => `${REPO_URL}/issues/${n}`;
  list.replaceChildren(...suggestions.map((s) => {
    const votes = (filtered ? s.votes.trusted : s.votes.total) ?? 0;
    return el('li', { class: 'item rank' },
      el('div', { class: 'votes' }, el('b', { text: String(votes) }), el('span', { text: votes === 1 ? 'vote' : 'votes' })),
      el('div', {},
        el('h3', {}, s.url ? el('a', { href: s.url, text: s.title }) : s.title),
        el('p', { class: 'sub', text: `Suggested ${day(s.created_at)} in inbox #${s.inbox}${filtered && s.votes.total !== votes ? ` · ${s.votes.total} 👍 in all` : ''}` }),
        el('div', { class: 'chips' },
          s.area && el('span', { class: 'chip', text: words(s.area) }),
          ...s.builds_on.map((n) => el('a', { class: 'chip', href: issueUrl(n), text: `builds on #${n}` })),
          s.promoted_to !== null && el('a', { class: 'chip stage', href: issueUrl(s.promoted_to), text: `promoted to #${s.promoted_to}` })),
        s.text && el('p', { class: 'text', text: s.text }),
        s.promoted_to === null && s.url && el('p', { class: 'sub' }, el('a', { href: s.url, text: 'Vote on GitHub' }))));
  }));
}

// ---- Rollup ---------------------------------------------------------------

function renderRollup(markdown) {
  const body = document.getElementById('rollup-body');
  if (!window.marked || !window.DOMPurify) {
    body.replaceChildren(el('pre', { text: markdown }));
    return;
  }
  body.innerHTML = DOMPurify.sanitize(marked.parse(markdown));
}

// ---- Stages ---------------------------------------------------------------

function renderStages(records) {
  const tracked = records.filter((r) => r.state === 'open' || r.stage === 'adopted' || r.stage === 'parked');
  const columns = [...STAGES, null].map((stage) => {
    const items = tracked.filter((r) => r.stage === stage);
    if (stage === null && items.length === 0) return null;
    return el('div', { class: 'column' },
      el('h2', {}, el('span', { text: stage ? words(stage) : 'no stage' }), el('span', { text: String(items.length) })),
      el('ol', {}, items.map((r) => el('li', {},
        el('span', { class: 'kind', text: r.kind === 'idea' ? 'idea' : 'entry' }),
        el('div', {}, el('a', { href: r.url, text: `#${r.number} ${r.title}` }))))));
  });
  document.getElementById('board').replaceChildren(...columns.filter(Boolean));
}

// ---- Load -----------------------------------------------------------------

async function load() {
  wireTabs();
  const meta = document.getElementById('meta');
  try {
    const [jsonl, stats, rollup, suggestions] = await Promise.all([
      fetch('data/entries.jsonl').then((r) => { if (!r.ok) throw new Error('entries'); return r.text(); }),
      fetch('data/stats.json').then((r) => { if (!r.ok) throw new Error('stats'); return r.json(); }),
      fetch('data/ROLLUP.md').then((r) => (r.ok ? r.text() : '# Rollup\n\nNo rollup yet.')),
      fetch('data/suggestions.json').then((r) => (r.ok ? r.json() : [])),
    ]);
    const records = jsonl.split('\n').filter(Boolean).map((l) => JSON.parse(l));
    meta.textContent = `Updated ${when(stats.generated_at)} · last rollup ${stats.last_rollup ? day(stats.last_rollup) : 'not yet run'}`;
    renderOverview(stats);
    renderLog(records);
    renderProposals(records, stats);
    renderSuggestions(suggestions, stats);
    renderRollup(rollup);
    renderStages(records);
  } catch (err) {
    meta.textContent = 'The data could not be loaded. Try again in a few minutes.';
    console.error(err);
  }
}

load();
