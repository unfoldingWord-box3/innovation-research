'use strict';

const REPO = document.body.dataset.repo;
const REPO_URL = `https://github.com/${REPO}`;
const TABS = ['overview', 'log', 'proposals', 'rollup', 'stages'];
const STAGES = ['idea', 'needs-definition', 'experimenting', 'needs-research', 'verified', 'adopted', 'parked'];
const EVIDENCE = ['observed', 'confirmed', 'inferred', 'assumed'];
// Strongest evidence first, darkest ink for the strongest.
const EVIDENCE_ROWS = [['confirmed', 'var(--ev-1)'], ['observed', 'var(--ev-2)'], ['inferred', 'var(--ev-3)'], ['assumed', 'var(--ev-4)'], ['unset', 'var(--ev-0)']];
const WEEKS = 12;
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
const SVG = 'http://www.w3.org/2000/svg';

// Issue text is written by anyone; it is only ever placed with textContent
// or setAttribute, never as markup.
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
function svg(tag, attrs = {}) {
  const node = document.createElementNS(SVG, tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  return node;
}

const words = (s) => (s ?? '').replace(/-/g, ' ');
const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const day = (iso) => (iso ? new Date(iso).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' }) : '');
const when = (iso) => (iso ? new Date(iso).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : '');
// Date-only values (weeks, dates run) are calendar days, so show them in UTC.
const calendarDay = (ymd, opts = { year: 'numeric', month: 'short', day: 'numeric' }) => (ymd ? new Date(`${ymd}T00:00:00Z`).toLocaleDateString(undefined, { ...opts, timeZone: 'UTC' }) : '');
const stageVar = (stage) => (stage ? `--st: var(--st-${stage})` : '--st: var(--st-none)');
const listOf = (items) => (items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items.at(-1)}`);

// Monday of the ISO week, as YYYY-MM-DD in UTC: the same key build.mjs uses.
function weekOf(date) {
  const d = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d.toISOString().slice(0, 10);
}

function countUp(node, value) {
  if (reduced.matches || value === 0) { node.textContent = String(value); return; }
  const start = performance.now();
  const span = 900;
  const tick = (now) => {
    const t = Math.min(1, (now - start) / span);
    node.textContent = String(Math.round(value * (1 - (1 - t) ** 4)));
    if (t < 1) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

// ---- Theme ----------------------------------------------------------------

// The switch sets data-theme on <html> (a tiny script in <head> restores it
// before first paint). With no choice saved, the system setting rules, and
// the switch follows it when it changes.
function wireTheme() {
  const button = document.getElementById('theme');
  const system = window.matchMedia('(prefers-color-scheme: dark)');
  const current = () => document.documentElement.dataset.theme ?? (system.matches ? 'dark' : 'light');
  const sync = () => {
    const mode = current();
    button.dataset.mode = mode;
    button.setAttribute('aria-label', mode === 'dark' ? 'Switch to light mode' : 'Switch to dark mode');
  };
  button.addEventListener('click', () => {
    const next = current() === 'dark' ? 'light' : 'dark';
    const apply = () => {
      document.documentElement.dataset.theme = next;
      try { localStorage.setItem('theme', next); } catch { /* private mode: this visit only */ }
      sync();
    };
    // A soft cross-fade where the browser supports it.
    if (document.startViewTransition && !reduced.matches) document.startViewTransition(apply);
    else apply();
  });
  system.addEventListener?.('change', sync);
  sync();
}

// ---- Tabs ---------------------------------------------------------------

function moveIndicator() {
  const tab = document.querySelector('.tabs a[aria-selected="true"]');
  const bar = document.querySelector('.indicator');
  if (!tab || !bar) return;
  bar.style.width = `${tab.offsetWidth}px`;
  bar.style.transform = `translateX(${tab.offsetLeft}px)`;
}

function showTab(name, { animate = true } = {}) {
  const target = TABS.includes(name) ? name : 'overview';
  for (const t of TABS) {
    const tab = document.getElementById(`tab-${t}`);
    const panel = document.getElementById(`panel-${t}`);
    const on = t === target;
    const was = !panel.hidden;
    tab.setAttribute('aria-selected', String(on));
    tab.tabIndex = on ? 0 : -1;
    panel.hidden = !on;
    if (on && !was && animate) {
      panel.classList.remove('enter');
      void panel.offsetWidth;
      panel.classList.add('enter');
    }
    if (on) tab.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }
  moveIndicator();
}

function wireTabs() {
  window.addEventListener('hashchange', () => {
    const name = location.hash.slice(1) || 'overview';
    if (!TABS.includes(name)) return;
    showTab(name);
    // Bring the new panel's top into view. The bar is sticky, so its own
    // offsetTop moves with the page; the hero's bottom is where it rests.
    const hero = document.querySelector('.hero');
    const top = hero.offsetTop + hero.offsetHeight;
    if (window.scrollY > top) window.scrollTo({ top, behavior: reduced.matches ? 'auto' : 'smooth' });
  });
  document.querySelector('.tabs').addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    const i = Math.max(0, TABS.findIndex((t) => document.getElementById(`tab-${t}`).getAttribute('aria-selected') === 'true'));
    const next = TABS[(i + (e.key === 'ArrowRight' ? 1 : TABS.length - 1)) % TABS.length];
    location.hash = next;
    document.getElementById(`tab-${next}`).focus();
  });
  // Follow the tabs' own size, not only the window: a font swap or a
  // scrollbar appearing changes their width without a resize event.
  const sizer = new ResizeObserver(moveIndicator);
  for (const node of document.querySelectorAll('.tabs, .tabs a')) sizer.observe(node);
  document.fonts?.ready.then(moveIndicator);
  showTab(location.hash.slice(1), { animate: false });
}

// A soft light follows the pointer across cards.
document.addEventListener('pointermove', (e) => {
  const card = e.target.closest?.('.glow');
  if (!card) return;
  const box = card.getBoundingClientRect();
  card.style.setProperty('--mx', `${e.clientX - box.left}px`);
  card.style.setProperty('--my', `${e.clientY - box.top}px`);
}, { passive: true });

// ---- Research map (hero) -------------------------------------------------

// Entries, ideas and inbox suggestions as nodes; "builds on" links as edges.
// Time runs left to right, so the map unfolds as the research does.
function mapGraph(records, suggestions) {
  const nodes = [];
  const byKey = new Map();
  const add = (n) => { nodes.push(n); byKey.set(n.key, n); };
  for (const r of records) {
    if (r.kind !== 'entry' && r.kind !== 'idea') continue;
    add({ key: `i${r.number}`, kind: r.kind, label: `#${r.number}`, title: r.title, url: r.url, at: Date.parse(r.created_at), r: r.kind === 'idea' ? 11 : 9, refs: [...(r.related ?? '').matchAll(/#(\d+)/g)].map((m) => `i${m[1]}`) });
  }
  for (const s of suggestions) {
    add({ key: `s${s.comment_id}`, kind: 'sugg', label: '', title: s.title, url: s.url, at: Date.parse(s.created_at), r: 5, votes: s.votes, refs: (s.builds_on ?? []).map((n) => `i${n}`), promoted: s.promoted_to });
  }
  const edges = [];
  const seen = new Set();
  const link = (from, to) => {
    if (!byKey.has(from) || !byKey.has(to) || from === to) return;
    const id = [from, to].sort().join('-');
    if (seen.has(id)) return;
    seen.add(id);
    edges.push({ a: byKey.get(from), b: byKey.get(to) });
  };
  for (const n of nodes) {
    for (const ref of n.refs) link(ref, n.key);
    if (n.promoted) link(n.key, `i${n.promoted}`);
  }
  return { nodes, edges };
}

function layoutGraph({ nodes, edges }) {
  let seed = 7;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const times = [...new Set(nodes.map((n) => n.at))].sort((a, b) => a - b);
  for (const n of nodes) {
    n.tx = times.length > 1 ? 0.08 + 0.84 * (times.indexOf(n.at) / (times.length - 1)) : 0.5;
    n.x = n.tx + (rand() - 0.5) * 0.2;
    n.y = 0.5 + (rand() - 0.5) * 0.6;
    n.vx = 0; n.vy = 0;
  }
  const rounds = Math.min(400, 60 + 20000 / Math.max(1, nodes.length));
  for (let k = 0; k < rounds; k++) {
    for (let i = 0; i < nodes.length; i++) {
      for (let j = i + 1; j < nodes.length; j++) {
        const a = nodes[i], b = nodes[j];
        let dx = a.x - b.x, dy = a.y - b.y;
        const d2 = Math.max(dx * dx + dy * dy, 1e-4);
        const f = 0.0016 / d2;
        dx *= f; dy *= f;
        a.vx += dx; a.vy += dy; b.vx -= dx; b.vy -= dy;
      }
    }
    for (const { a, b } of edges) {
      const dx = b.x - a.x, dy = b.y - a.y;
      const d = Math.sqrt(dx * dx + dy * dy) || 1e-3;
      const f = (d - 0.22) * 0.04;
      a.vx += (dx / d) * f; a.vy += (dy / d) * f; b.vx -= (dx / d) * f; b.vy -= (dy / d) * f;
    }
    for (const n of nodes) {
      n.vx += (n.tx - n.x) * 0.02;
      n.vy += (0.5 - n.y) * 0.01;
      n.x += n.vx *= 0.6;
      n.y += n.vy *= 0.6;
    }
  }
  const xs = nodes.map((n) => n.x), ys = nodes.map((n) => n.y);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  for (const n of nodes) {
    n.u = x1 - x0 < 1e-3 ? 0.5 : (n.x - x0) / (x1 - x0);
    n.v = y1 - y0 < 1e-3 ? 0.5 : (n.y - y0) / (y1 - y0);
    n.phase = rand() * Math.PI * 2;
  }
}

function renderMap(records, suggestions) {
  const figure = document.getElementById('map');
  const stage = document.getElementById('map-stage');
  const tip = document.getElementById('map-tip');
  const graph = mapGraph(records, suggestions);
  if (graph.nodes.length === 0) {
    stage.replaceChildren(el('p', { class: 'map-empty', text: 'The map fills in as entries and ideas are logged.' }));
    return;
  }
  layoutGraph(graph);
  const crowded = graph.nodes.length > 40;
  const root = svg('svg');
  const edgeLayer = svg('g');
  const nodeLayer = svg('g');
  root.append(edgeLayer, nodeLayer);
  stage.replaceChildren(root);

  const KIND = { entry: 'Entry', idea: 'Proposed idea', sugg: 'Inbox suggestion' };
  for (const e of graph.edges) { e.path = svg('path', { class: 'edge' }); edgeLayer.append(e.path); }
  for (const n of graph.nodes) {
    const a = svg('a', { class: `node ${n.kind}`, href: n.url ?? REPO_URL });
    a.setAttribute('aria-label', `${KIND[n.kind]} ${n.label} ${n.title}`.replace(/\s+/g, ' '));
    // Every node is also listed in the tabs below; a big map stays out of the
    // keyboard path so the tabs are not hundreds of stops away.
    if (crowded) a.setAttribute('tabindex', '-1');
    a.append(svg('circle', { class: 'halo', r: String(n.r * 2.1) }), svg('circle', { class: 'core', r: String(n.r) }));
    if (n.label && !crowded) {
      const t = svg('text', { x: String(n.r + 6), y: '4.5' });
      t.textContent = n.label;
      a.append(t);
    }
    n.g = a;
    nodeLayer.append(a);
    const show = () => focusNode(n);
    a.addEventListener('pointerenter', show);
    a.addEventListener('focus', show);
    a.addEventListener('pointerleave', clear);
    a.addEventListener('blur', clear);
  }

  let W = 0, H = 0;
  const pad = { l: 40, r: 56, t: 40, b: 30 };
  // A sparse map stays near the middle instead of stretching into the corners.
  const spread = Math.min(1, 0.45 + graph.nodes.length * 0.06);
  const place = (n, t) => {
    const amp = reduced.matches ? 0 : 5;
    const u = 0.5 + (n.u - 0.5) * Math.min(1, spread + 0.25), v = 0.5 + (n.v - 0.5) * spread;
    n.px = pad.l + u * (W - pad.l - pad.r) + amp * Math.sin(t * 0.0006 + n.phase);
    n.py = pad.t + v * (H - pad.t - pad.b) + amp * Math.cos(t * 0.0005 + n.phase * 1.3);
  };
  const draw = (t) => {
    for (const n of graph.nodes) { place(n, t); n.g.setAttribute('transform', `translate(${n.px.toFixed(1)} ${n.py.toFixed(1)})`); }
    for (const e of graph.edges) {
      const { px: x1, py: y1 } = e.a, { px: x2, py: y2 } = e.b;
      const mx = (x1 + x2) / 2 - (y2 - y1) * 0.18, my = (y1 + y2) / 2 + (x2 - x1) * 0.18;
      e.path.setAttribute('d', `M${x1.toFixed(1)} ${y1.toFixed(1)} Q${mx.toFixed(1)} ${my.toFixed(1)} ${x2.toFixed(1)} ${y2.toFixed(1)}`);
    }
  };
  const resize = () => { W = stage.clientWidth; H = stage.clientHeight; draw(performance.now()); };
  const sizer = new ResizeObserver(resize);
  sizer.observe(stage);

  // At most one frame request is ever pending: it is cancelled whenever the
  // map leaves the screen, the tab is hidden or motion is reduced.
  let frame = 0, visible = true;
  const loop = (t) => {
    if (reduced.matches) { frame = 0; draw(t); return; }
    draw(t);
    frame = requestAnimationFrame(loop);
  };
  const update = () => {
    const want = visible && !reduced.matches && !document.hidden;
    if (want && !frame) frame = requestAnimationFrame(loop);
    if (!want && frame) { cancelAnimationFrame(frame); frame = 0; }
  };
  const watcher = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; update(); });
  watcher.observe(figure);
  document.addEventListener('visibilitychange', update);
  reduced.addEventListener?.('change', () => { update(); draw(performance.now()); });

  function focusNode(n) {
    figure.classList.add('dim');
    const near = new Set([n]);
    for (const e of graph.edges) {
      const on = e.a === n || e.b === n;
      e.path.classList.toggle('on', on);
      if (on) { near.add(e.a); near.add(e.b); }
    }
    for (const m of graph.nodes) m.g.classList.toggle('on', near.has(m));
    const extra = n.kind === 'sugg' ? `, ${plural(n.votes?.trusted ?? n.votes?.total ?? 0, 'vote')}` : '';
    tip.replaceChildren(el('b', { text: `${KIND[n.kind]} ${n.label}${extra}`.replace(/\s+,/, ',').trim() }), document.createTextNode(plain(n.title)));
    tip.hidden = false;
    const left = Math.min(Math.max(n.px, 140), figure.clientWidth - 140);
    const below = n.py < H / 2;
    tip.classList.toggle('below', below);
    tip.style.left = `${left}px`;
    tip.style.top = `${below ? n.py + n.r : n.py - n.r}px`;
  }
  function clear() {
    figure.classList.remove('dim');
    for (const e of graph.edges) e.path.classList.remove('on');
    for (const m of graph.nodes) m.g.classList.remove('on');
    tip.hidden = true;
  }
}

// ---- Overview -----------------------------------------------------------

function renderTiles(stats, suggestions, records) {
  const verified = records.filter((r) => r.kind === 'entry' && r.stage === 'verified').length;
  const thisWeek = stats.timeline.find((w) => w.week === weekOf(new Date()))?.entries ?? 0;
  const openSuggestions = suggestions.filter((s) => s.promoted_to === null).length;
  const totalVotes = stats.ideas_ranked.reduce((n, x) => n + x.votes, 0);
  const tiles = [
    ['Entries', stats.totals.entries, thisWeek ? `${thisWeek} this week` : 'None yet this week'],
    ['Open ideas', stats.totals.open_ideas, `${plural(totalVotes, 'vote')} so far`],
    ['Inbox suggestions', openSuggestions, `${stats.inbox?.promote_at ?? 2} votes promote one`],
    ['Verified entries', verified, `of ${plural(stats.totals.entries, 'entry', 'entries')}`],
    ['Contributors', stats.totals.contributors, 'people logging entries'],
  ];
  document.getElementById('tiles').replaceChildren(...tiles.map(([label, value, hint]) => {
    const v = el('p', { class: 'value', text: '0' });
    countUp(v, value);
    return el('div', { class: 'tile glow' }, el('p', { class: 'label', text: label }), v, el('p', { class: 'hint', text: hint }));
  }));
}

function boardRecords(records) {
  return records.filter((r) => r.state === 'open' || r.stage === 'adopted' || r.stage === 'parked');
}

function renderPipeline(records) {
  const tracked = boardRecords(records);
  const counts = STAGES.map((s) => tracked.filter((r) => r.stage === s));
  const most = Math.max(0, ...counts.slice(0, -1).map((c) => c.length));
  const top = STAGES.filter((s, i) => i < STAGES.length - 1 && counts[i].length === most);
  document.getElementById('pipe-finding').textContent = tracked.length === 0 || most === 0
    ? 'Nothing is on the board yet.'
    : top.length === 1
      ? `${plural(most, 'item')} at ${words(top[0])}, the most of any stage, out of ${tracked.length} on the board.`
      : `Work is spread across ${listOf(top.map(words))}, ${plural(most, 'item')} each.`;
  document.getElementById('pipeline').replaceChildren(...STAGES.map((stage, i) => {
    const items = counts[i];
    const shown = items.slice(0, 4);
    return el('li', { class: `station ${items.length ? 'has' : 'none'}${stage === 'parked' ? ' parked' : ''}`, style: stageVar(stage) },
      el('span', { class: 'dot', text: String(items.length) }),
      el('span', { class: 'name', text: words(stage) }),
      el('span', { class: 'who' },
        shown.map((r) => el('a', { href: r.url, title: r.title, text: `#${r.number}` })),
        items.length > shown.length && el('a', { href: '#stages', text: `+${items.length - shown.length}` })));
  }));
}

function renderTimeline(stats) {
  const byWeek = new Map(stats.timeline.map((w) => [w.week, w.entries]));
  // Every week since the first entry, and never fewer than the last 12.
  const end = new Date(`${weekOf(new Date())}T00:00:00Z`);
  const first = [...byWeek.keys()].sort()[0];
  const weeks = [];
  for (let i = 0; ; i++) {
    const d = new Date(end);
    d.setUTCDate(d.getUTCDate() - 7 * i);
    const key = d.toISOString().slice(0, 10);
    weeks.unshift({ key, n: byWeek.get(key) ?? 0 });
    if ((i >= WEEKS - 1 && (!first || key <= first)) || i >= 520) break;
  }
  const total = weeks.reduce((s, w) => s + w.n, 0);
  const max = Math.max(1, ...weeks.map((w) => w.n));
  const range = weeks.length === WEEKS ? `in the last ${WEEKS} weeks` : `since the week of ${calendarDay(weeks[0].key)}`;
  document.getElementById('time-finding').textContent = `${plural(total, 'entry', 'entries')} logged ${range}.`;
  const box = document.getElementById('chart-timeline');
  box.style.setProperty('--gap', weeks.length > 26 ? '2px' : '6px');
  box.setAttribute('role', 'img');
  box.setAttribute('aria-label', `Entries per week, ${range}: ${weeks.map((w) => `week of ${calendarDay(w.key)}, ${w.n}`).join('; ')}`);
  const every = Math.max(3, Math.ceil(weeks.length / 5));
  const last = weeks.length - 1;
  const step = Math.min(40, 600 / weeks.length);
  const tick = weeks.length > 26 ? { month: 'short', year: 'numeric' } : { month: 'short', day: 'numeric' };
  box.replaceChildren(...weeks.map((w, i) => el('div', { class: `col${w.n ? '' : ' zero'}`, 'data-tip': `Week of ${calendarDay(w.key, { month: 'short', day: 'numeric' })}: ${plural(w.n, 'entry', 'entries')}` },
    w.n > 0 && weeks.length <= 26 && el('span', { class: 'v', text: String(w.n) }),
    el('span', { class: 'b', style: w.n ? `height:${Math.round((w.n / max) * 150)}px; transition-delay:${Math.round(i * step)}ms` : null }),
    ((last - i) % every === 0 && last - i < weeks.length - 1 || i === last) && el('span', { class: 'x', text: calendarDay(w.key, tick) }))));
  requestAnimationFrame(() => requestAnimationFrame(() => box.classList.add('ready')));
}

function renderEvidence(stats) {
  const ev = stats.entries_by_evidence;
  const total = stats.totals.entries;
  const max = Math.max(1, ...EVIDENCE_ROWS.map(([k]) => ev[k] ?? 0));
  document.getElementById('ev-finding').textContent = total === 0
    ? 'No entries yet.'
    : ev.confirmed > 0
      ? `${ev.confirmed} of ${plural(total, 'entry', 'entries')} confirmed by a rerun or a second person.`
      : `No entry is confirmed yet. A rerun by someone else confirms one.`;
  const box = document.getElementById('chart-evidence');
  box.replaceChildren(...EVIDENCE_ROWS.map(([k, c]) => {
    const n = ev[k] ?? 0;
    const fill = el('span', { class: 'f', style: `--c:${c}` });
    requestAnimationFrame(() => requestAnimationFrame(() => { fill.style.width = `${(n / max) * 100}%`; }));
    return el('div', { class: 'row' },
      el('span', { class: 't', text: k === 'unset' ? 'not given' : k }),
      el('span', { class: 'track' }, fill),
      el('span', { class: 'n', text: String(n) }));
  }));
}

function renderSpotlights(records, stats, suggestions) {
  const byNumber = new Map(records.map((r) => [r.number, r]));
  const latest = records.filter((r) => r.kind === 'entry').sort((a, b) => b.created_at.localeCompare(a.created_at))[0];
  const lead = stats.ideas_ranked.map((x) => ({ ...x, r: byNumber.get(x.number) })).find((x) => x.r);
  const fresh = suggestions.filter((s) => s.promoted_to === null).sort((a, b) => (b.created_at ?? '').localeCompare(a.created_at ?? ''))[0];
  const card = (kicker, body) => el('article', { class: 'card glow' }, el('p', { class: 'kicker', text: kicker }), ...body);
  document.getElementById('spotlights').replaceChildren(
    latest
      ? card('Latest finding', [el('h3', {}, el('a', { href: latest.url, text: latest.title })), chips(latest), latest.claim && linkify(el('p', { class: 'clip', text: plain(latest.claim) })), el('a', { class: 'more', href: '#log', text: 'Read the log' })])
      : card('Latest finding', [el('p', { class: 'clip', text: 'No entries yet. Log the first finding.' })]),
    lead
      ? card(lead.votes ? `Leading idea, ${plural(lead.votes, 'vote')}` : 'Leading idea', [el('h3', {}, el('a', { href: lead.r.url, text: lead.r.title })), chips(lead.r), linkify(el('p', { class: 'clip', text: plain(lead.r.current_thinking ?? lead.r.idea) })), el('a', { class: 'more', href: '#proposals', text: 'See all proposals' })])
      : card('Leading idea', [el('p', { class: 'clip', text: 'No open ideas yet. Propose one.' })]),
    fresh
      ? card('New in the inbox', [el('h3', {}, el('a', { href: fresh.url, text: fresh.title })), el('div', { class: 'chips' }, fresh.area && el('span', { class: 'chip', text: words(fresh.area) }), ...(fresh.builds_on ?? []).map((n) => el('a', { class: 'chip', href: `${REPO_URL}/issues/${n}`, title: titles.get(n) ?? null, text: `builds on #${n}` }))), fresh.text && linkify(el('p', { class: 'clip', text: plain(fresh.text) })), el('a', { class: 'more', href: '#proposals', text: 'Vote on suggestions' })])
      : card('New in the inbox', [el('p', { class: 'clip', text: 'The weekly rollup posts new suggestions on Mondays.' })]));
}

// ---- Shared pieces --------------------------------------------------------

function chips(r) {
  return el('div', { class: 'chips' },
    r.area && el('span', { class: 'chip', text: words(r.area) }),
    el('span', { class: 'chip stage', style: stageVar(r.stage), text: r.stage ? words(r.stage) : 'no stage' }),
    r.kind === 'entry' && r.evidence && el('span', { class: 'chip', text: `${r.evidence}${r.confidence ? `, ${r.confidence} confidence` : ''}` }),
    r.priority_now && el('span', { class: 'chip priority', text: 'priority now' }),
    r.needs_triage && el('span', { class: 'chip triage', text: 'needs triage' }));
}

function titleLink(r) {
  return el('h3', {}, el('a', { href: r.url }, el('span', { class: 'num', text: `#${r.number}` }), r.title));
}

// Every "#12" in text becomes a link to issue 12, with its title on hover.
// "owner/repo#12", "&#12" and colours like "#31ADE3" are left alone, and so
// is text already inside a link or code.
const titles = new Map();
const ISSUE_REF = /(^|[^\w/&])#(\d+)\b/g;
function linkify(root) {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode: (t) => (t.parentElement?.closest('a, code, pre') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT),
  });
  const texts = [];
  while (walker.nextNode()) texts.push(walker.currentNode);
  for (const t of texts) {
    const s = t.data;
    const found = [...s.matchAll(ISSUE_REF)];
    if (found.length === 0) continue;
    const parts = [];
    let last = 0;
    for (const m of found) {
      const at = m.index + m[1].length;
      parts.push(s.slice(last, at), el('a', { class: 'ref', href: `${REPO_URL}/issues/${m[2]}`, title: titles.get(Number(m[2])) ?? null, text: `#${m[2]}` }));
      last = at + 1 + m[2].length;
    }
    parts.push(s.slice(last));
    t.replaceWith(...parts);
  }
  return root;
}

// Issue fields are markdown written by anyone, so they never go through
// innerHTML. marked only splits the text into tokens; the elements are built
// here with textContent. Raw HTML shows as literal text, images as their alt
// text, and only http(s) links are kept. No ids, styles or forms can appear.
function mdInline(tokens = []) {
  return tokens.map((t) => {
    switch (t.type) {
      case 'strong': return el('strong', {}, mdInline(t.tokens));
      case 'em': return el('em', {}, mdInline(t.tokens));
      case 'del': return el('del', {}, mdInline(t.tokens));
      case 'codespan': return el('code', { text: t.text });
      case 'br': return el('br');
      case 'link': return /^https?:\/\//i.test(t.href)
        ? el('a', { href: t.href, rel: 'nofollow noopener' }, mdInline(t.tokens))
        : el('span', {}, mdInline(t.tokens));
      case 'image': return document.createTextNode(t.text ? `[image: ${t.text}]` : '[image]');
      case 'text': return t.tokens ? el('span', {}, mdInline(t.tokens)) : document.createTextNode(t.text);
      default: return document.createTextNode(t.text ?? t.raw ?? '');
    }
  });
}
function mdBlocks(tokens = []) {
  return tokens.flatMap((t) => {
    switch (t.type) {
      case 'space': return [];
      case 'paragraph': return [el('p', {}, mdInline(t.tokens))];
      case 'heading': return [el('p', { class: 'md-h' }, el('strong', {}, mdInline(t.tokens)))];
      case 'list': {
        const list = el(t.ordered ? 'ol' : 'ul', { start: t.ordered && t.start > 1 ? String(t.start) : null });
        list.append(...t.items.map((item) => el('li', {}, mdBlocks(item.tokens))));
        return [list];
      }
      case 'text': return t.tokens ? mdInline(t.tokens) : [document.createTextNode(t.text)];
      case 'blockquote': return [el('blockquote', {}, mdBlocks(t.tokens))];
      case 'code': return [el('pre', {}, el('code', { text: t.text }))];
      case 'hr': return [el('hr')];
      case 'table': return [el('div', { class: 'scroll' }, el('table', {},
        el('thead', {}, el('tr', {}, t.header.map((c) => el('th', {}, mdInline(c.tokens))))),
        el('tbody', {}, t.rows.map((row) => el('tr', {}, row.map((c) => el('td', {}, mdInline(c.tokens))))))))];
      default: return [el('p', { text: t.raw ?? t.text ?? '' })];
    }
  });
}
function md(tag, cls, text) {
  const node = el(tag, { class: `md ${cls}` });
  try {
    if (!window.marked) throw new Error('marked did not load');
    node.append(...mdBlocks(marked.lexer(text, { breaks: true, gfm: true })));
  } catch {
    node.replaceChildren();
    node.textContent = text;
    node.classList.add('plain');
  }
  return linkify(node);
}
// For clamped previews: the commonest markdown marks removed, text only.
const plain = (text) => (text ?? '')
  .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
  .replace(/^#{1,6}\s+/gm, '')
  .replace(/\*\*([^*\n]+)\*\*/g, '$1')
  .replace(/`([^`\n]+)`/g, '$1')
  .replace(/^\s*[-*]\s+/gm, '')
  .replace(/\s+/g, ' ')
  .trim();

const stagger = (nodes) => nodes.map((n, i) => { n.style.setProperty('--i', String(Math.min(i, 10))); return n; });

// ---- Log ----------------------------------------------------------------

function fillSelect(id, values) {
  const select = document.getElementById(id);
  for (const v of values) select.append(el('option', { value: v, text: words(v) }));
}

function entryItem(r, tagged) {
  const details = el('dl', {},
    r.method && [el('dt', { text: 'How it was tested' }), md('dd', '', r.method)],
    r.results && [el('dt', { text: 'Results' }), md('dd', '', r.results)],
    r.related && [el('dt', { text: 'Related' }), md('dd', '', r.related)],
    r.links && [el('dt', { text: 'Data and notes' }), md('dd', '', r.links)]);
  return el('li', { class: 'item card glow' },
    tagged && el('span', { class: 'kind-tag entry', text: 'Entry' }),
    titleLink(r),
    el('p', { class: 'sub', text: `Logged ${day(r.created_at)} by ${r.author ?? 'unknown'}${r.date_run ? `, run ${calendarDay(r.date_run)}` : ''}, ${plural(r.comments, 'comment')}` }),
    chips(r),
    r.claim && md('div', 'text claim', r.claim),
    details.childElementCount > 0 && el('details', {}, el('summary', { text: 'Method and results' }), details));
}

// An idea in the log: the proposal itself, with its reasons behind a disclosure.
function ideaItem(r, tagged) {
  const details = el('dl', {},
    r.why && [el('dt', { text: 'Why it might matter' }), md('dd', '', r.why)],
    r.signal && [el('dt', { text: 'What would show it is worth pursuing' }), md('dd', '', r.signal)],
    r.related && [el('dt', { text: 'Related' }), md('dd', '', r.related)],
    r.current_thinking && [el('dt', { text: 'Current thinking, from the weekly rollup' }), md('dd', '', r.current_thinking)]);
  return el('li', { class: 'item card glow' },
    tagged && el('span', { class: 'kind-tag idea', text: 'Idea' }),
    titleLink(r),
    el('p', { class: 'sub', text: `Proposed ${day(r.created_at)} by ${r.author ?? 'unknown'}${r.state === 'closed' ? ', closed' : ''}, ${plural(r.comments, 'comment')}` }),
    chips(r),
    r.idea && md('div', 'text', r.idea),
    details.childElementCount > 0 && el('details', {}, el('summary', { text: ideaSummary(r) }), details));
}
function ideaSummary(r) {
  const parts = [r.why && 'why', r.signal && 'signal', r.related && 'related', r.current_thinking && 'current thinking'].filter(Boolean);
  const text = listOf(parts);
  return text.charAt(0).toUpperCase() + text.slice(1);
}

const LOG_KINDS = {
  entry: { one: 'entry', many: 'entries', search: 'Search entries', none: 'No entries yet. Log the first finding from the top of the page.' },
  idea: { one: 'idea', many: 'ideas', search: 'Search ideas', none: 'No ideas yet. Propose one from the top of the page.' },
  all: { one: 'item', many: 'items', search: 'Search the log', none: 'Nothing logged yet.' },
};

function renderLog(records) {
  const logged = records.filter((r) => r.kind === 'entry' || r.kind === 'idea').sort((a, b) => b.created_at.localeCompare(a.created_at));
  fillSelect('f-stage', STAGES);
  fillSelect('f-evidence', EVIDENCE);
  const ids = ['f-text', 'f-area', 'f-stage', 'f-evidence'];
  const list = document.getElementById('log-list');
  const count = document.getElementById('log-count');

  const evidenceSelect = document.getElementById('f-evidence');
  const search = document.getElementById('f-text');

  function apply() {
    const kind = document.querySelector('input[name="kind"]:checked')?.value ?? 'entry';
    const label = LOG_KINDS[kind];
    // Ideas carry no evidence level, so that filter only applies to entries.
    evidenceSelect.disabled = kind === 'idea';
    if (kind === 'idea') evidenceSelect.value = '';
    // Areas offered are the ones this kind uses; a choice that no longer
    // applies goes back to All.
    const areaSelect = document.getElementById('f-area');
    const areas = [...new Set(logged.filter((r) => kind === 'all' || r.kind === kind).map((r) => r.area).filter(Boolean))].sort();
    if (areaSelect.dataset.kind !== kind) {
      const keep = areas.includes(areaSelect.value) ? areaSelect.value : '';
      areaSelect.replaceChildren(el('option', { value: '', text: 'All' }));
      fillSelect('f-area', areas);
      areaSelect.value = keep;
      areaSelect.dataset.kind = kind;
    }
    search.placeholder = label.search;
    document.getElementById('f-text-label').textContent = label.search;
    const [text, area, stage, evidence] = ids.map((id) => document.getElementById(id).value.trim().toLowerCase());
    const pool = logged.filter((r) => kind === 'all' || r.kind === kind);
    const shown = pool.filter((r) =>
      (!area || r.area === area) && (!stage || r.stage === stage) &&
      (!evidence || kind === 'idea' || r.evidence === evidence) &&
      (!text || [r.title, r.claim, r.method, r.results, r.idea, r.why, r.signal, r.current_thinking].join(' ').toLowerCase().includes(text)));
    count.textContent = `${shown.length} of ${plural(pool.length, label.one, label.many)}`;
    list.replaceChildren(...(shown.length
      ? stagger(shown.map((r) => (r.kind === 'idea' ? ideaItem(r, kind === 'all') : entryItem(r, kind === 'all'))))
      : [el('li', { class: 'empty', text: pool.length ? `No ${label.many} match these filters.` : label.none })]));
  }
  for (const id of ids) document.getElementById(id).addEventListener('input', apply);
  document.getElementById('f-kind').addEventListener('change', apply);
  apply();
}

// ---- Proposals ------------------------------------------------------------

function voteBox(votes, hot) {
  return el('div', { class: `votes${hot ? ' hot' : ''}` }, el('b', { text: String(votes) }), el('span', { text: votes === 1 ? 'vote' : 'votes' }));
}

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
    list.replaceChildren(el('li', { class: 'empty', text: 'No open ideas yet. Propose one from the top of the page.' }));
    return;
  }
  const best = ranked[0].votes;
  list.replaceChildren(...stagger(ranked.map(({ r, votes }, i) => el('li', { class: `item card glow rank${i === 0 && best > 0 ? ' lead-card' : ''}` },
    voteBox(votes, votes > 0 && votes === best),
    el('div', {},
      titleLink(r),
      el('p', { class: 'sub', text: `Proposed ${day(r.created_at)} by ${r.author ?? 'unknown'}${filtered && r.votes.total !== votes ? `, ${r.votes.total} 👍 in all` : ''}` }),
      chips(r),
      r.idea && md('div', 'text', r.idea),
      r.current_thinking && el('div', { class: 'thinking' }, el('b', { text: 'Current thinking, from the weekly rollup' }), md('div', '', r.current_thinking)),
      el('a', { class: 'vote-link', href: r.url, text: 'Vote or comment on GitHub' }))))));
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
    list.replaceChildren(el('li', { class: 'empty', text: 'No suggestions in the inbox right now. The weekly rollup posts new ones on Mondays.' }));
    return;
  }
  const issueUrl = (n) => `${REPO_URL}/issues/${n}`;
  list.replaceChildren(...stagger(suggestions.map((s) => {
    const votes = (filtered ? s.votes.trusted : s.votes.total) ?? 0;
    return el('li', { class: 'item card glow rank' },
      voteBox(votes, votes > 0),
      el('div', {},
        el('h3', {}, s.url ? el('a', { href: s.url, text: s.title }) : s.title),
        linkify(el('p', { class: 'sub', text: `Suggested ${day(s.created_at)} in inbox #${s.inbox}${filtered && s.votes.total !== votes ? `, ${s.votes.total} 👍 in all` : ''}` })),
        el('div', { class: 'chips' },
          s.area && el('span', { class: 'chip', text: words(s.area) }),
          ...(s.builds_on ?? []).map((n) => el('a', { class: 'chip', href: issueUrl(n), text: `builds on #${n}` })),
          s.promoted_to !== null && el('a', { class: 'chip promoted', href: issueUrl(s.promoted_to), text: `promoted to #${s.promoted_to}` })),
        s.text && md('div', 'text', s.text),
        s.promoted_to === null && s.url && el('a', { class: 'vote-link', href: s.url, text: 'Vote on GitHub' })));
  })));
}

// ---- Rollup ---------------------------------------------------------------

function renderRollup(markdown) {
  const body = document.getElementById('rollup-body');
  const toc = document.getElementById('toc');
  if (!window.marked || !window.DOMPurify) {
    body.replaceChildren(el('pre', { text: markdown }));
    toc.hidden = true;
    return;
  }
  // The rollup is written by Claude from issue text, so treat it as untrusted
  // too. Only the tags markdown itself produces are allowed, and only links
  // carry a URL: no ids (they could take over this page's own), styles,
  // forms, or anything that loads a remote file (img, svg, video, audio...).
  body.innerHTML = DOMPurify.sanitize(marked.parse(markdown), {
    ALLOWED_TAGS: ['h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'p', 'br', 'hr', 'ul', 'ol', 'li', 'strong', 'em', 'del', 'code', 'pre', 'blockquote', 'a', 'table', 'thead', 'tbody', 'tr', 'th', 'td'],
    ALLOWED_ATTR: ['href', 'title', 'start', 'align'],
  });
  linkify(body);
  for (const table of body.querySelectorAll('table')) {
    const wrap = el('div', { class: 'scroll' });
    table.replaceWith(wrap);
    wrap.append(table);
  }
  const heads = [...body.querySelectorAll('h2')];
  heads.forEach((h, i) => { h.id = `rollup-${i + 1}`; });
  if (heads.length < 2) { toc.hidden = true; return; }
  const links = heads.map((h) => el('a', { href: `#${h.id}`, text: h.textContent }));
  toc.replaceChildren(...links);
  toc.addEventListener('click', (e) => {
    const a = e.target.closest('a');
    if (!a) return;
    e.preventDefault();
    document.getElementById(a.getAttribute('href').slice(1))?.scrollIntoView({ behavior: reduced.matches ? 'auto' : 'smooth' });
  });
  const spy = new IntersectionObserver((seen) => {
    for (const s of seen) {
      if (!s.isIntersecting) continue;
      const i = heads.indexOf(s.target);
      links.forEach((l, j) => l.classList.toggle('on', j === i));
    }
  }, { rootMargin: '-80px 0px -70% 0px' });
  heads.forEach((h) => spy.observe(h));
}

// ---- Stages ---------------------------------------------------------------

function renderStages(records) {
  const tracked = boardRecords(records);
  const columns = [...STAGES, null].map((stage) => {
    const items = tracked.filter((r) => r.stage === stage);
    if (stage === null && items.length === 0) return null;
    return el('div', { class: 'column', style: stageVar(stage) },
      el('h2', {}, el('span', { text: stage ? words(stage) : 'no stage' }), el('span', { class: 'c', text: String(items.length) })),
      items.length
        ? el('ol', {}, items.map((r) => el('li', {},
          el('span', { class: 'kind', text: r.kind === 'idea' ? 'Idea' : 'Entry' }),
          el('a', { href: r.url, text: `#${r.number} ${r.title}` }))))
        : el('p', { class: 'none', text: 'Nothing here yet' }));
  });
  document.getElementById('board').replaceChildren(...columns.filter(Boolean));
}

// ---- Load -----------------------------------------------------------------

async function load() {
  wireTheme();
  wireTabs();
  document.getElementById('new-entry').href = `${REPO_URL}/issues/new?template=entry.yml`;
  document.getElementById('new-idea').href = `${REPO_URL}/issues/new?template=proposed-idea.yml`;
  document.getElementById('repo-link').href = REPO_URL;
  const meta = document.getElementById('meta');
  try {
    const [jsonl, stats, rollup, suggestions] = await Promise.all([
      fetch('data/entries.jsonl').then((r) => { if (!r.ok) throw new Error('entries'); return r.text(); }),
      fetch('data/stats.json').then((r) => { if (!r.ok) throw new Error('stats'); return r.json(); }),
      fetch('data/ROLLUP.md').then((r) => (r.ok ? r.text() : '# Rollup\n\nNo rollup yet.')),
      fetch('data/suggestions.json').then((r) => (r.ok ? r.json() : [])),
    ]);
    const records = jsonl.split('\n').filter(Boolean).map((l) => JSON.parse(l));
    for (const r of records) titles.set(r.number, r.title);
    meta.textContent = `Updated ${when(stats.generated_at)}, refreshed hourly · Last rollup ${stats.last_rollup ? day(stats.last_rollup) : 'not yet run'}`;
    // Each section on its own, so one bad record cannot blank the page.
    const sections = [
      () => renderMap(records, suggestions),
      () => renderTiles(stats, suggestions, records),
      () => renderPipeline(records),
      () => renderTimeline(stats),
      () => renderEvidence(stats),
      () => renderSpotlights(records, stats, suggestions),
      () => renderLog(records),
      () => renderProposals(records, stats),
      () => renderSuggestions(suggestions, stats),
      () => renderRollup(rollup),
      () => renderStages(records),
    ];
    for (const section of sections) {
      try { section(); } catch (err) { console.error(err); }
    }
  } catch (err) {
    meta.textContent = 'The data could not be loaded. Try again in a few minutes.';
    document.querySelector('.live').classList.add('off');
    console.error(err);
  }
}

load();
